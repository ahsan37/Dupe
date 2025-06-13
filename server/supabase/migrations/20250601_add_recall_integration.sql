-- ─────────────────────────────────────────────────────────────
-- Recall AI Integration Schema (using Recall's calendar system)
-- ─────────────────────────────────────────────────────────────

-- User's Recall calendar connections
create table recall_calendars (
  id uuid primary key default gen_random_uuid(),
  dupe_id uuid not null references dupes(id) on delete cascade,
  recall_calendar_id text not null, -- Recall's calendar ID
  platform text not null, -- 'google_calendar', 'microsoft_outlook'
  user_email text not null, -- user's calendar email
  auto_join_enabled boolean default false, -- auto-join all meetings or manual only
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(dupe_id, platform)
);

-- Meeting records (from Recall webhooks)
create table recall_meetings (
  id uuid primary key default gen_random_uuid(),
  dupe_id uuid not null references dupes(id) on delete cascade,
  recall_calendar_id text not null, -- Recall's calendar ID
  recall_event_id text, -- Recall's calendar event ID
  recall_bot_id text, -- Recall's bot ID (when bot is scheduled)
  meeting_url text,
  title text,
  description text,
  participants jsonb, -- array of participant info
  meeting_platform text, -- detected from URL
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  actual_start timestamptz,
  actual_end timestamptz,
  bot_status text default 'none', -- 'none', 'scheduled', 'in_call', 'completed', 'failed'
  has_recording boolean default false,
  has_transcript boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Storage bucket setup for meeting files (handle existing bucket)
insert into storage.buckets (id, name, public) 
values ('knowledge-base-files', 'knowledge-base-files', false)
on conflict (id) do nothing;

-- RLS policies for storage bucket (create only if they don't exist)
do $$ 
begin
  if not exists (
    select 1 from pg_policies 
    where schemaname = 'storage' 
    and tablename = 'objects' 
    and policyname = 'Users can upload to their own folder'
  ) then
    create policy "Users can upload to their own folder"
      on storage.objects for insert
      with check (
        bucket_id = 'knowledge-base-files' 
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;

  if not exists (
    select 1 from pg_policies 
    where schemaname = 'storage' 
    and tablename = 'objects' 
    and policyname = 'Users can view their own files'
  ) then
    create policy "Users can view their own files"
      on storage.objects for select
      using (
        bucket_id = 'knowledge-base-files' 
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;

  if not exists (
    select 1 from pg_policies 
    where schemaname = 'storage' 
    and tablename = 'objects' 
    and policyname = 'Users can delete their own files'
  ) then
    create policy "Users can delete their own files"
      on storage.objects for delete
      using (
        bucket_id = 'knowledge-base-files' 
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
end $$;

-- ── RLS for recall_calendars
alter table recall_calendars enable row level security;

create policy "calendar_owner_only"
  on recall_calendars
  for all
  using (
    dupe_id in (select d.id from dupes d where d.user_id = auth.uid())
  );

-- ── RLS for recall_meetings  
alter table recall_meetings enable row level security;

create policy "meeting_owner_only"
  on recall_meetings
  for all
  using (
    dupe_id in (select d.id from dupes d where d.user_id = auth.uid())
  );

-- ─────────────────────────────────────────────────────────────
-- Helper functions
-- ─────────────────────────────────────────────────────────────

create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Add triggers
create trigger update_recall_calendars_updated_at
  before update on recall_calendars
  for each row execute function update_updated_at_column();

create trigger update_recall_meetings_updated_at
  before update on recall_meetings
  for each row execute function update_updated_at_column(); 