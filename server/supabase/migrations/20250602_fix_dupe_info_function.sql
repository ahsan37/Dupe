-- Migration: Fix ambiguous column reference in get_dupe_info function
-- File: backend/supabase/migrations/20250602_fix_dupe_info_function.sql

-- Drop existing function first
DROP FUNCTION IF EXISTS get_dupe_info(uuid);

-- Create function with explicit column names
CREATE OR REPLACE FUNCTION get_dupe_info(p_dupe_id uuid)
RETURNS TABLE (
    dupe_id uuid,
    dupe_display_name text,
    dupe_avatar_url text
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if user has access to this dupe
    IF NOT EXISTS (
        SELECT 1
        FROM dupes d
        LEFT JOIN dupe_connections dc ON (
            (dc.user_a = d.user_id AND dc.user_b = auth.uid())
            OR 
            (dc.user_b = d.user_id AND dc.user_a = auth.uid())
        )
        LEFT JOIN knowledge_bases kb ON kb.dupe_id = d.id
        LEFT JOIN knowledge_base_access kba ON kba.kb_id = kb.id
        WHERE d.id = p_dupe_id
        AND (
            d.user_id = auth.uid()  -- User owns the dupe
            OR (dc.status = 'accepted')  -- User is connected to the dupe owner
            OR kba.grantee_user_id = auth.uid()  -- User has access to any of the dupe's KBs
        )
    ) THEN
        RAISE EXCEPTION 'Access denied to dupe information';
    END IF;

    RETURN QUERY
    SELECT 
        d.id as dupe_id,
        COALESCE(d.display_name, 'Unknown User') as dupe_display_name,
        COALESCE(d.avatar_url, '') as dupe_avatar_url
    FROM dupes d
    WHERE d.id = p_dupe_id;
END;
$$; 