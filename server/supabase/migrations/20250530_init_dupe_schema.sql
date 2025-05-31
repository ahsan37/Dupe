-- ─────────────────────────────────────────────────────────────
-- 0.  Extensions  (uuid & vector helpers)
-- ─────────────────────────────────────────────────────────────
create extension if not exists "pgcrypto";         -- gen_random_uuid()
create extension if not exists "vector";           -- pgvector for embeddings

-- ─────────────────────────────────────────────────────────────
-- 1.  Core Dupe per User
-- ─────────────────────────────────────────────────────────────
create table dupes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  display_name text,
  created_at  timestamptz default now(),
  unique (user_id)                           -- exactly one Dupe per user (for now)
);

alter table dupes enable row level security;
create policy "dupe_owner_all"
  on dupes
  for all
  using (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────
-- 2.  Knowledge Bases  (1 Dupe → many KBs)
-- ─────────────────────────────────────────────────────────────
create table knowledge_bases (
  id          uuid primary key default gen_random_uuid(),
  dupe_id     uuid not null references dupes(id) on delete cascade,
  name        text not null,
  visibility  text not null default 'private'  -- private | org | public (internal use)
               check (visibility in ('private','org','public')),
  created_at  timestamptz default now()
);

-- Sharing: individual users **or** external email addresses
create table knowledge_base_access (
  id                 uuid primary key default gen_random_uuid(),
  kb_id              uuid not null references knowledge_bases(id) on delete cascade,
  grantee_user_id    uuid references auth.users(id),
  grantee_email      text,
  permission         text not null default 'read' check (permission in ('read','write')),
  created_at         timestamptz default now(),
  check (grantee_user_id is not null or grantee_email is not null)
);

-- ── RLS for knowledge_bases
alter table knowledge_bases enable row level security;

-- owner gets full CRUD
create policy "kb_owner_all"
  on knowledge_bases
  for all
  using (
    dupe_id in (select d.id from dupes d where d.user_id = auth.uid())
  );

-- shared users get SELECT (read‑only)
create policy "kb_shared_read"
  on knowledge_bases
  for select
  using (
    exists (
      select 1
      from knowledge_base_access a
      where a.kb_id = knowledge_bases.id
        and (
          (a.grantee_user_id = auth.uid())
          or (a.grantee_email = (auth.jwt() ->> 'email'))
        )
    )
  );

-- ── RLS for knowledge_base_access (only the owner can manage shares)
alter table knowledge_base_access enable row level security;

create policy "access_manage_by_owner"
  on knowledge_base_access
  for all
  using (
    kb_id in (
      select k.id
      from knowledge_bases k
      join dupes d on d.id = k.dupe_id
      where d.user_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────────────────────────
-- 3.  Knowledge Items  (documents / chunks / messages)
-- ─────────────────────────────────────────────────────────────
create table knowledge_items (
  id          uuid primary key default gen_random_uuid(),
  kb_id       uuid not null references knowledge_bases(id) on delete cascade,
  source_type text,            -- 'email' | 'slack' | 'pdf' | etc.
  source_ref  text,            -- e.g. Gmail msg‑id / Slack ts / S3 key
  raw_text    text not null,
  metadata    jsonb,
  ingested_at timestamptz default now()
);

alter table knowledge_items enable row level security;

-- owner full CRUD
create policy "ki_owner_all"
  on knowledge_items
  for all
  using (
    kb_id in (
      select k.id
      from knowledge_bases k
      join dupes d on d.id = k.dupe_id
      where d.user_id = auth.uid()
    )
  );

-- shared users read‑only
create policy "ki_shared_read"
  on knowledge_items
  for select
  using (
    kb_id in (
      select a.kb_id
      from knowledge_base_access a
      where (a.grantee_user_id = auth.uid())
         or (a.grantee_email = (auth.jwt() ->> 'email'))
    )
  );

-- ─────────────────────────────────────────────────────────────
-- 4.  Embeddings  (side‑car vector store)
-- ─────────────────────────────────────────────────────────────
create table embeddings (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references knowledge_items(id) on delete cascade,
  chunk_index  int  not null,
  embedding    vector(1536) not null,           -- OpenAI‑style dimension
  hash         text
);

-- approximate‑NN index; pick HNSW or IVFFLAT depending on recall/latency needs
create index on embeddings
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

alter table embeddings enable row level security;

create policy "emb_owner_read"
  on embeddings
  for select
  using (
    item_id in (
      /* items the current user can see (owner or shared) */
      select ki.id
      from knowledge_items ki
      where
        -- owner path
        ki.kb_id in (
          select k.id
          from knowledge_bases k
          join dupes d on d.id = k.dupe_id
          where d.user_id = auth.uid()
        )
        -- shared path
        or ki.kb_id in (
          select kb_id
          from knowledge_base_access a
          where (a.grantee_user_id = auth.uid())
             or (a.grantee_email = (auth.jwt() ->> 'email'))
        )
    )
  );

-- inserts/updates allowed only by owner via cascade from knowledge_items
create policy "emb_owner_write"
  on embeddings
  for all
  using (
    item_id in (
      select ki.id
      from knowledge_items ki
      join knowledge_bases kb on kb.id = ki.kb_id
      join dupes d on d.id = kb.dupe_id
      where d.user_id = auth.uid()
    )
  );

