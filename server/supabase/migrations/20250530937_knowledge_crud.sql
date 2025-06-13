/* ─────────────────────────────────────────────────────────────
   1.  Knowledge Bases
   ──────────────────────────────────────────────────────────── */
create or replace function public.create_knowledge_base(
  p_dupe_id     uuid,
  p_name        text,
  p_visibility  text default 'private'
)
returns knowledge_bases
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kb knowledge_bases;
begin
  -- caller must own the dupe
  if not exists (
    select 1 from dupes d where d.id = p_dupe_id and d.user_id = auth.uid()
  ) then
    raise exception 'not_dupe_owner';
  end if;

  insert into knowledge_bases(dupe_id, name, visibility)
  values (p_dupe_id, p_name, p_visibility)
  returning * into v_kb;

  return v_kb;
end;
$$;

create or replace function public.update_knowledge_base(
  p_kb_id       uuid,
  p_name        text default null,
  p_visibility  text default null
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
  if not exists (
    select 1
    from knowledge_bases k
    join dupes d on d.id = k.dupe_id
    where k.id = p_kb_id
      and d.user_id = auth.uid()
  ) then
    raise exception 'not_kb_owner';
  end if;

  update knowledge_bases
  set name        = coalesce(p_name, name),
      visibility  = coalesce(p_visibility, visibility)
  where id = p_kb_id
  returning * into v_kb;

  return v_kb;
end;
$$;

create or replace function public.delete_knowledge_base(
  p_kb_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform 1
  from knowledge_bases k
  join dupes d on d.id = k.dupe_id
  where k.id = p_kb_id
    and d.user_id = auth.uid();

  if not found then
    raise exception 'not_kb_owner';
  end if;

  delete from knowledge_bases where id = p_kb_id;
  return true;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   2.  Knowledge‑base ACCESS (share table)
   ──────────────────────────────────────────────────────────── */
create or replace function public.add_kb_access(
  p_kb_id            uuid,
  p_grantee_user_id  uuid default null,
  p_grantee_email    text default null,
  p_permission       text default 'read'
)
returns knowledge_base_access
language plpgsql
security definer
set search_path = public
as $$
declare
  v_access knowledge_base_access;
begin
  -- owner check
  if not exists (
    select 1
    from knowledge_bases k
    join dupes d on d.id = k.dupe_id
    where k.id = p_kb_id
      and d.user_id = auth.uid()
  ) then
    raise exception 'not_kb_owner';
  end if;

  insert into knowledge_base_access(
    kb_id, grantee_user_id, grantee_email, permission
  )
  values
    (p_kb_id, p_grantee_user_id, p_grantee_email, p_permission)
  returning * into v_access;

  return v_access;
end;
$$;

create or replace function public.update_kb_access(
  p_access_id  uuid,
  p_permission text
)
returns knowledge_base_access
language plpgsql
security definer
set search_path = public
as $$
declare
  v_access knowledge_base_access;
begin
  -- owner ensures they own parent KB
  if not exists (
    select 1
    from knowledge_base_access a
    join knowledge_bases k on k.id = a.kb_id
    join dupes d on d.id = k.dupe_id
    where a.id = p_access_id
      and d.user_id = auth.uid()
  ) then
    raise exception 'not_kb_owner';
  end if;

  update knowledge_base_access
  set permission = p_permission
  where id = p_access_id
  returning * into v_access;

  return v_access;
end;
$$;

create or replace function public.remove_kb_access(
  p_access_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  -- owner guard
  if not exists (
    select 1
    from knowledge_base_access a
    join knowledge_bases k on k.id = a.kb_id
    join dupes d on d.id = k.dupe_id
    where a.id = p_access_id
      and d.user_id = auth.uid()
  ) then
    raise exception 'not_kb_owner';
  end if;

  delete from knowledge_base_access where id = p_access_id;
  return true;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   3.  Knowledge ITEMS
   ──────────────────────────────────────────────────────────── */
create or replace function public.create_knowledge_item(
  p_kb_id       uuid,
  p_source_type text,
  p_source_ref  text,
  p_raw_text    text,
  p_metadata    jsonb default '{}'::jsonb,
  p_file_key    text   default null
)
returns knowledge_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item knowledge_items;
begin
  -- writable if owner OR shared with 'write'
  if not exists (
    /* owner path */
    select 1
    from knowledge_bases k
    join dupes d on d.id = k.dupe_id
    where k.id = p_kb_id
      and d.user_id = auth.uid()
    union
    /* shared‑write path */
    select 1
    from knowledge_base_access a
    where a.kb_id = p_kb_id
      and a.permission = 'write'
      and (
        a.grantee_user_id = auth.uid()
        or a.grantee_email = (auth.jwt() ->> 'email')
      )
  ) then
    raise exception 'no_write_permission';
  end if;

  insert into knowledge_items(
    kb_id, source_type, source_ref, raw_text, metadata
  )
  values (
    p_kb_id, p_source_type, p_source_ref, p_raw_text,
    jsonb_set(p_metadata, '{file_key}', to_jsonb(p_file_key), true)
  )
  returning * into v_item;

  return v_item;
end;
$$;

create or replace function public.update_knowledge_item(
  p_item_id     uuid,
  p_raw_text    text    default null,
  p_metadata    jsonb   default null
)
returns knowledge_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item knowledge_items;
begin
  -- same write permission check but via item_id
  if not exists (
    /* owner */
    select 1
    from knowledge_items i
    join knowledge_bases k on k.id = i.kb_id
    join dupes d on d.id = k.dupe_id
    where i.id = p_item_id
      and d.user_id = auth.uid()
    union
    /* shared write */
    select 1
    from knowledge_items i
    join knowledge_base_access a on a.kb_id = i.kb_id
    where i.id = p_item_id
      and a.permission = 'write'
      and (
        a.grantee_user_id = auth.uid()
        or a.grantee_email = (auth.jwt() ->> 'email')
      )
  ) then
    raise exception 'no_write_permission';
  end if;

  update knowledge_items
  set raw_text = coalesce(p_raw_text, raw_text),
      metadata = coalesce(p_metadata, metadata)
  where id = p_item_id
  returning * into v_item;

  return v_item;
end;
$$;

create or replace function public.delete_knowledge_item(
  p_item_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  -- same permission logic
  if not exists (
    select 1
    from knowledge_items i
    join knowledge_bases k on k.id = i.kb_id
    join dupes d on d.id = k.dupe_id
    where i.id = p_item_id
      and d.user_id = auth.uid()
    union
    select 1
    from knowledge_items i
    join knowledge_base_access a on a.kb_id = i.kb_id
    where i.id = p_item_id
      and a.permission = 'write'
      and (
        a.grantee_user_id = auth.uid()
        or a.grantee_email = (auth.jwt() ->> 'email')
      )
  ) then
    raise exception 'no_write_permission';
  end if;

  delete from knowledge_items where id = p_item_id;
  return true;
end;
$$;
