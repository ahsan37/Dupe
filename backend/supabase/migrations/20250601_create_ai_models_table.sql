-- Migration: Create AI Models table for storing Graphlit specifications
-- File: backend/supabase/migrations/20250601_create_ai_models_table.sql

-- ─────────────────────────────────────────────────────────────
-- AI Models table to store Graphlit specification configurations
-- ─────────────────────────────────────────────────────────────
create table ai_models (
  id uuid primary key default gen_random_uuid(),
  dupe_id uuid not null references dupes(id) on delete cascade,
  name text not null,
  description text,
  system_prompt text not null,
  service_type text not null default 'OPEN_AI' check (service_type in ('OPEN_AI', 'ANTHROPIC', 'AZURE_OPEN_AI', 'MISTRAL', 'GROQ', 'DEEPSEEK', 'REPLICATE')),
  
  -- OpenAI specific settings
  openai_model text default 'GPT4O_128K' check (openai_model in ('GPT35_TURBO', 'GPT35_TURBO_16K', 'GPT4', 'GPT4_32K', 'GPT4_TURBO_128K', 'GPT4O_128K', 'CUSTOM')),
  temperature decimal(3,2) default 0.3 check (temperature >= 0 and temperature <= 2),
  probability decimal(3,2) default 1.0 check (probability >= 0 and probability <= 1),
  completion_token_limit integer default 2048 check (completion_token_limit > 0),
  
  -- Custom OpenAI settings (when openai_model = 'CUSTOM')
  custom_api_key text, -- encrypted in practice
  custom_model_name text,
  
  -- Graphlit specification ID (set after creating in Graphlit)
  graphlit_specification_id text,
  
  -- Metadata
  is_default boolean default false,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  
  -- Ensure only one default model per dupe
  unique(dupe_id) where (is_default = true)
);

-- Index for better query performance
create index idx_ai_models_dupe_id on ai_models(dupe_id);
create index idx_ai_models_graphlit_spec_id on ai_models(graphlit_specification_id);

-- ── RLS for ai_models
alter table ai_models enable row level security;

-- Owner gets full CRUD access
create policy "ai_model_owner_all"
  on ai_models
  for all
  using (
    dupe_id in (select d.id from dupes d where d.user_id = auth.uid())
  );

-- Add trigger for updated_at
create trigger update_ai_models_updated_at
  before update on ai_models
  for each row execute function update_updated_at_column();

-- Insert default AI model for existing dupes (only if they don't already have a default)
insert into ai_models (dupe_id, name, description, system_prompt, service_type, openai_model, temperature, is_default)
select 
  d.id,
  'Default Assistant',
  'A helpful AI assistant that provides accurate and detailed responses based on your knowledge base content.',
  'You are a helpful AI assistant. Use the provided content sources to answer user questions accurately and comprehensively. Always cite your sources and provide specific details when available. If you cannot find relevant information in the sources, clearly state that.',
  'OPEN_AI',
  'GPT4O_128K',
  0.3,
  true
from dupes d
where not exists (
  select 1 from ai_models am 
  where am.dupe_id = d.id and am.is_default = true
); 