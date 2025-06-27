-- Create the gmail_emails table to store metadata of synced emails
CREATE TABLE IF NOT EXISTS public.gmail_emails (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    connection_id UUID NOT NULL REFERENCES public.gmail_connections(id) ON DELETE CASCADE,
    gmail_id TEXT NOT NULL,
    thread_id TEXT,
    subject TEXT,
    sender TEXT,
    snippet TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_email_per_connection UNIQUE (connection_id, gmail_id)
);

-- Add comments to explain the table and columns
COMMENT ON TABLE public.gmail_emails IS 'Stores metadata for individual emails synced from a user''s Gmail account.';
COMMENT ON COLUMN public.gmail_emails.connection_id IS 'FK to the gmail_connections table.';
COMMENT ON COLUMN public.gmail_emails.gmail_id IS 'The unique immutable ID for the email from the Gmail API.';
COMMENT ON COLUMN public.gmail_emails.sent_at IS 'Timestamp of when the email was originally sent.';


-- Enable Row Level Security (RLS)
ALTER TABLE public.gmail_emails ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Users can only see emails linked to their own Gmail connection
CREATE POLICY "Allow users to see their own synced emails"
ON public.gmail_emails FOR SELECT
USING (
    auth.uid() = (
        SELECT user_id FROM public.gmail_connections WHERE id = gmail_emails.connection_id
    )
);

-- Users can only insert emails linked to their own Gmail connection
CREATE POLICY "Allow users to insert their own synced emails"
ON public.gmail_emails FOR INSERT
WITH CHECK (
    auth.uid() = (
        SELECT user_id FROM public.gmail_connections WHERE id = gmail_emails.connection_id
    )
);

-- Add an index for faster lookups on connection_id
CREATE INDEX IF NOT EXISTS idx_gmail_emails_connection_id ON public.gmail_emails(connection_id); 