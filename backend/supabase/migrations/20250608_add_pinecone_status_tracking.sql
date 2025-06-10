-- Migration: Add Pinecone status tracking columns to knowledge_items table
-- File: backend/supabase/migrations/20250608_add_pinecone_status_tracking.sql

-- Add processing status column
ALTER TABLE knowledge_items 
ADD COLUMN processing_status text DEFAULT 'pending' 
CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed'));

-- Add Pinecone vector IDs (JSON array of vector IDs)
ALTER TABLE knowledge_items 
ADD COLUMN pinecone_vector_ids jsonb;

-- Add error message for failed processing
ALTER TABLE knowledge_items 
ADD COLUMN processing_error_message text;

-- Add processed timestamp
ALTER TABLE knowledge_items 
ADD COLUMN processed_at timestamp with time zone;

-- Add Pinecone index name for reference
ALTER TABLE knowledge_items 
ADD COLUMN pinecone_index_name text;

-- Add processing metadata (chunks, tokens, etc.)
ALTER TABLE knowledge_items 
ADD COLUMN processing_metadata jsonb;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_knowledge_items_processing_status 
ON knowledge_items(processing_status);

CREATE INDEX IF NOT EXISTS idx_knowledge_items_kb_status 
ON knowledge_items(knowledge_base_id, processing_status);

CREATE INDEX IF NOT EXISTS idx_knowledge_items_processed_at 
ON knowledge_items(processed_at);

-- Add comment explaining the new columns
COMMENT ON COLUMN knowledge_items.processing_status IS 'Status of Pinecone processing: pending, processing, completed, failed';
COMMENT ON COLUMN knowledge_items.pinecone_vector_ids IS 'Array of Pinecone vector IDs for this knowledge item';
COMMENT ON COLUMN knowledge_items.processing_error_message IS 'Error message if processing failed';
COMMENT ON COLUMN knowledge_items.processed_at IS 'Timestamp when Pinecone processing completed';
COMMENT ON COLUMN knowledge_items.pinecone_index_name IS 'Name of the Pinecone index where vectors are stored';
COMMENT ON COLUMN knowledge_items.processing_metadata IS 'Metadata about processing (chunks count, tokens used, etc.)';

-- Update existing records to have 'completed' status if they have content
-- This assumes existing records were processed successfully
UPDATE knowledge_items 
SET processing_status = 'completed', 
    processed_at = updated_at
WHERE graphlit_content_id IS NOT NULL OR raw_text IS NOT NULL; 