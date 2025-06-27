-- Migration: Add Vault Functions for Gmail OAuth Tokens
-- Description: Create secure functions to store/retrieve Gmail OAuth tokens using Supabase Vault

-- Note: Supabase Vault extension should already be enabled by default
-- If you get errors, you may need to enable it manually in the Supabase dashboard
-- CREATE EXTENSION IF NOT EXISTS supabase_vault WITH schema vault;

-- Function to store Gmail OAuth tokens in Vault
CREATE OR REPLACE FUNCTION store_gmail_tokens(
  p_user_id uuid,
  p_email text,
  p_access_token text,
  p_refresh_token text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  access_token_id uuid;
  refresh_token_id uuid;
  secret_name_access text;
  secret_name_refresh text;
BEGIN
  -- Check if current role is service_role
  IF current_setting('role') != 'service_role' THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  -- Create unique secret names using user_id and email
  secret_name_access := 'gmail_access_token_' || p_user_id::text || '_' || replace(p_email, '@', '_at_');
  secret_name_refresh := 'gmail_refresh_token_' || p_user_id::text || '_' || replace(p_email, '@', '_at_');

  -- Store access token in vault
  access_token_id := vault.create_secret(
    p_access_token,
    secret_name_access,
    'Gmail access token for user: ' || p_email
  );

  -- Store refresh token in vault
  refresh_token_id := vault.create_secret(
    p_refresh_token,
    secret_name_refresh,
    'Gmail refresh token for user: ' || p_email
  );

  -- Return access token ID (we'll store this as reference)
  RETURN access_token_id;
END;
$$;

-- Function to retrieve Gmail OAuth tokens from Vault
CREATE OR REPLACE FUNCTION get_gmail_tokens(
  p_user_id uuid,
  p_email text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  secret_name_access text;
  secret_name_refresh text;
  access_token text;
  refresh_token text;
BEGIN
  -- Check if current role is service_role
  IF current_setting('role') != 'service_role' THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  -- Create secret names
  secret_name_access := 'gmail_access_token_' || p_user_id::text || '_' || replace(p_email, '@', '_at_');
  secret_name_refresh := 'gmail_refresh_token_' || p_user_id::text || '_' || replace(p_email, '@', '_at_');

  -- Retrieve tokens from vault
  SELECT decrypted_secret INTO access_token
  FROM vault.decrypted_secrets
  WHERE name = secret_name_access;

  SELECT decrypted_secret INTO refresh_token
  FROM vault.decrypted_secrets
  WHERE name = secret_name_refresh;

  -- Return as JSON object
  RETURN json_build_object(
    'access_token', access_token,
    'refresh_token', refresh_token
  );
END;
$$;

-- Function to update Gmail access token in Vault (for token refresh)
CREATE OR REPLACE FUNCTION update_gmail_access_token(
  p_user_id uuid,
  p_email text,
  p_new_access_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  secret_name_access text;
  secret_id uuid;
BEGIN
  -- Check if current role is service_role
  IF current_setting('role') != 'service_role' THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  -- Create secret name
  secret_name_access := 'gmail_access_token_' || p_user_id::text || '_' || replace(p_email, '@', '_at_');

  -- Get the secret ID
  SELECT id INTO secret_id
  FROM vault.decrypted_secrets
  WHERE name = secret_name_access;

  -- Update the secret
  IF secret_id IS NOT NULL THEN
    PERFORM vault.update_secret(
      secret_id,
      p_new_access_token,
      secret_name_access,
      'Gmail access token for user: ' || p_email
    );
    RETURN true;
  ELSE
    RETURN false;
  END IF;
END;
$$;

-- Function to delete Gmail tokens from Vault
CREATE OR REPLACE FUNCTION delete_gmail_tokens(
  p_user_id uuid,
  p_email text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  secret_name_access text;
  secret_name_refresh text;
BEGIN
  -- Check if current role is service_role
  IF current_setting('role') != 'service_role' THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  -- Create secret names
  secret_name_access := 'gmail_access_token_' || p_user_id::text || '_' || replace(p_email, '@', '_at_');
  secret_name_refresh := 'gmail_refresh_token_' || p_user_id::text || '_' || replace(p_email, '@', '_at_');

  -- Delete tokens from vault
  DELETE FROM vault.decrypted_secrets WHERE name = secret_name_access;
  DELETE FROM vault.decrypted_secrets WHERE name = secret_name_refresh;

  RETURN true;
END;
$$;

-- Grant execute permissions to service_role
GRANT EXECUTE ON FUNCTION store_gmail_tokens(uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION get_gmail_tokens(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION update_gmail_access_token(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION delete_gmail_tokens(uuid, text) TO service_role; 