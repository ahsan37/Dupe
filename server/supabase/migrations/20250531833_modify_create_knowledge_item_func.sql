-- Migration: Modify create_knowledge_item to support Graphlit ingestion
-- File: server/supabase/migrations/YYYYMMDDHHMMSS_modify_create_knowledge_item_func.sql

-- Drop the old function if it exists, to ensure a clean replacement (optional, create or replace handles it too)
-- DROP FUNCTION IF EXISTS public.create_knowledge_item(uuid, text, text, text, jsonb, text);

create or replace function public.create_knowledge_item(
  p_kb_id uuid,
  p_source_type text,
  p_source_ref text,
  p_raw_text text default null,             -- Made default null
  p_metadata jsonb default '{}'::jsonb,
  p_file_key text default null,
  p_graphlit_content_id uuid default null  -- New parameter
)
returns knowledge_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item knowledge_items;
  v_final_metadata jsonb;
begin
  -- Permission check: writable if owner OR shared with 'write' access
  if not exists (
    /* owner path */
    select 1
    from public.knowledge_bases k
    join public.dupes d on d.id = k.dupe_id
    where k.id = p_kb_id
      and d.user_id = auth.uid()
    union all
    /* shared‑write path */
    select 1
    from public.knowledge_base_access a
    where a.kb_id = p_kb_id
      and a.permission = 'write'
      and (
        a.grantee_user_id = auth.uid()
        or a.grantee_email = (select u.email from auth.users u where u.id = auth.uid()) -- More robust email check
      )
  ) then
    raise exception 'User does not have write permission to the knowledge base (no_write_permission).';
  end if;

  -- Prepare metadata: ensure file_key is included if provided
  v_final_metadata := p_metadata;
  if p_file_key is not null then
    v_final_metadata := jsonb_set(v_final_metadata, '{file_key}', to_jsonb(p_file_key), true);
  end if;
  
  -- Ensure raw_text is not empty if it's not a Graphlit ingested item (optional check)
  if p_graphlit_content_id is null and (p_raw_text is null or trim(p_raw_text) = '') then
    -- This condition might be too strict depending on use cases.
    -- For now, we allow null raw_text if graphlit_content_id is present.
    -- If graphlit_content_id is null, raw_text should ideally be provided.
    -- Consider if p_source_type can also dictate if raw_text is optional.
    -- Example: if p_source_type = 'note' then raw_text required.
  end if;

  insert into public.knowledge_items(
    kb_id,
    source_type,
    source_ref,
    raw_text,
    metadata,
    graphlit_content_id -- Added column
  )
  values (
    p_kb_id,
    p_source_type,
    p_source_ref,
    p_raw_text,
    v_final_metadata,
    p_graphlit_content_id -- Added value
  )
  returning * into v_item;

  return v_item;
end;
$$;

-- Grant execute permission
grant execute on function public.create_knowledge_item(uuid, text, text, text, jsonb, text, uuid) to authenticated;

comment on function public.create_knowledge_item(uuid, text, text, text, jsonb, text, uuid) is 
'Creates a new knowledge item. Supports items with raw text or items ingested via Graphlit (by providing p_graphlit_content_id and null p_raw_text). Includes write permission checks.';
