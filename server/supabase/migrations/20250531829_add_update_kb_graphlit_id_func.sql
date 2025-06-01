-- Migration: Add function to update knowledge_base with graphlit_collection_id
-- File: server/supabase/migrations/YYYYMMDDHHMMSS_add_update_kb_graphlit_id_func.sql

create or replace function public.update_knowledge_base_with_graphlit_id(
  p_kb_id uuid,
  p_graphlit_collection_id uuid
)
returns knowledge_bases
language plpgsql
security definer -- Allows the function to update the table regardless of RLS, owner check is internal.
set search_path = public
as $$
declare
  v_kb knowledge_bases;
begin
  -- Owner check: Ensures the caller (auth.uid()) owns the Dupe associated with this Knowledge Base.
  -- This is critical for security when using `security definer`.
  if not exists (
    select 1
    from public.knowledge_bases k
    join public.dupes d on d.id = k.dupe_id
    where k.id = p_kb_id
      and d.user_id = auth.uid()
  ) then
    raise exception 'User does not own the knowledge base (not_kb_owner).';
  end if;

  update public.knowledge_bases
  set graphlit_collection_id = p_graphlit_collection_id
  where id = p_kb_id
  returning * into v_kb;

  if v_kb is null then
    raise exception 'Knowledge base with ID % not found.', p_kb_id;
  end if;

  return v_kb;
end;
$$;

-- Grant execute permission to authenticated users. The function itself performs ownership checks.
grant execute on function public.update_knowledge_base_with_graphlit_id(uuid, uuid) to authenticated;

comment on function public.update_knowledge_base_with_graphlit_id(uuid, uuid) is 
'Updates the graphlit_collection_id for a specific knowledge base. Performs an ownership check to ensure the caller owns the KB.';