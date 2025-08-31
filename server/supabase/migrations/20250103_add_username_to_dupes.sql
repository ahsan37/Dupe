-- Migration: Add username column to dupes table for public sharing URLs
-- File: server/supabase/migrations/20250103_add_username_to_dupes.sql

-- Add username column to dupes table
ALTER TABLE dupes ADD COLUMN username text;

-- Create unique index on username (for username uniqueness)
CREATE UNIQUE INDEX dupes_username_unique_idx ON dupes(username) WHERE username IS NOT NULL;

-- Update the update_dupe function to handle username updates
CREATE OR REPLACE FUNCTION public.update_dupe(
  p_dupe_id uuid,
  p_display_name text DEFAULT NULL,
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
    username = COALESCE(p_username, username)
  WHERE id = p_dupe_id AND user_id = auth.uid()
  RETURNING * INTO v_dupe;

  RETURN v_dupe;
END;
$$;

-- Create function to check username availability
CREATE OR REPLACE FUNCTION public.check_username_availability(p_username text)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if username is available
  RETURN NOT EXISTS (SELECT 1 FROM dupes WHERE username = p_username);
END;
$$;
