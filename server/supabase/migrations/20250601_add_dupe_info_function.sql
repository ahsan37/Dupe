-- Migration: Add function to get dupe info that can be accessed by other users
-- File: backend/supabase/migrations/20250601_add_dupe_info_function.sql

/* ─────────────────────────────────────────────────────────────
   get_dupe_info(dupe_id uuid)
   • Returns basic dupe info (display_name, avatar_url) that can be accessed by:
     - The dupe owner
     - Users connected to the dupe owner
     - Users who have access to any of the dupe's knowledge bases
   ──────────────────────────────────────────────────────────── */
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
    
    -- 2. User is connected to the dupe owner
    SELECT 1 FROM dupes d
    JOIN dupe_connections dc ON (
      (dc.user_a = d.user_id AND dc.user_b = auth.uid())
      OR 
      (dc.user_b = d.user_id AND dc.user_a = auth.uid())
    )
    WHERE d.id = p_dupe_id
    AND dc.status = 'accepted'
    
    UNION ALL
    
    -- 3. User has access to any of the dupe's knowledge bases
    SELECT 1 FROM dupes d
    JOIN knowledge_bases kb ON kb.dupe_id = d.id
    LEFT JOIN knowledge_base_access kba ON kba.kb_id = kb.id
    WHERE d.id = p_dupe_id
    AND (
      kb.visibility = 'public'
      OR kba.grantee_user_id = auth.uid()
      OR kba.grantee_email = (SELECT email FROM auth.users WHERE id = auth.uid())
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