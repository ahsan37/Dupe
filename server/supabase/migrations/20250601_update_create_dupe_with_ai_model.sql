-- Migration: Update create_dupe function to create default AI model
-- File: backend/supabase/migrations/20250601_update_create_dupe_with_ai_model.sql

create or replace function public.create_dupe(
  p_display_name text default null
)
returns dupes
language plpgsql
security definer          -- allows INSERT even while RLS is on
set search_path = public  -- so we don't need schema‑qualified names
as $$
declare
  v_dupe dupes;
begin
  if exists (select 1 from dupes d where d.user_id = auth.uid()) then
    raise exception 'dupe_already_exists';
  end if;

  insert into dupes(user_id, display_name)
  values (auth.uid(), coalesce(p_display_name, 'My Dupe'))
  returning * into v_dupe;

  -- Create default AI model for the new dupe
  insert into ai_models (dupe_id, name, description, system_prompt, service_type, openai_model, temperature, is_default)
  values (
    v_dupe.id,
    'Default Assistant',
    'A helpful AI assistant that provides accurate and detailed responses based on your knowledge base content.',
    'You are a helpful AI assistant. Use the provided content sources to answer user questions accurately and comprehensively. Always cite your sources and provide specific details when available. If you cannot find relevant information in the sources, clearly state that.',
    'OPEN_AI',
    'GPT4O_128K',
    0.3,
    true
  );

  return v_dupe;
end;
$$; 