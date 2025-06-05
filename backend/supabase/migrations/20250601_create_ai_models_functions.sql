-- Migration: CRUD functions for AI Models
-- File: backend/supabase/migrations/20250601_create_ai_models_functions.sql

/* ─────────────────────────────────────────────────────────────
   1. CREATE AI Model
   ──────────────────────────────────────────────────────────── */
create or replace function public.create_ai_model(
  p_dupe_id uuid,
  p_name text,
  p_description text default null,
  p_system_prompt text,
  p_service_type text default 'OPEN_AI',
  p_openai_model text default 'GPT4O_128K',
  p_temperature decimal default 0.3,
  p_probability decimal default 1.0,
  p_completion_token_limit integer default 2048,
  p_custom_api_key text default null,
  p_custom_model_name text default null,
  p_is_default boolean default false
)
returns ai_models
language plpgsql
security definer
set search_path = public
as $$
declare
  v_model ai_models;
begin
  -- Owner check
  if not exists (
    select 1 from dupes d where d.id = p_dupe_id and d.user_id = auth.uid()
  ) then
    raise exception 'not_dupe_owner';
  end if;
  
  -- If setting as default, unset current default
  if p_is_default then
    update ai_models set is_default = false 
    where dupe_id = p_dupe_id and is_default = true;
  end if;

  insert into ai_models(
    dupe_id, name, description, system_prompt, service_type,
    openai_model, temperature, probability, completion_token_limit,
    custom_api_key, custom_model_name, is_default
  )
  values (
    p_dupe_id, p_name, p_description, p_system_prompt, p_service_type,
    p_openai_model, p_temperature, p_probability, p_completion_token_limit,
    p_custom_api_key, p_custom_model_name, p_is_default
  )
  returning * into v_model;

  return v_model;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   2. UPDATE AI Model
   ──────────────────────────────────────────────────────────── */
create or replace function public.update_ai_model(
  p_model_id uuid,
  p_name text default null,
  p_description text default null,
  p_system_prompt text default null,
  p_service_type text default null,
  p_openai_model text default null,
  p_temperature decimal default null,
  p_probability decimal default null,
  p_completion_token_limit integer default null,
  p_custom_api_key text default null,
  p_custom_model_name text default null,
  p_is_default boolean default null,
  p_is_active boolean default null
)
returns ai_models
language plpgsql
security definer
set search_path = public
as $$
declare
  v_model ai_models;
  v_dupe_id uuid;
begin
  -- Get dupe_id and check ownership
  select m.dupe_id into v_dupe_id
  from ai_models m
  join dupes d on d.id = m.dupe_id
  where m.id = p_model_id and d.user_id = auth.uid();
  
  if v_dupe_id is null then
    raise exception 'not_model_owner';
  end if;
  
  -- If setting as default, unset current default
  if p_is_default = true then
    update ai_models set is_default = false 
    where dupe_id = v_dupe_id and is_default = true and id != p_model_id;
  end if;

  update ai_models
  set 
    name = coalesce(p_name, name),
    description = coalesce(p_description, description),
    system_prompt = coalesce(p_system_prompt, system_prompt),
    service_type = coalesce(p_service_type, service_type),
    openai_model = coalesce(p_openai_model, openai_model),
    temperature = coalesce(p_temperature, temperature),
    probability = coalesce(p_probability, probability),
    completion_token_limit = coalesce(p_completion_token_limit, completion_token_limit),
    custom_api_key = coalesce(p_custom_api_key, custom_api_key),
    custom_model_name = coalesce(p_custom_model_name, custom_model_name),
    is_default = coalesce(p_is_default, is_default),
    is_active = coalesce(p_is_active, is_active)
  where id = p_model_id
  returning * into v_model;

  return v_model;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   3. DELETE AI Model
   ──────────────────────────────────────────────────────────── */
create or replace function public.delete_ai_model(
  p_model_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Check ownership and prevent deletion of default model
  if not exists (
    select 1 
    from ai_models m
    join dupes d on d.id = m.dupe_id
    where m.id = p_model_id 
      and d.user_id = auth.uid()
      and not m.is_default  -- Cannot delete default model
  ) then
    raise exception 'cannot_delete_model';
  end if;

  delete from ai_models where id = p_model_id;
  return true;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   4. GET AI Models for Dupe
   ──────────────────────────────────────────────────────────── */
create or replace function public.get_ai_models_by_dupe(
  p_dupe_id uuid
)
returns table(
  id uuid,
  name text,
  description text,
  system_prompt text,
  service_type text,
  openai_model text,
  temperature decimal,
  probability decimal,
  completion_token_limit integer,
  custom_model_name text,
  graphlit_specification_id text,
  is_default boolean,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Owner check
  if not exists (
    select 1 from dupes d where d.id = p_dupe_id and d.user_id = auth.uid()
  ) then
    raise exception 'not_dupe_owner';
  end if;

  return query
  select 
    m.id, m.name, m.description, m.system_prompt, m.service_type,
    m.openai_model, m.temperature, m.probability, m.completion_token_limit,
    m.custom_model_name, m.graphlit_specification_id,
    m.is_default, m.is_active, m.created_at, m.updated_at
  from ai_models m
  where m.dupe_id = p_dupe_id and m.is_active = true
  order by m.is_default desc, m.created_at desc;
end;
$$;

/* ─────────────────────────────────────────────────────────────
   5. UPDATE AI Model with Graphlit Specification ID
   ──────────────────────────────────────────────────────────── */
create or replace function public.update_ai_model_with_graphlit_id(
  p_model_id uuid,
  p_graphlit_specification_id text
)
returns ai_models
language plpgsql
security definer
set search_path = public
as $$
declare
  v_model ai_models;
begin
  -- Owner check
  if not exists (
    select 1 
    from ai_models m
    join dupes d on d.id = m.dupe_id
    where m.id = p_model_id and d.user_id = auth.uid()
  ) then
    raise exception 'not_model_owner';
  end if;

  update ai_models
  set graphlit_specification_id = p_graphlit_specification_id
  where id = p_model_id
  returning * into v_model;

  return v_model;
end;
$$;

-- Grant execute permissions
grant execute on function public.create_ai_model(uuid, text, text, text, text, text, decimal, decimal, integer, text, text, boolean) to authenticated;
grant execute on function public.update_ai_model(uuid, text, text, text, text, text, decimal, decimal, integer, text, text, boolean, boolean) to authenticated;
grant execute on function public.delete_ai_model(uuid) to authenticated;
grant execute on function public.get_ai_models_by_dupe(uuid) to authenticated;
grant execute on function public.update_ai_model_with_graphlit_id(uuid, text) to authenticated; 