/* ─────────────────────────────────────────────────────────────
   create_dupe(display_name text default null)
   • One Dupe per auth user (guarded).
   • Seeds an “Inbox” knowledge base so the Dupe isn’t empty.
   • Returns the full dupes row.
   ──────────────────────────────────────────────────────────── */
create or replace function public.create_dupe(
  p_display_name text default null
)
returns dupes
language plpgsql
security definer          -- allows INSERT even while RLS is on
set search_path = public  -- so we don’t need schema‑qualified names
as $$
declare
  v_dupe dupes;
begin
  if exists (select 1 from dupes d where d.user_id = auth.uid()) then
    raise exception 'dupe_already_exists';
  end if;

  insert into dupes(user_id, display_name)
  values (auth.uid(), coalesce(p_display_name, 'My Dupe')) -- we use coalesce so that if the display name passed in is null, then use 'My Dupe'
  returning * into v_dupe;

  -- starter KB
  perform public.create_knowledge_base(v_dupe.id, 'Inbox', 'private');

  return v_dupe;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   update_dupe(dupe_id uuid, display_name text)
   • Ownership check done inside.
   • You can expand with more columns later.
   ──────────────────────────────────────────────────────────── */
create or replace function public.update_dupe(
  p_dupe_id uuid,
  p_display_name text
)
returns dupes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dupe dupes;
begin
  -- ownership guard
  if not exists (
    select 1 from dupes d
    where d.id = p_dupe_id
      and d.user_id = auth.uid()
  ) then
    raise exception 'not_dupe_owner';
  end if;

  update dupes
  set display_name = coalesce(p_display_name, display_name)
  where id = p_dupe_id
  returning * into v_dupe;

  return v_dupe;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   delete_dupe(dupe_id uuid)
   • Cascades will remove KBs, Items, Embeddings.
   • Returns TRUE on success.
   ──────────────────────────────────────────────────────────── */
create or replace function public.delete_dupe(
  p_dupe_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from dupes d
    where d.id = p_dupe_id
      and d.user_id = auth.uid()
  ) then
    raise exception 'not_dupe_owner';
  end if;

  delete from dupes where id = p_dupe_id;
  return true;
end;
$$;

/* ────────────────────Create Knowledege Base Function──────────────────────────  */
create or replace function public.create_knowledge_base(
  p_dupe_id uuid,
  p_name text,
  p_visibility text default 'private'
)
returns knowledge_bases
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kb knowledge_bases;
begin
  -- owner check
  if not exists(
      select 1 from dupes d
      where d.id = p_dupe_id
        and d.user_id = auth.uid()
  ) then
    raise exception 'not_dupe_owner';
  end if;

  insert into knowledge_bases(dupe_id, name, visibility)
  values (p_dupe_id, p_name, p_visibility)
  returning * into v_kb;

  return v_kb;
end;
$$;
