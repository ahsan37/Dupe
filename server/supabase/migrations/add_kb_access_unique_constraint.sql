-- Add unique constraint to knowledge_base_access table
-- This allows proper upsert functionality for sharing knowledge bases

ALTER TABLE knowledge_base_access 
ADD CONSTRAINT unique_kb_user_access UNIQUE (kb_id, grantee_user_id); 