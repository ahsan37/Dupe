-- Migration: Fix update_dupe function signature conflicts
-- File: server/supabase/migrations/20250103_fix_update_dupe_function_final.sql

-- Drop ALL versions of the update_dupe function to resolve conflicts
DROP FUNCTION IF EXISTS public.update_dupe(uuid, text);
DROP FUNCTION IF EXISTS public.update_dupe(uuid, text, text);
DROP FUNCTION IF EXISTS public.update_dupe(uuid, text, text, text);

-- Create the final version with all parameters (display_name, avatar_url, username)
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

  -- Update dupe (only update fields that are provided)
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

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.update_dupe(uuid, text, text, text) TO authenticated;
