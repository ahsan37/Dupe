-- Create the get_accessible_kbs RPC function
-- This function returns all knowledge bases accessible to a user:
-- 1. Knowledge bases they own
-- 2. Knowledge bases shared with them through accepted share requests

CREATE OR REPLACE FUNCTION get_accessible_kbs(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  name text,
  visibility text,
  created_at timestamptz,
  summary text,
  dupe_id uuid,
  document_count bigint,
  is_own boolean,
  is_shared boolean,
  access_type text,
  owner_display_name text,
  owner_avatar_url text,
  owner_user_id uuid,
  share_group_id uuid,
  share_label text,
  shared_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  -- Own knowledge bases
  SELECT 
    kb.id,
    kb.name,
    kb.visibility,
    kb.created_at,
    kb.summary,
    kb.dupe_id,
    COALESCE(item_counts.count, 0) as document_count,
    true as is_own,
    false as is_shared,
    'owner'::text as access_type,
    d.display_name as owner_display_name,
    d.avatar_url as owner_avatar_url,
    d.user_id as owner_user_id,
    NULL::uuid as share_group_id,
    NULL::text as share_label,
    NULL::timestamptz as shared_at
  FROM knowledge_bases kb
  INNER JOIN dupes d ON kb.dupe_id = d.id
  LEFT JOIN (
    SELECT 
      kb_id, 
      COUNT(*) as count
    FROM knowledge_items 
    GROUP BY kb_id
  ) item_counts ON kb.id = item_counts.kb_id
  WHERE d.user_id = p_user_id

  UNION ALL

  -- Shared knowledge bases (from accepted share requests)
  SELECT 
    kb.id,
    kb.name,
    kb.visibility,
    kb.created_at,
    kb.summary,
    kb.dupe_id,
    COALESCE(item_counts.count, 0) as document_count,
    false as is_own,
    true as is_shared,
    'shared'::text as access_type,
    owner_dupe.display_name as owner_display_name,
    owner_dupe.avatar_url as owner_avatar_url,
    owner_dupe.user_id as owner_user_id,
    sg.id as share_group_id,
    sg.label as share_label,
    sgm.accepted_at as shared_at
  FROM knowledge_bases kb
  INNER JOIN share_group_kbs sgk ON kb.id = sgk.kb_id
  INNER JOIN share_groups sg ON sgk.share_group_id = sg.id
  INNER JOIN share_group_members sgm ON sg.id = sgm.share_group_id
  INNER JOIN dupes owner_dupe ON sg.dupe_id = owner_dupe.id
  LEFT JOIN (
    SELECT 
      kb_id, 
      COUNT(*) as count
    FROM knowledge_items 
    GROUP BY kb_id
  ) item_counts ON kb.id = item_counts.kb_id
  WHERE sgm.grantee_user_id = p_user_id 
    AND sgm.status = 'accepted'
    AND sg.is_active = true;
END;
$$;
