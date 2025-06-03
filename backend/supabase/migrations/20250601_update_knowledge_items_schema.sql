-- Migration: Update knowledge_items schema
-- Remove raw_text column and add storage_path column
-- File: server/supabase/migrations/20250601_update_knowledge_items_schema.sql

-- Remove the raw_text column (it was required before, but we're replacing it)
ALTER TABLE knowledge_items DROP COLUMN IF EXISTS raw_text;

-- Add storage_path column to track where files are stored
ALTER TABLE knowledge_items ADD COLUMN storage_path text;

-- Add index on storage_path for better query performance
CREATE INDEX IF NOT EXISTS idx_knowledge_items_storage_path ON knowledge_items(storage_path);

-- Add index on graphlit_content_id for better query performance  
CREATE INDEX IF NOT EXISTS idx_knowledge_items_graphlit_content_id ON knowledge_items(graphlit_content_id); 