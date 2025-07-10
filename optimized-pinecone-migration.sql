-- Optimized Pinecone migration for existing knowledge_items schema
-- Works with existing metadata jsonb column

-- Add processing status column (essential)
ALTER TABLE knowledge_items 
ADD COLUMN processing_status text DEFAULT 'pending' 
CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed'));

-- Add processed timestamp (essential)
ALTER TABLE knowledge_items 
ADD COLUMN processed_at timestamp with time zone;

-- Add Pinecone vector IDs as separate column (for easy querying)
ALTER TABLE knowledge_items 
ADD COLUMN pinecone_vector_ids jsonb;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_knowledge_items_processing_status 
ON knowledge_items(processing_status);

CREATE INDEX IF NOT EXISTS idx_knowledge_items_kb_status 
ON knowledge_items(kb_id, processing_status);

CREATE INDEX IF NOT EXISTS idx_knowledge_items_processed_at 
ON knowledge_items(processed_at);

-- Update existing records to 'completed' status
-- (assumes existing records with graphlit_content_id or raw_text are already processed)
UPDATE knowledge_items 
SET processing_status = 'completed', 
    processed_at = ingested_at
WHERE graphlit_content_id IS NOT NULL OR raw_text IS NOT NULL;

-- Extend existing metadata to include Pinecone info
-- For new records, we'll store Pinecone metadata in the existing metadata column like:
-- {
--   "pinecone": {
--     "index_name": "kb-123",
--     "chunks_count": 5,
--     "tokens_used": 1240,
--     "embedding_model": "multilingual-e5-large"
--   },
--   "processing": {
--     "error_message": "...", // if failed
--     "retry_count": 0
--   }
--   // ... existing metadata stays
-- }

-- Add comments
COMMENT ON COLUMN knowledge_items.processing_status IS 'Pinecone processing status: pending, processing, completed, failed';
COMMENT ON COLUMN knowledge_items.pinecone_vector_ids IS 'Array of Pinecone vector IDs for this knowledge item';
COMMENT ON COLUMN knowledge_items.processed_at IS 'When Pinecone processing completed (or failed)'; 