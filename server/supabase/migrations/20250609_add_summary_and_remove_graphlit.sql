-- Migration: Add summary to knowledge_bases and remove Graphlit remnants
-- - Adds summary column to knowledge_bases
-- - Drops graphlit_collection_id from knowledge_bases
-- - Updates create_knowledge_base to accept p_summary
-- - Drops update_knowledge_base_with_graphlit_id (Graphlit-specific)
-- - Updates get_user_accessible_knowledge_bases to include summary and remove graphlit_collection_id

-- 1) Add summary column if not exists
alter table if exists knowledge_bases
  add column if not exists summary text;

-- 2) Drop Graphlit collection id from knowledge_bases if exists
alter table if exists knowledge_bases
  drop column if exists graphlit_collection_id;

-- 3) Replace create_knowledge_base(p_dupe_id, p_name, p_visibility)
--    with version that accepts p_summary
create or replace function public.create_knowledge_base(
  p_dupe_id     uuid,
  p_name        text,
  p_visibility  text default 'private',
  p_summary     text default null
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

  insert into knowledge_bases(dupe_id, name, visibility, summary)
  values (p_dupe_id, p_name, p_visibility, p_summary)
  returning * into v_kb;

  return v_kb;
end;
$$;

-- 4) Drop Graphlit-specific KB update function if present
drop function if exists public.update_knowledge_base_with_graphlit_id(uuid, uuid);

-- 5) Update get_user_accessible_knowledge_bases to include summary and remove graphlit_collection_id
drop function if exists public.get_user_accessible_knowledge_bases(uuid);

create or replace function public.get_user_accessible_knowledge_bases(
    p_user_id uuid
)
returns table(
    id uuid,
    name text,
    visibility text,
    created_at timestamptz,
    summary text,
    dupe_id uuid,
    document_count integer,
    is_own boolean,
    is_connected boolean,
    access_type text,
    owner_dupe_id uuid,
    owner_user_id uuid,
    owner_display_name text,
    owner_avatar_url text,
    permission text
)
language plpgsql
security definer
set search_path = public
as $$
begin
    return query
    -- 1. User's own knowledge bases
    select 
        kb.id,
        kb.name,
        kb.visibility,
        kb.created_at,
        kb.summary,
        kb.dupe_id,
        coalesce((
            select count(*)::integer 
            from knowledge_items ki 
            where ki.kb_id = kb.id
        ), 0) as document_count,
        true as is_own,
        false as is_connected,
        'owner'::text as access_type,
        null::uuid as owner_dupe_id,
        null::uuid as owner_user_id,
        null::text as owner_display_name,
        null::text as owner_avatar_url,
        null::text as permission
    from knowledge_bases kb
    join dupes d on kb.dupe_id = d.id
    where d.user_id = p_user_id

    union all

    -- 2. KBs from connections where owner set visibility="public" (auto-access)
    select 
        kb.id,
        kb.name,
        kb.visibility,
        kb.created_at,
        kb.summary,
        kb.dupe_id,
        coalesce((
            select count(*)::integer 
            from knowledge_items ki 
            where ki.kb_id = kb.id
        ), 0) as document_count,
        false as is_own,
        true as is_connected,
        'connections'::text as access_type,
        owner_d.id as owner_dupe_id,
        owner_d.user_id as owner_user_id,
        coalesce(owner_d.display_name, 'Unknown User') as owner_display_name,
        coalesce(owner_d.avatar_url, '') as owner_avatar_url,
        null::text as permission
    from knowledge_bases kb
    join dupes owner_d on kb.dupe_id = owner_d.id
    join dupe_connections dc on (
        (dc.user_a = owner_d.user_id and dc.user_b = p_user_id)
        or 
        (dc.user_b = owner_d.user_id and dc.user_a = p_user_id)
    )
    where dc.status = 'accepted'
        and kb.visibility = 'public'
        and owner_d.user_id != p_user_id

    union all

    -- 3. Private KBs specifically shared with me
    select 
        kb.id,
        kb.name,
        kb.visibility,
        kb.created_at,
        kb.summary,
        kb.dupe_id,
        coalesce((
            select count(*)::integer 
            from knowledge_items ki 
            where ki.kb_id = kb.id
        ), 0) as document_count,
        false as is_own,
        true as is_connected,
        'shared'::text as access_type,
        owner_d.id as owner_dupe_id,
        owner_d.user_id as owner_user_id,
        coalesce(owner_d.display_name, 'Unknown User') as owner_display_name,
        coalesce(owner_d.avatar_url, '') as owner_avatar_url,
        kba.permission
    from knowledge_base_access kba
    join knowledge_bases kb on kba.kb_id = kb.id
    join dupes owner_d on kb.dupe_id = owner_d.id
    where kba.grantee_user_id = p_user_id
    order by created_at desc;
end;
$$;

grant execute on function public.get_user_accessible_knowledge_bases(uuid) to authenticated;

comment on function public.get_user_accessible_knowledge_bases(uuid) is 
'Returns all knowledge bases accessible to a user: owned, connected via public visibility, and explicitly shared. Includes KB summary.';


