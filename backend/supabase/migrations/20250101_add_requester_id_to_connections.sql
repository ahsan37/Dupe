-- Add requester_id column to dupe_connections table
-- This makes it explicit who initiated the connection request

-- Add the requester_id column
ALTER TABLE dupe_connections 
ADD COLUMN requester_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Update existing records to set requester_id
-- Since we don't have metadata, assume user_a was the requester (legacy fallback)
-- This is just for existing records - new records will have the correct requester_id
UPDATE dupe_connections 
SET requester_id = user_a;

-- Make the column NOT NULL after setting values
ALTER TABLE dupe_connections 
ALTER COLUMN requester_id SET NOT NULL;

-- Add an index on requester_id for better query performance
CREATE INDEX idx_dupe_connections_requester_id ON dupe_connections(requester_id);

-- Add a comment explaining the column
COMMENT ON COLUMN dupe_connections.requester_id IS 'The user who initiated the connection request'; 