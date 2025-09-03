-- Migration: Fix username availability function to ensure it works correctly
-- File: server/supabase/migrations/20250103_fix_username_function.sql

-- Drop and recreate the function to ensure it's working properly
DROP FUNCTION IF EXISTS public.check_username_availability(text);

-- Recreate the function with proper logic (no logs to keep it clean)
CREATE OR REPLACE FUNCTION public.check_username_availability(p_username text)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if username is available (returns true if available, false if taken)
  -- Count existing usernames that match (excluding NULL)
  RETURN NOT EXISTS (
    SELECT 1 
    FROM dupes 
    WHERE username = p_username 
    AND username IS NOT NULL
  );
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.check_username_availability(text) TO authenticated;

-- Test the function to make sure it works
-- This should return true since no usernames are set yet
DO $$
DECLARE
  test_result BOOLEAN;
BEGIN
  SELECT public.check_username_availability('ahsan') INTO test_result;
  RAISE NOTICE 'Username availability test for "ahsan": %', test_result;
END $$;
