-- RPC functions for managing platform connections using the share_groups infrastructure

-- ====================================================================
-- Function: get_user_connections
-- Purpose: Get all platform connections for a user (both sent and received)
-- Returns: Connection details with other user info and sharing status
-- ====================================================================

-- Drop existing function first (required when changing return type)
DROP FUNCTION IF EXISTS get_user_connections(uuid);

CREATE OR REPLACE FUNCTION get_user_connections(p_user_id uuid)
RETURNS TABLE (
  connection_id uuid,
  share_group_id uuid,
  other_user_id uuid,
  other_user_email text,
  other_user_display_name text,
  other_user_avatar_url text,
  status share_member_status,
  is_requester boolean,
  created_at timestamptz,
  updated_at timestamptz,
  accepted_at timestamptz,
  kb_count bigint,
  outgoing_kb_count bigint,
  incoming_kb_count bigint,
  message text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH user_connections AS (
    -- Get unique connections by other_user_id to avoid duplicates
    SELECT DISTINCT ON (combined_connections.other_user_id)
      combined_connections.other_user_id,
      combined_connections.connection_id,
      combined_connections.status,
      combined_connections.created_at,
      combined_connections.updated_at,
      combined_connections.accepted_at,
      combined_connections.message,
      combined_connections.is_requester,
      combined_connections.my_share_group_id,
      combined_connections.their_share_group_id
    FROM (
      -- Connections where I'm the requester
      SELECT 
        sgm.grantee_user_id as other_user_id,
        sgm.id as connection_id,
        sgm.status,
        sgm.created_at,
        sgm.updated_at,
        sgm.accepted_at,
        sgm.message,
        true as is_requester,
        sgm.share_group_id as my_share_group_id,
        reverse_sgm.share_group_id as their_share_group_id,
        sgm.created_at as sort_date
      FROM share_group_members sgm
      INNER JOIN share_groups sg ON sgm.share_group_id = sg.id
      LEFT JOIN share_group_members reverse_sgm ON (
        reverse_sgm.requested_by = sgm.grantee_user_id 
        AND reverse_sgm.grantee_user_id = p_user_id
        AND reverse_sgm.status = 'accepted'
      )
      LEFT JOIN share_groups reverse_sg ON reverse_sgm.share_group_id = reverse_sg.id
      WHERE sgm.requested_by = p_user_id
        AND sg.connection_type = 'platform_connection'
        AND (reverse_sg.connection_type = 'platform_connection' OR reverse_sg.connection_type IS NULL)
      
      UNION ALL
      
      -- Connections where I'm the grantee (only if no requester record exists)
      SELECT 
        sgm.requested_by as other_user_id,
        sgm.id as connection_id,
        sgm.status,
        sgm.created_at,
        sgm.updated_at,
        sgm.accepted_at,
        sgm.message,
        false as is_requester,
        reverse_sgm.share_group_id as my_share_group_id,
        sgm.share_group_id as their_share_group_id,
        sgm.created_at as sort_date
      FROM share_group_members sgm
      INNER JOIN share_groups sg ON sgm.share_group_id = sg.id
      LEFT JOIN share_group_members reverse_sgm ON (
        reverse_sgm.requested_by = p_user_id 
        AND reverse_sgm.grantee_user_id = sgm.requested_by
      )
      LEFT JOIN share_groups reverse_sg ON reverse_sgm.share_group_id = reverse_sg.id
      WHERE sgm.grantee_user_id = p_user_id
        AND sg.connection_type = 'platform_connection'
        AND reverse_sgm.id IS NULL  -- Only include if no requester record exists
        AND (reverse_sg.connection_type = 'platform_connection' OR reverse_sg.connection_type IS NULL)
    ) combined_connections
    ORDER BY combined_connections.other_user_id, combined_connections.sort_date ASC
  )
  SELECT 
    uc.connection_id,
    CASE WHEN uc.is_requester THEN uc.my_share_group_id ELSE uc.their_share_group_id END as share_group_id,
    uc.other_user_id,
    au.email::text as other_user_email,
    d.display_name as other_user_display_name,
    d.avatar_url as other_user_avatar_url,
    uc.status,
    uc.is_requester,
    uc.created_at,
    uc.updated_at,
    uc.accepted_at,
    COALESCE(my_kb_counts.kb_count, 0) + COALESCE(their_kb_counts.kb_count, 0) as kb_count,
    COALESCE(my_kb_counts.kb_count, 0) as outgoing_kb_count,
    COALESCE(their_kb_counts.kb_count, 0) as incoming_kb_count,
    uc.message
  FROM user_connections uc
  LEFT JOIN dupes d ON uc.other_user_id = d.user_id
  LEFT JOIN auth.users au ON uc.other_user_id = au.id
  LEFT JOIN (
    SELECT sgk.share_group_id, COUNT(*) as kb_count
    FROM share_group_kbs sgk
    GROUP BY sgk.share_group_id
  ) my_kb_counts ON uc.my_share_group_id = my_kb_counts.share_group_id
  LEFT JOIN (
    SELECT sgk.share_group_id, COUNT(*) as kb_count
    FROM share_group_kbs sgk
    GROUP BY sgk.share_group_id
  ) their_kb_counts ON uc.their_share_group_id = their_kb_counts.share_group_id

  ORDER BY uc.created_at DESC;
END;
$$;

-- ====================================================================
-- Function: send_connection_request
-- Purpose: Send a platform connection request to another user with selected KBs
-- Creates: share_group + share_group_kbs + share_group_members
-- ====================================================================
CREATE OR REPLACE FUNCTION send_connection_request(
  p_requester_user_id uuid,
  p_grantee_user_id uuid,
  p_kb_ids uuid[],
  p_message text DEFAULT NULL
)
RETURNS TABLE (
  success boolean,
  connection_id uuid,
  share_group_id uuid,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_requester_dupe_id uuid;
  v_new_share_group_id uuid;
  v_new_connection_id uuid;
  v_kb_count integer;
BEGIN
  -- Validate inputs
  IF p_requester_user_id = p_grantee_user_id THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::uuid, 'Cannot connect to yourself'::text;
    RETURN;
  END IF;

  IF p_kb_ids IS NULL OR array_length(p_kb_ids, 1) = 0 THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::uuid, 'At least one knowledge base must be selected'::text;
    RETURN;
  END IF;

  -- Get requester's dupe ID
  SELECT id INTO v_requester_dupe_id 
  FROM dupes 
  WHERE user_id = p_requester_user_id;

  IF v_requester_dupe_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::uuid, 'Requester dupe not found'::text;
    RETURN;
  END IF;

  -- Verify all KBs belong to the requester's dupe
  SELECT COUNT(*) INTO v_kb_count
  FROM knowledge_bases kb
  WHERE kb.id = ANY(p_kb_ids) AND kb.dupe_id = v_requester_dupe_id;

  IF v_kb_count != array_length(p_kb_ids, 1) THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::uuid, 'One or more knowledge bases not found or not owned'::text;
    RETURN;
  END IF;

  -- Check if there's already a pending request from this user to the target user
  IF EXISTS (
    SELECT 1 
    FROM share_group_members sgm
    INNER JOIN share_groups sg ON sgm.share_group_id = sg.id
    INNER JOIN dupes d ON sg.dupe_id = d.id
    WHERE d.user_id = p_requester_user_id
      AND sgm.grantee_user_id = p_grantee_user_id
      AND sgm.status = 'pending'
      AND sg.connection_type = 'platform_connection'
  ) THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::uuid, 'A pending connection request already exists'::text;
    RETURN;
  END IF;

  -- Create the share group
  INSERT INTO share_groups (dupe_id, created_by, label, connection_type)
  VALUES (
    v_requester_dupe_id,
    p_requester_user_id,
    'Platform Connection',
    'platform_connection'
  )
  RETURNING id INTO v_new_share_group_id;

  -- Add KBs to the share group
  INSERT INTO share_group_kbs (share_group_id, knowledge_base_id)
  SELECT v_new_share_group_id, unnest(p_kb_ids);

  -- Create the connection request
  INSERT INTO share_group_members (
    share_group_id,
    grantee_user_id,
    requested_by,
    status,
    message
  )
  VALUES (
    v_new_share_group_id,
    p_grantee_user_id,
    p_requester_user_id,
    'pending',
    p_message
  )
  RETURNING id INTO v_new_connection_id;

  -- Return success
  RETURN QUERY SELECT true, v_new_connection_id, v_new_share_group_id, NULL::text;
END;
$$;

-- ====================================================================
-- Function: update_connection_status
-- Purpose: Accept or reject a platform connection request
-- ====================================================================
CREATE OR REPLACE FUNCTION update_connection_status(
  p_connection_id uuid,
  p_user_id uuid,
  p_status share_member_status
)
RETURNS TABLE (
  success boolean,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current_status share_member_status;
BEGIN
  -- Validate status
  IF p_status NOT IN ('accepted', 'rejected') THEN
    RETURN QUERY SELECT false, 'Status must be accepted or rejected'::text;
    RETURN;
  END IF;

  -- Check if the user is the grantee and the request is pending
  SELECT sgm.status INTO v_current_status
  FROM share_group_members sgm
  INNER JOIN share_groups sg ON sgm.share_group_id = sg.id
  WHERE sgm.id = p_connection_id 
    AND sgm.grantee_user_id = p_user_id
    AND sg.connection_type = 'platform_connection';

  IF v_current_status IS NULL THEN
    RETURN QUERY SELECT false, 'Connection request not found or access denied'::text;
    RETURN;
  END IF;

  IF v_current_status != 'pending' THEN
    RETURN QUERY SELECT false, 'Connection request is no longer pending'::text;
    RETURN;
  END IF;

  -- Update the status
  UPDATE share_group_members 
  SET 
    status = p_status,
    updated_at = now(),
    accepted_at = CASE WHEN p_status = 'accepted' THEN now() ELSE NULL END,
    rejected_at = CASE WHEN p_status = 'rejected' THEN now() ELSE NULL END
  WHERE id = p_connection_id;

  -- If rejected, deactivate the share group
  IF p_status = 'rejected' THEN
    UPDATE share_groups 
    SET is_active = false 
    WHERE id = (
      SELECT share_group_id 
      FROM share_group_members 
      WHERE id = p_connection_id
    );
  END IF;

  RETURN QUERY SELECT true, NULL::text;
END;
$$;

-- ====================================================================
-- Function: remove_connection
-- Purpose: Remove/revoke a platform connection (for both requester and grantee)
-- ====================================================================
CREATE OR REPLACE FUNCTION remove_connection(
  p_connection_id uuid,
  p_user_id uuid
)
RETURNS TABLE (
  success boolean,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_share_group_id uuid;
  v_is_requester boolean;
  v_is_grantee boolean;
BEGIN
  -- Check if user has permission to remove this connection
  SELECT 
    sgm.share_group_id,
    (sgm.requested_by = p_user_id) as is_requester,
    (sgm.grantee_user_id = p_user_id) as is_grantee
  INTO v_share_group_id, v_is_requester, v_is_grantee
  FROM share_group_members sgm
  INNER JOIN share_groups sg ON sgm.share_group_id = sg.id
  WHERE sgm.id = p_connection_id
    AND sg.connection_type = 'platform_connection';

  IF v_share_group_id IS NULL THEN
    RETURN QUERY SELECT false, 'Connection not found'::text;
    RETURN;
  END IF;

  IF NOT (v_is_requester OR v_is_grantee) THEN
    RETURN QUERY SELECT false, 'Access denied'::text;
    RETURN;
  END IF;

  -- Update status to revoked
  UPDATE share_group_members 
  SET 
    status = 'revoked',
    updated_at = now(),
    revoked_at = now()
  WHERE id = p_connection_id;

  -- Deactivate the share group
  UPDATE share_groups 
  SET is_active = false 
  WHERE id = v_share_group_id;

  RETURN QUERY SELECT true, NULL::text;
END;
$$;
