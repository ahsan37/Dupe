-- Migration: Fix get_dupe_info function to use share_group_kbs instead of knowledge_base_access
-- This replaces the old knowledge_base_access table references with the new share_group_kbs infrastructure

CREATE OR REPLACE FUNCTION public.get_dupe_info(
  p_dupe_id uuid
)
RETURNS TABLE(
  id uuid,
  display_name text,
  avatar_url text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if user has access to this dupe's info
  IF NOT EXISTS (
    -- 1. User owns the dupe
    SELECT 1 FROM dupes d 
    WHERE d.id = p_dupe_id AND d.user_id = auth.uid()
    
    UNION ALL
    
    -- 2. User is connected to the dupe owner (using share_groups infrastructure)
    SELECT 1 FROM dupes d
    JOIN share_group_members sgm ON (
      (sgm.requested_by = d.user_id AND sgm.grantee_user_id = auth.uid())
      OR 
      (sgm.grantee_user_id = d.user_id AND sgm.requested_by = auth.uid())
    )
    JOIN share_groups sg ON sgm.share_group_id = sg.id
    WHERE d.id = p_dupe_id
    AND sgm.status = 'accepted'
    AND sg.connection_type = 'platform_connection'
    
    UNION ALL
    
    -- 3. User has access to any of the dupe's knowledge bases via share_group_kbs
    SELECT 1 FROM dupes d
    JOIN knowledge_bases kb ON kb.dupe_id = d.id
    JOIN share_group_kbs sgk ON kb.id = sgk.knowledge_base_id
    JOIN share_groups sg ON sgk.share_group_id = sg.id
    JOIN share_group_members sgm ON sg.id = sgm.share_group_id
    WHERE d.id = p_dupe_id
    AND (
      kb.visibility = 'public'
      OR (sgm.grantee_user_id = auth.uid() AND sgm.status = 'accepted')
    )
  ) THEN
    RAISE EXCEPTION 'no_access_to_dupe_info';
  END IF;

  -- Return the dupe info
  RETURN QUERY
  SELECT 
    d.id,
    COALESCE(d.display_name, 'Unknown User') as display_name,
    COALESCE(d.avatar_url, '') as avatar_url
  FROM dupes d
  WHERE d.id = p_dupe_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.get_dupe_info(uuid) TO authenticated;

COMMENT ON FUNCTION public.get_dupe_info(uuid) IS 
'Returns basic dupe info that can be accessed by the dupe owner, connected users, or users with KB access. Uses share_groups and share_group_kbs infrastructure.';
