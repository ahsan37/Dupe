-- Migration: Updated CRUD functions for knowledge_items
-- Updated to remove raw_text dependency and add storage_path support
-- File: server/supabase/migrations/20250601_update_knowledge_items_functions.sql

/* ─────────────────────────────────────────────────────────────
   1. CREATE Knowledge Item (Updated)
   ──────────────────────────────────────────────────────────── */
CREATE OR REPLACE FUNCTION public.create_knowledge_item(
  p_kb_id uuid,
  p_source_type text,
  p_source_ref text,
  p_storage_path text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_graphlit_content_id uuid DEFAULT NULL
)
RETURNS knowledge_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item knowledge_items;
BEGIN
  -- Permission check: writable if owner OR shared with 'write' access
  IF NOT EXISTS (
    /* owner path */
    SELECT 1
    FROM public.knowledge_bases k
    JOIN public.dupes d ON d.id = k.dupe_id
    WHERE k.id = p_kb_id
      AND d.user_id = auth.uid()
    UNION ALL
    /* shared‑write path */
    SELECT 1
    FROM public.knowledge_base_access a
    WHERE a.kb_id = p_kb_id
      AND a.permission = 'write'
      AND (
        a.grantee_user_id = auth.uid()
        OR a.grantee_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
      )
  ) THEN
    RAISE EXCEPTION 'User does not have write permission to the knowledge base (no_write_permission).';
  END IF;

  INSERT INTO public.knowledge_items(
    kb_id,
    source_type,
    source_ref,
    storage_path,
    metadata,
    graphlit_content_id
  )
  VALUES (
    p_kb_id,
    p_source_type,
    p_source_ref,
    p_storage_path,
    p_metadata,
    p_graphlit_content_id
  )
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

/* ─────────────────────────────────────────────────────────────
   2. UPDATE Knowledge Item (Updated)
   ──────────────────────────────────────────────────────────── */
CREATE OR REPLACE FUNCTION public.update_knowledge_item(
  p_item_id uuid,
  p_source_ref text DEFAULT NULL,
  p_storage_path text DEFAULT NULL,
  p_metadata jsonb DEFAULT NULL
)
RETURNS knowledge_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item knowledge_items;
BEGIN
  -- Permission check: same write permission check but via item_id
  IF NOT EXISTS (
    /* owner */
    SELECT 1
    FROM knowledge_items i
    JOIN knowledge_bases k ON k.id = i.kb_id
    JOIN dupes d ON d.id = k.dupe_id
    WHERE i.id = p_item_id
      AND d.user_id = auth.uid()
    UNION ALL
    /* shared write */
    SELECT 1
    FROM knowledge_items i
    JOIN knowledge_base_access a ON a.kb_id = i.kb_id
    WHERE i.id = p_item_id
      AND a.permission = 'write'
      AND (
        a.grantee_user_id = auth.uid()
        OR a.grantee_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
      )
  ) THEN
    RAISE EXCEPTION 'User does not have write permission (no_write_permission).';
  END IF;

  UPDATE knowledge_items
  SET 
    source_ref = COALESCE(p_source_ref, source_ref),
    storage_path = COALESCE(p_storage_path, storage_path),
    metadata = COALESCE(p_metadata, metadata)
  WHERE id = p_item_id
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

/* ─────────────────────────────────────────────────────────────
   3. DELETE Knowledge Item (Same as before)
   ──────────────────────────────────────────────────────────── */
CREATE OR REPLACE FUNCTION public.delete_knowledge_item(
  p_item_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Permission check
  IF NOT EXISTS (
    SELECT 1
    FROM knowledge_items i
    JOIN knowledge_bases k ON k.id = i.kb_id
    JOIN dupes d ON d.id = k.dupe_id
    WHERE i.id = p_item_id
      AND d.user_id = auth.uid()
    UNION ALL
    SELECT 1
    FROM knowledge_items i
    JOIN knowledge_base_access a ON a.kb_id = i.kb_id
    WHERE i.id = p_item_id
      AND a.permission = 'write'
      AND (
        a.grantee_user_id = auth.uid()
        OR a.grantee_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
      )
  ) THEN
    RAISE EXCEPTION 'User does not have write permission (no_write_permission).';
  END IF;

  DELETE FROM knowledge_items WHERE id = p_item_id;
  RETURN TRUE;
END;
$$;

/* ─────────────────────────────────────────────────────────────
   4. GET Knowledge Items by KB (New function)
   ──────────────────────────────────────────────────────────── */
CREATE OR REPLACE FUNCTION public.get_knowledge_items_by_kb(
  p_kb_id uuid
)
RETURNS TABLE(
  id uuid,
  kb_id uuid,
  source_type text,
  source_ref text,
  storage_path text,
  metadata jsonb,
  graphlit_content_id uuid,
  ingested_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Permission check: readable if owner OR shared with any permission
  IF NOT EXISTS (
    /* owner path */
    SELECT 1
    FROM public.knowledge_bases k
    JOIN public.dupes d ON d.id = k.dupe_id
    WHERE k.id = p_kb_id
      AND d.user_id = auth.uid()
    UNION ALL
    /* shared path */
    SELECT 1
    FROM public.knowledge_base_access a
    WHERE a.kb_id = p_kb_id
      AND (
        a.grantee_user_id = auth.uid()
        OR a.grantee_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
      )
  ) THEN
    RAISE EXCEPTION 'User does not have access to this knowledge base (no_read_permission).';
  END IF;

  RETURN QUERY
  SELECT 
    ki.id,
    ki.kb_id,
    ki.source_type,
    ki.source_ref,
    ki.storage_path,
    ki.metadata,
    ki.graphlit_content_id,
    ki.ingested_at
  FROM knowledge_items ki
  WHERE ki.kb_id = p_kb_id
  ORDER BY ki.ingested_at DESC;
END;
$$;

/* ─────────────────────────────────────────────────────────────
   5. GET Single Knowledge Item (New function)
   ──────────────────────────────────────────────────────────── */
CREATE OR REPLACE FUNCTION public.get_knowledge_item(
  p_item_id uuid
)
RETURNS knowledge_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item knowledge_items;
BEGIN
  -- Permission check: readable if owner OR shared with any permission
  IF NOT EXISTS (
    /* owner path */
    SELECT 1
    FROM knowledge_items i
    JOIN knowledge_bases k ON k.id = i.kb_id
    JOIN dupes d ON d.id = k.dupe_id
    WHERE i.id = p_item_id
      AND d.user_id = auth.uid()
    UNION ALL
    /* shared path */
    SELECT 1
    FROM knowledge_items i
    JOIN knowledge_base_access a ON a.kb_id = i.kb_id
    WHERE i.id = p_item_id
      AND (
        a.grantee_user_id = auth.uid()
        OR a.grantee_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
      )
  ) THEN
    RAISE EXCEPTION 'User does not have access to this knowledge item (no_read_permission).';
  END IF;

  SELECT * INTO v_item
  FROM knowledge_items
  WHERE id = p_item_id;

  IF v_item IS NULL THEN
    RAISE EXCEPTION 'Knowledge item not found.';
  END IF;

  RETURN v_item;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.create_knowledge_item(uuid, text, text, text, jsonb, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_knowledge_item(uuid, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_knowledge_item(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_knowledge_items_by_kb(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_knowledge_item(uuid) TO authenticated; 