-- ====================================================================
-- Migration: Add CASCADE DELETE constraints for connection cleanup
-- Created: 2024-12-21
-- Description: When a share_group_member is deleted, automatically delete
--              the related share_group and all its share_group_kbs entries
-- ====================================================================

-- First, let's check if there are any existing foreign key constraints we need to drop
-- and add proper CASCADE DELETE constraints

-- Drop existing foreign key constraints if they exist (without CASCADE)
ALTER TABLE share_group_kbs DROP CONSTRAINT IF EXISTS share_group_kbs_share_group_id_fkey;
ALTER TABLE share_group_members DROP CONSTRAINT IF EXISTS share_group_members_share_group_id_fkey;

-- Add foreign key constraints with CASCADE DELETE
-- When a share_group is deleted, delete all its KB associations
ALTER TABLE share_group_kbs 
ADD CONSTRAINT share_group_kbs_share_group_id_fkey 
FOREIGN KEY (share_group_id) REFERENCES share_groups(id) ON DELETE CASCADE;

-- When a share_group_member is deleted, we need a trigger to delete the share_group
-- (since share_group_members references share_groups, not the other way around)

-- Function to clean up share_group when share_group_member is deleted
CREATE OR REPLACE FUNCTION cleanup_connection_share_group()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Delete the associated share_group (this will cascade to share_group_kbs)
  -- Only delete if this was a platform connection
  DELETE FROM share_groups 
  WHERE id = OLD.share_group_id 
    AND connection_type = 'platform_connection';
  
  RETURN OLD;
END;
$$;

-- Create trigger to automatically clean up share_group when share_group_member is deleted
DROP TRIGGER IF EXISTS trigger_cleanup_connection_share_group ON share_group_members;
CREATE TRIGGER trigger_cleanup_connection_share_group
  AFTER DELETE ON share_group_members
  FOR EACH ROW
  EXECUTE FUNCTION cleanup_connection_share_group();

-- Add a comment to document this behavior
COMMENT ON TRIGGER trigger_cleanup_connection_share_group ON share_group_members IS 
'Automatically deletes the associated share_group (and cascades to share_group_kbs) when a platform_connection share_group_member is deleted';
