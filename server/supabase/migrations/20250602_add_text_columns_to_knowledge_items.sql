-- Migration: Add raw_text and title columns to knowledge_items table
-- File: backend/supabase/migrations/20250602_add_text_columns_to_knowledge_items.sql

-- Add title column for text-based knowledge items
ALTER TABLE knowledge_items ADD COLUMN title text;

-- Add raw_text column back for text-based knowledge items
ALTER TABLE knowledge_items ADD COLUMN raw_text text;

-- Add index on title for better search performance
CREATE INDEX IF NOT EXISTS idx_knowledge_items_title ON knowledge_items(title);

-- Add index on raw_text for full-text search (optional, can be added later if needed)
-- CREATE INDEX IF NOT EXISTS idx_knowledge_items_raw_text ON knowledge_items USING gin(to_tsvector('english', raw_text)); 