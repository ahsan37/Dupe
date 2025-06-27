-- Add Gmail connections table for storing user Gmail OAuth tokens and connection data
CREATE TABLE IF NOT EXISTS gmail_connections (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expiry TIMESTAMP WITH TIME ZONE NOT NULL,
    last_sync TIMESTAMP WITH TIME ZONE,
    total_emails_synced INTEGER DEFAULT 0,
    sync_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure one Gmail connection per user
    UNIQUE(user_id, email)
);

-- Create index on user_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_gmail_connections_user_id ON gmail_connections(user_id);

-- Create index on email for searching by email
CREATE INDEX IF NOT EXISTS idx_gmail_connections_email ON gmail_connections(email);

-- Add RLS policies for Gmail connections
ALTER TABLE gmail_connections ENABLE ROW LEVEL SECURITY;

-- Users can only see their own Gmail connections
CREATE POLICY "Users can view own gmail connections"
    ON gmail_connections FOR SELECT
    USING (auth.uid() = user_id);

-- Users can insert their own Gmail connections
CREATE POLICY "Users can insert own gmail connections"
    ON gmail_connections FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Users can update their own Gmail connections
CREATE POLICY "Users can update own gmail connections"
    ON gmail_connections FOR UPDATE
    USING (auth.uid() = user_id);

-- Users can delete their own Gmail connections
CREATE POLICY "Users can delete own gmail connections"
    ON gmail_connections FOR DELETE
    USING (auth.uid() = user_id);

-- Create function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_gmail_connections_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER trigger_update_gmail_connections_updated_at
    BEFORE UPDATE ON gmail_connections
    FOR EACH ROW
    EXECUTE FUNCTION update_gmail_connections_updated_at();

-- Add function to get user's Gmail connection
CREATE OR REPLACE FUNCTION get_user_gmail_connection(p_user_id UUID)
RETURNS TABLE (
    id UUID,
    email VARCHAR(255),
    token_expiry TIMESTAMP WITH TIME ZONE,
    last_sync TIMESTAMP WITH TIME ZONE,
    total_emails_synced INTEGER,
    sync_enabled BOOLEAN,
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        gc.id,
        gc.email,
        gc.token_expiry,
        gc.last_sync,
        gc.total_emails_synced,
        gc.sync_enabled,
        gc.created_at
    FROM gmail_connections gc
    WHERE gc.user_id = p_user_id
    AND gc.sync_enabled = true
    ORDER BY gc.created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add function to check if user has Gmail connected
CREATE OR REPLACE FUNCTION user_has_gmail_connected(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM gmail_connections 
        WHERE user_id = p_user_id 
        AND sync_enabled = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER; 