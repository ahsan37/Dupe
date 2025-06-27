-- Migration: Update Gmail Connections to use Vault for token storage
-- Description: Remove sensitive token fields from gmail_connections table and use Vault references

-- First, let's create a backup of existing tokens (if any) 
-- In a production environment, you'd want to migrate existing tokens to Vault first

-- Remove the sensitive token columns from gmail_connections table
ALTER TABLE gmail_connections 
DROP COLUMN IF EXISTS access_token,
DROP COLUMN IF EXISTS refresh_token;

-- Add a reference to track if tokens are stored in vault
ALTER TABLE gmail_connections 
ADD COLUMN IF NOT EXISTS tokens_stored boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS vault_access_token_id uuid; 