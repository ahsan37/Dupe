-- Remove permission column from knowledge_base_access table
-- Since we're simplifying to just shared/not shared without read/write levels

ALTER TABLE knowledge_base_access 
DROP COLUMN IF EXISTS permission;

-- Update the constraint to only require either user_id or email
-- (constraint should already exist but this ensures it's correct)
ALTER TABLE knowledge_base_access 
DROP CONSTRAINT IF EXISTS knowledge_base_access_check;

ALTER TABLE knowledge_base_access 
ADD CONSTRAINT knowledge_base_access_grantee_check 
CHECK (grantee_user_id is not null or grantee_email is not null);
