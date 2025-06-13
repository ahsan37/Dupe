-- Migration: Cleanup old function versions that expect raw_text
-- File: server/supabase/migrations/20250601_cleanup_old_functions.sql

-- Drop the old version of create_knowledge_item that expects raw_text
DROP FUNCTION IF EXISTS public.create_knowledge_item(uuid, text, text, text, jsonb, text, uuid);

-- Drop any other old versions that might exist
DROP FUNCTION IF EXISTS public.create_knowledge_item(uuid, text, text, text, jsonb, text);
DROP FUNCTION IF EXISTS public.create_knowledge_item(uuid, text, text, text, jsonb);

-- The new function with storage_path will be the only one remaining 