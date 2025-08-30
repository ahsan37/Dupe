-- Functions for managing knowledge bases in platform connections

-- ====================================================================
-- Function: update_connection_shared_kbs
-- Purpose: Update which KBs are shared in a platform connection (only by requester)
-- ====================================================================
CREATE OR REPLACE FUNCTION update_connection_shared_kbs(
  p_connection_id uuid,
  p_user_id uuid,
  p_kb_ids uuid[]
)
RETURNS TABLE (
  success boolean,
  error_message text,
  kb_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_share_group_id uuid;
  v_user_share_group_id uuid;
  v_requester_user_id uuid;
  v_grantee_user_id uuid;
  v_user_dupe_id uuid;
  v_requester_dupe_id uuid;
  v_is_requester boolean := false;
  v_kb_count integer;
  v_connection_status share_member_status;
BEGIN
  -- Validate inputs
  IF p_kb_ids IS NULL THEN
    p_kb_ids := ARRAY[]::uuid[];
  END IF;

  -- Get connection details and determine the other user
  SELECT 
    sgm.share_group_id,
    sgm.status,
    sgm.requested_by,
    sgm.grantee_user_id,
    (sgm.requested_by = p_user_id) as is_requester
  INTO v_share_group_id, v_connection_status, v_requester_user_id, v_grantee_user_id, v_is_requester
  FROM share_group_members sgm
  INNER JOIN share_groups sg ON sgm.share_group_id = sg.id
  WHERE sgm.id = p_connection_id
    AND sg.connection_type = 'platform_connection';

  IF v_share_group_id IS NULL THEN
    RETURN QUERY SELECT false, 'Connection not found'::text, 0;
    RETURN;
  END IF;

  -- Determine which user we're working with and find/create their share_group
  IF v_is_requester THEN
    -- User is the original requester - use the existing share_group
    v_user_share_group_id := v_share_group_id;
  ELSE
    -- User is the grantee wanting to share back - find or create their share_group
    SELECT sg.id INTO v_user_share_group_id
    FROM share_groups sg
    INNER JOIN dupes d ON sg.dupe_id = d.id
    WHERE d.user_id = p_user_id
      AND sg.connection_type = 'platform_connection'
      AND EXISTS (
        SELECT 1 FROM share_group_members sgm2 
        WHERE sgm2.share_group_id = sg.id 
          AND sgm2.grantee_user_id = v_requester_user_id
          AND sgm2.requested_by = p_user_id
      );
    
    -- If no reverse share_group exists, create one
    IF v_user_share_group_id IS NULL THEN
      -- Get user's dupe_id (will be used for validation later too)
      SELECT id INTO v_user_dupe_id FROM dupes WHERE user_id = p_user_id;
      
      IF v_user_dupe_id IS NULL THEN
        RETURN QUERY SELECT false, 'User dupe not found'::text, 0;
        RETURN;
      END IF;
      
      -- Create new share_group for the grantee
      INSERT INTO share_groups (dupe_id, created_by, label, connection_type)
      VALUES (
        v_user_dupe_id, 
        p_user_id, 
        'Platform Connection', 
        'platform_connection'
      )
      RETURNING id INTO v_user_share_group_id;
      
      -- Create corresponding share_group_member entry
      INSERT INTO share_group_members (
        share_group_id, 
        requested_by, 
        grantee_user_id, 
        status,
        accepted_at
      ) VALUES (
        v_user_share_group_id,
        p_user_id,
        v_requester_user_id,
        'accepted',
        now()
      );
    END IF;
  END IF;

  -- Get the user's dupe ID for validation (if not already set)
  IF v_user_dupe_id IS NULL THEN
    SELECT id INTO v_user_dupe_id FROM dupes WHERE user_id = p_user_id;
  END IF;

  -- If KBs are specified, verify they belong to the current user's dupe
  IF array_length(p_kb_ids, 1) > 0 THEN
    SELECT COUNT(*) INTO v_kb_count
    FROM knowledge_bases kb
    WHERE kb.id = ANY(p_kb_ids) AND kb.dupe_id = v_user_dupe_id;

    IF v_kb_count != array_length(p_kb_ids, 1) THEN
      RETURN QUERY SELECT false, 'One or more knowledge bases not found or not owned'::text, 0;
      RETURN;
    END IF;
  END IF;

  -- Remove existing KB associations from user's share_group
  DELETE FROM share_group_kbs 
  WHERE share_group_id = v_user_share_group_id;

  -- Add new KB associations to user's share_group
  IF array_length(p_kb_ids, 1) > 0 THEN
    INSERT INTO share_group_kbs (share_group_id, knowledge_base_id)
    SELECT v_user_share_group_id, unnest(p_kb_ids);
  END IF;

  -- Note: share_groups table doesn't need timestamp update for KB changes

  RETURN QUERY SELECT true, NULL::text, array_length(p_kb_ids, 1);
END;
$$;

-- ====================================================================
-- Function: get_pending_connection_requests
-- Purpose: Get pending platform connection requests for a user (received requests only)
-- ====================================================================
CREATE OR REPLACE FUNCTION get_pending_connection_requests(p_user_id uuid)
RETURNS TABLE (
  connection_id uuid,
  share_group_id uuid,
  requester_user_id uuid,
  requester_email text,
  requester_display_name text,
  requester_avatar_url text,
  message text,
  created_at timestamptz,
  kb_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sgm.id as connection_id,
    sg.id as share_group_id,
    d.user_id as requester_user_id,
    au.email::text as requester_email,
    d.display_name as requester_display_name,
    d.avatar_url as requester_avatar_url,
    sgm.message,
    sgm.created_at,
    COALESCE(kb_counts.kb_count, 0) as kb_count
  FROM share_group_members sgm
  INNER JOIN share_groups sg ON sgm.share_group_id = sg.id
  INNER JOIN dupes d ON sg.dupe_id = d.id
  LEFT JOIN auth.users au ON d.user_id = au.id
  LEFT JOIN (
    SELECT sgk.share_group_id, COUNT(*) as kb_count
    FROM share_group_kbs sgk
    GROUP BY sgk.share_group_id
  ) kb_counts ON sg.id = kb_counts.share_group_id
  WHERE sgm.grantee_user_id = p_user_id
    AND sgm.status = 'pending'
    AND sg.connection_type = 'platform_connection'
    AND sg.is_active = true
  ORDER BY sgm.created_at DESC;
END;
$$;
