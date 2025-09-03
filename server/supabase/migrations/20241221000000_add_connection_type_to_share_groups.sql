-- Add connection_type to share_groups table to distinguish between different sharing methods
-- This allows us to reuse the share_groups infrastructure for multiple use cases

-- Add the connection_type column with proper enum values
ALTER TABLE share_groups 
ADD COLUMN connection_type text DEFAULT 'public_link' 
CHECK (connection_type IN ('email_invite', 'public_link', 'platform_connection'));

-- Add index for efficient filtering by connection type
CREATE INDEX idx_share_groups_connection_type ON share_groups(connection_type);

-- Add index for efficient connection queries
CREATE INDEX idx_share_group_members_grantee_status ON share_group_members(grantee_user_id, status);
CREATE INDEX idx_share_group_members_requested_by ON share_group_members(requested_by);

-- Add comment explaining the column
COMMENT ON COLUMN share_groups.connection_type IS 'Type of share: email_invite, public_link, or platform_connection (direct user-to-user sharing)';
