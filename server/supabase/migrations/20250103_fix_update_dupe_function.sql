-- Migration: Fix update_dupe function to handle username parameter
-- File: server/supabase/migrations/20250103_fix_update_dupe_function.sql

-- Drop the existing function first
DROP FUNCTION IF EXISTS public.update_dupe(uuid, text, text);

-- Recreate the function with the new signature including username and avatar
CREATE OR REPLACE FUNCTION public.update_dupe(
  p_dupe_id uuid,
  p_display_name text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL,
  p_username text DEFAULT NULL
)
RETURNS dupes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dupe dupes;
BEGIN
  -- Check ownership
  IF NOT EXISTS (SELECT 1 FROM dupes WHERE id = p_dupe_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'dupe_not_found_or_no_access';
  END IF;

  -- Check username uniqueness if provided
  IF p_username IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM dupes WHERE username = p_username AND id != p_dupe_id) THEN
      RAISE EXCEPTION 'username_already_taken';
    END IF;
  END IF;

  -- Update dupe
  UPDATE dupes 
  SET 
    display_name = COALESCE(p_display_name, display_name),
    avatar_url = COALESCE(p_avatar_url, avatar_url),
    username = COALESCE(p_username, username)
  WHERE id = p_dupe_id AND user_id = auth.uid()
  RETURNING * INTO v_dupe;

  RETURN v_dupe;
END;
$$;
