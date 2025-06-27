export interface GmailOAuthTokens {
  access_token: string;
  refresh_token: string;
  scope: string;
  token_type: string;
  expiry_date: number;
}

export interface GmailEmail {
  id: string;
  threadId: string;
  snippet: string;
  payload: {
    headers: Array<{
      name: string;
      value: string;
    }>;
    body?: {
      data?: string;
    };
    parts?: Array<{
      mimeType: string;
      body: {
        data?: string;
      };
    }>;
  };
  internalDate: string;
}

export interface GmailConnectionData {
  id: string;
  user_id: string;
  email: string;
  token_expiry: string;
  last_sync: string | null;
  total_emails_synced: number;
  sync_enabled: boolean;
  created_at: string;
}

export interface EmailSyncResult {
  success: boolean;
  emails_synced: number;
  error?: string;
}

export interface ExtractedEmailContent {
  subject: string;
  from: string;
  text: string;
  date: string;
} 