-- Fix the get_accessible_kbs function to use the correct column name: knowledge_base_id
-- Based on the actual database schema shown in the screenshot

CREATE OR REPLACE FUNCTION get_accessible_kbs(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  name text,
  created_at timestamptz,
  summary text,
  dupe_id uuid,
  owner_dupe_id uuid,
  owner_user_id uuid,
  owner_display_name text,
  owner_avatar_url text,
  document_count int,
  access_type text,   -- 'owner' | 'share_user'
  is_own boolean
)
LANGUAGE sql
SECURITY DEFINER
AS $$
WITH item_counts AS (
  SELECT kb_id, count(*)::int document_count
  FROM knowledge_items
  GROUP BY kb_id
),
own AS (
  SELECT
    kb.id, kb.name, kb.created_at, kb.summary, kb.dupe_id,
    d.id as owner_dupe_id, d.user_id as owner_user_id,
    d.display_name as owner_display_name, d.avatar_url as owner_avatar_url,
    COALESCE(ic.document_count,0) as document_count,
    'owner'::text as access_type,
    true as is_own,
    1 as priority
  FROM knowledge_bases kb
  JOIN dupes d ON d.id = kb.dupe_id
  LEFT JOIN item_counts ic ON ic.kb_id = kb.id
  WHERE d.user_id = p_user_id
),
from_members AS (
  SELECT
    kb.id, kb.name, kb.created_at, kb.summary, kb.dupe_id,
    od.id as owner_dupe_id, od.user_id as owner_user_id,
    od.display_name as owner_display_name, od.avatar_url as owner_avatar_url,
    COALESCE(ic.document_count,0) as document_count,
    'share_user'::text as access_type,
    false as is_own,
    2 as priority
  FROM share_group_members sgm
  JOIN share_groups sg ON sg.id = sgm.share_group_id AND sg.is_active = true
  JOIN share_group_kbs sgk ON sgk.share_group_id = sg.id
  JOIN knowledge_bases kb ON kb.id = sgk.knowledge_base_id  -- Correct column name
  JOIN dupes od ON od.id = kb.dupe_id
  LEFT JOIN item_counts ic ON ic.kb_id = kb.id
  WHERE sgm.grantee_user_id = p_user_id
    AND sgm.status = 'accepted'
    AND (sg.expires_at IS NULL OR sg.expires_at > now())
),
all_rows AS (
  SELECT * FROM own
  UNION ALL
  SELECT * FROM from_members
)
SELECT DISTINCT ON (id)
  id, name, created_at, summary, dupe_id,
  owner_dupe_id, owner_user_id, owner_display_name, owner_avatar_url,
  document_count, access_type, is_own
FROM all_rows
ORDER BY id, priority, created_at DESC;
$$;
