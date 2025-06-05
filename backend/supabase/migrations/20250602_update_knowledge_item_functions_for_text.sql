-- Migration: Update knowledge item functions to support title and raw_text columns
-- File: backend/supabase/migrations/20250602_update_knowledge_item_functions_for_text.sql

/* ─────────────────────────────────────────────────────────────
   1. UPDATE create_knowledge_item function to support title and raw_text
   ──────────────────────────────────────────────────────────── */
CREATE OR REPLACE FUNCTION public.create_knowledge_item(
  p_kb_id uuid,
  p_source_type text,
  p_source_ref text,
  p_storage_path text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_graphlit_content_id uuid DEFAULT NULL,
  p_title text DEFAULT NULL,
  p_raw_text text DEFAULT NULL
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
    graphlit_content_id,
    title,
    raw_text
  )
  VALUES (
    p_kb_id,
    p_source_type,
    p_source_ref,
    p_storage_path,
    p_metadata,
    p_graphlit_content_id,
    p_title,
    p_raw_text
  )
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

/* ─────────────────────────────────────────────────────────────
   2. UPDATE update_knowledge_item function to support title and raw_text
   ──────────────────────────────────────────────────────────── */
CREATE OR REPLACE FUNCTION public.update_knowledge_item(
  p_item_id uuid,
  p_source_ref text DEFAULT NULL,
  p_storage_path text DEFAULT NULL,
  p_metadata jsonb DEFAULT NULL,
  p_title text DEFAULT NULL,
  p_raw_text text DEFAULT NULL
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
    metadata = COALESCE(p_metadata, metadata),
    title = COALESCE(p_title, title),
    raw_text = COALESCE(p_raw_text, raw_text)
  WHERE id = p_item_id
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

/* ─────────────────────────────────────────────────────────────
   3. UPDATE get_knowledge_items_by_kb function to include new columns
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
  title text,
  raw_text text,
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
    ki.title,
    ki.raw_text,
    ki.ingested_at
  FROM knowledge_items ki
  WHERE ki.kb_id = p_kb_id
  ORDER BY ki.ingested_at DESC;
END;
$$;

-- Grant execute permissions for the updated functions
GRANT EXECUTE ON FUNCTION public.create_knowledge_item(uuid, text, text, text, jsonb, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_knowledge_item(uuid, text, text, jsonb, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_knowledge_items_by_kb(uuid) TO authenticated; 