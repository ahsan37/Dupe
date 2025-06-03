-- Add avatar_url field to the dupes table
ALTER TABLE dupes ADD COLUMN avatar_url text;

-- Update the update_dupe function to handle avatar_url
CREATE OR REPLACE FUNCTION public.update_dupe(
  p_dupe_id uuid,
  p_display_name text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL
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
  IF NOT EXISTS (
    SELECT 1 FROM dupes d 
    WHERE d.id = p_dupe_id 
    AND d.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'dupe_not_found_or_not_owned';
  END IF;

  -- Update the dupe
  UPDATE dupes SET
    display_name = COALESCE(p_display_name, display_name),
    avatar_url = COALESCE(p_avatar_url, avatar_url)
  WHERE id = p_dupe_id
  RETURNING * INTO v_dupe;

  RETURN v_dupe;
END;
$$; 