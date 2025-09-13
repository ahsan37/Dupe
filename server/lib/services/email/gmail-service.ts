import { google } from "googleapis";
import type { gmail_v1 } from "googleapis";
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { oauth2Client } from '@/lib/clients/gmail';
import type { GmailOAuthTokens, GmailEmail, GmailConnectionData, EmailSyncResult, ExtractedEmailContent } from '@/lib/types/gmail';

interface ThreadMessage {
  id: string;
  from: string;
  to: string;
  date: string;
  subject: string;
  text: string;
  snippet: string;
  isSent: boolean;
}

interface ProcessedThread {
  threadId: string;
  subject: string;
  participants: string[];
  emails: ThreadMessage[];
  lastEmailDate: string;
  sentMessage?: {
    id: string;
    from: string;
    to: string;
    cc?: string;
    bcc?: string;
    date: string;
    subject: string;
    text: string;
    snippet: string;
  };
  newMessage?: {
    id: string;
    from: string;
    to: string;
    date: string;
    subject: string;
    text: string;
    snippet: string;
  };
}
import { threadAnalysisService, type ThreadData } from './thread-analysis-service';
import { removeQuotedContent } from '@/lib/utils/gmail-text-processing';
import { fetchAndParseRawMessage, normalizeParsedMail, pickDisplayText } from '@/lib/services/email/gmail-parser';

/**
 * Gmail Service
 * 
 * Handles all Gmail-related business logic and database operations
 */
export class GmailService {
  private admin = createSupabaseAdminClient();

  /**
   * Generate OAuth URL for Gmail authorization
   */
  getOAuthUrl(): string {
    const scopes = [
      'https://www.googleapis.com/auth/gmail.modify', 
      'https://www.googleapis.com/auth/userinfo.email'
    ];

    console.log('[Gmail OAuth] Environment variables:', {
      CLIENT_ID: process.env.GOOGLE_CLIENT_ID ? '***set***' : 'NOT SET',
      CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ? '***set***' : 'NOT SET',
      REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI || 'NOT SET'
    });

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent'
    });

    console.log('[Gmail OAuth] Generated auth URL:', authUrl);
    return authUrl;
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokensFromCode(code: string): Promise<GmailOAuthTokens> {
    const { tokens } = await oauth2Client.getToken(code);
    
    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error('Failed to obtain access tokens from Google');
    }

    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      scope: tokens.scope || '',
      token_type: tokens.token_type || 'Bearer',
      expiry_date: tokens.expiry_date || Date.now() + 3600000
    };
  }

  /**
   * Get user's email address from Google profile
   */
  async getUserEmail(accessToken: string): Promise<string> {
    oauth2Client.setCredentials({ access_token: accessToken });
    
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data } = await oauth2.userinfo.get();
    
    if (!data.email) {
      throw new Error('Could not retrieve user email from Google');
    }
    
    return data.email;
  }

  /**
   * Refresh expired access token
   */
  async refreshAccessToken(refreshToken: string): Promise<{ access_token: string; expiry_date: number }> {
    oauth2Client.setCredentials({ refresh_token: refreshToken });
    
    const { credentials } = await oauth2Client.refreshAccessToken();
    
    if (!credentials.access_token) {
      throw new Error('Failed to refresh access token');
    }

    return {
      access_token: credentials.access_token,
      expiry_date: credentials.expiry_date || Date.now() + 3600000
    };
  }


  /**
   * Store Gmail connection tokens for a user using Supabase Vault
   */
  async saveGmailConnection(
    userId: string,
    email: string,
    tokens: GmailOAuthTokens
  ): Promise<{ success: boolean; connectionId?: string; error?: string }> {
    try {
      const expiryDate = new Date(tokens.expiry_date);

      const { data: vaultData, error: vaultError } = await this.admin
        .rpc('store_gmail_tokens', {
          p_user_id: userId,
          p_email: email,
          p_access_token: tokens.access_token,
          p_refresh_token: tokens.refresh_token
        });

      if (vaultError) {
        console.error('Error storing tokens in Vault:', vaultError);
        return { success: false, error: `Failed to store tokens securely: ${vaultError.message}` };
      }

      const vaultAccessTokenId = vaultData;

      // Store connection metadata (non-sensitive data) in the database
      const { data, error } = await this.admin
        .from('gmail_connections')
        .upsert({
          user_id: userId,
          email: email,
          token_expiry: expiryDate.toISOString(),
          sync_enabled: true,
          tokens_stored: true,
          vault_access_token_id: vaultAccessTokenId,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id, email'
        })
        .select('id')
        .single();

      if (error) {
        console.error('Error saving Gmail connection metadata:', error);
        // Clean up vault tokens if database save fails
        await this.admin.rpc('delete_gmail_tokens', {
          p_user_id: userId,
          p_email: email
        });
        return { success: false, error: error.message };
      }

      console.log(`Gmail connection saved securely for user ${userId}, email: ${email}`);
      return { success: true, connectionId: data.id };

    } catch (error) {
      console.error('Unexpected error saving Gmail connection:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Get Gmail connection for a user
   */
  async getGmailConnection(userId: string): Promise<GmailConnectionData | null> {
    try {
      const { data, error } = await this.admin
        .rpc('get_user_gmail_connection', { p_user_id: userId });

      if (error) {
        console.error('Error getting Gmail connection:', error);
        return null;
      }

      return data?.[0] || null;

    } catch (error) {
      console.error('Unexpected error getting Gmail connection:', error);
      return null;
    }
  }

  /**
   * Get Gmail tokens for API calls (with refresh if needed) from Vault
   */
  async getValidGmailTokens(userId: string): Promise<{ accessToken: string; refreshToken: string } | null> {
    try {
      const { data: connectionData, error: connectionError } = await this.admin
        .from('gmail_connections')
        .select('email, token_expiry, tokens_stored')
        .eq('user_id', userId)
        .eq('sync_enabled', true)
        .single();

      if (connectionError || !connectionData) {
        console.log(`No Gmail connection found for user ${userId}`);
        return null;
      }

      if (!connectionData.tokens_stored) {
        console.log(`Tokens not stored in Vault for user ${userId}`);
        return null;
      }

      // Retrieve tokens from Vault
      const { data: vaultData, error: vaultError } = await this.admin
        .rpc('get_gmail_tokens', {
          p_user_id: userId,
          p_email: connectionData.email
        });

      if (vaultError || !vaultData) {
        console.error('Error retrieving tokens from Vault:', vaultError);
        return null;
      }

      const { access_token, refresh_token } = vaultData;

      if (!access_token || !refresh_token) {
        console.log(`No tokens found in Vault for user ${userId}`);
        return null;
      }

      const now = new Date();
      const expiry = new Date(connectionData.token_expiry);

      // If token expires within 5 minutes, refresh it
      if (expiry.getTime() - now.getTime() < 5 * 60 * 1000) {
        console.log('Access token expires soon, refreshing...');
        
        try {
          const refreshedTokens = await this.refreshAccessToken(refresh_token);
          
          // Update the access token in Vault
          await this.admin.rpc('update_gmail_access_token', {
            p_user_id: userId,
            p_email: connectionData.email,
            p_new_access_token: refreshedTokens.access_token
          });

          // Update the expiry in the database
          await this.admin
            .from('gmail_connections')
            .update({
              token_expiry: new Date(refreshedTokens.expiry_date).toISOString(),
              updated_at: new Date().toISOString()
            })
            .eq('user_id', userId);

          return {
            accessToken: refreshedTokens.access_token,
            refreshToken: refresh_token
          };

        } catch (refreshError) {
          console.error('Failed to refresh token:', refreshError);
          return null;
        }
      }

      return {
        accessToken: access_token,
        refreshToken: refresh_token
      };

    } catch (error) {
      console.error('Error getting valid Gmail tokens:', error);
      return null;
    }
  }
  

  /**
   * Get emails from the last month for a user
   */
  async getEmailsFromLastMonth(accessToken: string, refreshToken?: string): Promise<GmailEmail[]> {
    try {
      // Set up credentials
      oauth2Client.setCredentials({ 
        access_token: accessToken,
        refresh_token: refreshToken 
      });

      const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

      // Calculate date 60 days ago (2 months)
      const sixtyDaysAgo = new Date();
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
      const query = `after:${Math.floor(sixtyDaysAgo.getTime() / 1000)}`;

      // Get message IDs
      const listResponse = await gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults: 100 
      });

      const messages = listResponse.data.messages || [];
      const emails: GmailEmail[] = [];

      // Fetch each email's details in batches
      const batchSize = 10;
      for (let i = 0; i < messages.length; i += batchSize) {
        const batch = messages.slice(i, i + batchSize);
        const emailPromises = batch.map(async (message) => {
          try {
            const emailResponse = await gmail.users.messages.get({
              userId: 'me',
              id: message.id!,
              format: 'full'
            });
            return emailResponse.data as GmailEmail;
          } catch (error) {
            console.error(`Failed to fetch email ${message.id}:`, error);
            return null;
          }
        });

        const batchEmails = await Promise.all(emailPromises);
        emails.push(...batchEmails.filter(email => email !== null) as GmailEmail[]);
      }

      console.log(`Successfully fetched ${emails.length} emails from the last two months`);
      return emails;

    } catch (error: unknown) {
      const errorObj = error as { code?: number; message?: string };
      if (errorObj.code === 401 && refreshToken) {
        // Try to refresh token and retry
        console.log('Access token expired, attempting to refresh...');
        const refreshedTokens = await this.refreshAccessToken(refreshToken);
        return this.getEmailsFromLastMonth(refreshedTokens.access_token, refreshToken);
      }
      
      console.error('Error fetching Gmail emails:', error);
      throw new Error(`Failed to fetch emails: ${errorObj.message || 'Unknown error'}`);
    }
  }

  /**
   * Clean extracted email text by removing tracking URLs and marketing junk
   */
  private cleanEmailText(rawText: string): string {
    console.log(`[Gmail] Starting to clean email. Original length: ${rawText.length}`);
    let cleanedText = rawText;

    // 1. Fix URL encoding issues (Gmail-specific patterns)
    cleanedText = cleanedText
      .replace(/-2F/g, '/')     // Forward slash
      .replace(/-2B/g, '+')     // Plus sign
      .replace(/-3D/g, '=')     // Equals sign
      .replace(/-2C/g, ',')     // Comma
      .replace(/-20/g, ' ')     // Space
      .replace(/-26/g, '&')     // Ampersand
      .replace(/=\r\n/g, '')    // Soft line breaks
      .replace(/\r\n/g, '\n')   // Convert CRLF to LF
      .replace(/\r/g, '\n');    // Convert lone CR to LF

    console.log(`[Gmail] After URL decoding: ${cleanedText.length} chars`);

    // NOTE: We intentionally stop deleting long URLs or base64-looking strings to avoid nuking legitimate content.
    // If needed, handle display-time truncation on the frontend instead.

    // 4. Remove email tracking patterns but keep important content (kept conservative)
    const trackingPatterns = [
      /\( https?:\/\/[^)]{50,}\)/g,               // Very long links in parentheses
      /Get (iPhone|Android) app\s*\([^)]+\)/g,   // App download links
      /FAQ & Support\s*\([^)]+\)/g,              // Support links
      /unsubscribe[^.\n]*\)/gi,                  // Unsubscribe links
      /View this email in your browser[^.\n]*/gi, // Web view links
      /This email was sent to[^.\n]*/gi,         // Email footers
    ];

    trackingPatterns.forEach(pattern => {
      cleanedText = cleanedText.replace(pattern, '');
    });

    console.log(`[Gmail] After pattern removal: ${cleanedText.length} chars`);

    // 5. Clean up common email footer junk - be more specific
    cleanedText = cleanedText.replace(
      /©\s*\d{4}\s+[^.\n]*\d{5}[\s\S]*$/m, 
      ''
    );

    console.log(`[Gmail] After footer removal: ${cleanedText.length} chars`);

    // 6. Remove excessive whitespace and empty lines
    cleanedText = cleanedText
      .replace(/\n\s*\n\s*\n/g, '\n\n')  // Max 2 consecutive newlines
      .replace(/[ \t]+/g, ' ')           // Multiple spaces to single space
      .replace(/^\s+|\s+$/gm, '')        // Trim each line
      .trim();                           // Trim whole text

    console.log(`[Gmail] After whitespace cleanup: ${cleanedText.length} chars`);

    // 7. More lenient fallback - only if cleaning removed 90%+ of content or left very little
    if (cleanedText.length < rawText.length * 0.1 || cleanedText.length < 50) {
      console.log(`[Gmail] Cleaning removed too much content (${cleanedText.length}/${rawText.length}), using original`);
      return rawText.replace(/\r\n/g, '\n').trim();
    }

    console.log(`[Gmail] Cleaning successful: ${rawText.length} → ${cleanedText.length} chars (${Math.round((1 - cleanedText.length/rawText.length) * 100)}% reduction)`);
    return cleanedText;
  }

  /**
   * Extract text content from Gmail email
   */
  extractEmailText(email: GmailEmail): ExtractedEmailContent {
    const headers = email.payload.headers;
    const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
    const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender';
    const date = headers.find(h => h.name === 'Date')?.value || new Date(parseInt(email.internalDate)).toISOString();

    // Helper to decode base64 body (Gmail uses base64url)
    const decodeBody = (data?: string): string => {
      if (!data) return '';
      try {
        const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
        return Buffer.from(b64, 'base64').toString('utf-8');
      } catch {
        return '';
      }
    };

    // Recursively collect text/plain parts
    const collectTextPlain = (node: gmail_v1.Schema$MessagePart, acc: string[] = []): string[] => {
      if (!node) return acc;
      if (node.mimeType === 'text/plain' && node.body && node.body.data) {
        const decoded = decodeBody(node.body.data).trim();
        if (decoded) acc.push(decoded);
      }
      if (Array.isArray(node.parts)) {
        for (const p of node.parts) collectTextPlain(p as gmail_v1.Schema$MessagePart, acc);
      }
      return acc;
    };

    // Gather candidates from payload
    const candidates: string[] = [];

    // Case 1: direct body
    if (email.payload?.body?.data) {
      const direct = decodeBody(email.payload.body.data).trim();
      if (direct) candidates.push(direct);
    }

    // Case 2: walk parts recursively
    if (email.payload?.parts) collectTextPlain(email.payload, candidates);

    const unique = Array.from(new Set(candidates.map(t => t.replace(/\r\n/g, '\n').replace(/\s+$/gm, '').trim())));

    // Choose the shortest meaningful de-quoted candidate (avoid quoted chains)
    type Scored = { raw: string; cleaned: string; deQuoted: string; length: number; penalty: number };
    const scored: Scored[] = unique.map(raw => {
      const cleaned = this.cleanEmailText(raw);
      const deQuoted = removeQuotedContent(cleaned);
      const len = deQuoted.trim().length;
      // Penalize presence of quote markers in the raw text
      const quoteMarkers = [/\nOn .*wrote:/i, /-----Original Message-----/i, /^>/m];
      let penalty = 0;
      for (const m of quoteMarkers) {
        if (m.test(raw)) penalty += 1000; // heavy penalty for any quote marker
      }
      // Also penalize if deQuoted still contains markers
      for (const m of quoteMarkers) {
        if (m.test(deQuoted)) penalty += 1000;
      }
      return { raw, cleaned, deQuoted, length: len, penalty };
    }).filter(s => s.length >= 3);

    let bestText = '';
    if (scored.length > 0) {
      // Sort by (length + penalty) ascending to prefer shortest, least quoted
      scored.sort((a, b) => (a.length + a.penalty) - (b.length + b.penalty));
      bestText = scored[0].deQuoted.trim();
    }

    if (!bestText) {
      bestText = (email.snippet || '').trim();
    }

    // Simple redundancy collapse: remove consecutive duplicate sentences/lines
    const collapseRedundancy = (text: string): string => {
      const separators = /\n+|(?<=[.!?])\s+/g;
      const parts = text.split(separators).filter(Boolean);
      const result: string[] = [];
      let prev = '';
      for (const p of parts) {
        const cur = p.trim();
        if (!cur) continue;
        if (prev && cur.toLowerCase() === prev.toLowerCase()) continue;
        result.push(cur);
        prev = cur;
      }
      return result.join('\n').trim();
    };

    const finalText = collapseRedundancy(bestText);

    return {
      subject,
      from,
      text: finalText,
      date
    };
  }

  /**
   * Check if user has Gmail connected
   */
  async hasGmailConnected(userId: string): Promise<boolean> {
    try {
      const { data, error } = await this.admin
        .rpc('user_has_gmail_connected', { p_user_id: userId });

      if (error) {
        console.error('Error checking Gmail connection:', error);
        return false;
      }

      return data || false;

    } catch (error) {
      console.error('Unexpected error checking Gmail connection:', error);
      return false;
    }
  }

  /**
   * Sync emails from Gmail for a user
   */
  async syncUserEmails(userId: string): Promise<EmailSyncResult> {
    try {
      const tokens = await this.getValidGmailTokens(userId);
      if (!tokens) {
        return { success: false, emails_synced: 0, error: 'No valid Gmail connection found' };
      }

      // Fetch emails from Gmail
      const emails = await this.getEmailsFromLastMonth(tokens.accessToken, tokens.refreshToken);
      
      console.log(`Fetched ${emails.length} emails for user ${userId}`);

      // Update sync status
      await this.admin
        .from('gmail_connections')
        .update({
          last_sync: new Date().toISOString(),
          total_emails_synced: emails.length,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId);

      return {
        success: true,
        emails_synced: emails.length
      };

    } catch (error) {
      console.error('Error syncing user emails:', error);
      return {
        success: false,
        emails_synced: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get user's synced emails (formatted for display)
   */
  async getUserEmails(userId: string): Promise<Array<{
    id: string;
    subject: string;
    from: string;
    text: string;
    date: string;
    snippet: string;
  }> | null> {
    try {
      const tokens = await this.getValidGmailTokens(userId);
      if (!tokens) {
        return null;
      }

      // Fetch fresh emails from Gmail
      const emails = await this.getEmailsFromLastMonth(tokens.accessToken, tokens.refreshToken);
      
      // Extract and format email content
      return emails.map(email => {
        const extracted = this.extractEmailText(email);
        return {
          id: email.id,
          subject: extracted.subject,
          from: extracted.from,
          text: extracted.text,
          date: extracted.date,
          snippet: email.snippet
        };
      });

    } catch (error) {
      console.error('Error getting user emails:', error);
      return null;
    }
  }

  /**
   * Delete Gmail connection for a user
   */
  async deleteGmailConnection(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Get connection details first to clean up Vault
      const { data: connectionData, error: getError } = await this.admin
        .from('gmail_connections')
        .select('email, tokens_stored')
        .eq('user_id', userId)
        .single();

      if (getError) {
        console.error('Error getting Gmail connection details:', getError);
        return { success: false, error: getError.message };
      }

      // Delete tokens from Vault if they exist
      if (connectionData?.tokens_stored && connectionData.email) {
        const { error: vaultError } = await this.admin
          .rpc('delete_gmail_tokens', {
            p_user_id: userId,
            p_email: connectionData.email
          });

        if (vaultError) {
          console.error('Error deleting tokens from Vault:', vaultError);
          // Don't fail the entire operation if Vault cleanup fails
        } else {
          console.log(`Gmail tokens deleted from Vault for user ${userId}`);
        }
      }

      // Delete the connection record
      const { error } = await this.admin
        .from('gmail_connections')
        .delete()
        .eq('user_id', userId);

      if (error) {
        console.error('Error deleting Gmail connection:', error);
        return { success: false, error: error.message };
      }

      console.log(`Gmail connection deleted for user ${userId}`);
      return { success: true };

    } catch (error) {
      console.error('Unexpected error deleting Gmail connection:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Get email threads from the last 60 days (groups related emails)
   */
  async getThreadsFromLastMonth(accessToken: string, refreshToken?: string): Promise<Array<{
    threadId: string;
    emails: GmailEmail[];
    subject: string;
    participants: string[];
    lastEmailDate: string;
  }>> {
    try {
      oauth2Client.setCredentials({ 
        access_token: accessToken,
        refresh_token: refreshToken 
      });

      const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 90);
      
      // Use Gmail search operators to find multi-email conversations:
      // - (in:sent OR in:inbox): ensures we get actual conversations
      // - -in:spam -in:trash: exclude spam and trash  
      // - -category filters: exclude automated emails
      // - -from:noreply -from:no-reply: exclude automated emails
      // - has:attachment OR -has:attachment: include both (conversations often have mixed)
      const query = `after:${Math.floor(startDate.getTime() / 1000)} (in:sent OR in:inbox) -in:spam -in:trash -category:promotions -category:social -category:updates -from:noreply -from:no-reply -from:donotreply`;

      console.log(`[Gmail] Searching for conversation threads from last 60 days (since: ${startDate.toISOString()})`);
      console.log(`[Gmail] Query: ${query}`);

      // Get ALL thread IDs using pagination
      let allThreads: Array<{ id: string }> = [];
      let pageToken: string | undefined = undefined;
      
      do {
        try {
          const listResponse: gmail_v1.Schema$ListThreadsResponse = (await gmail.users.threads.list({
            userId: 'me',
            q: query,
            maxResults: 1000, 
            pageToken: pageToken
          })).data;

          const threadsPage = (listResponse.threads || []) as Array<{ id: string }>;
          allThreads = allThreads.concat(threadsPage);
          pageToken = listResponse.nextPageToken || undefined;
          
          console.log(`[Gmail] Fetched ${threadsPage.length} threads (total so far: ${allThreads.length})`);
        } catch (error) {
          console.error('Error fetching threads page:', error);
          break;
        }
      } while (pageToken);

      console.log(`[Gmail] Found ${allThreads.length} total threads in last 60 days`);

      const threadData = [];

      // Fetch threads in parallel batches for 10x speed improvement
      const BATCH_SIZE = 15; 
      
      for (let i = 0; i < allThreads.length; i += BATCH_SIZE) {
        const batch = allThreads.slice(i, i + BATCH_SIZE);
        
        console.log(`[Gmail] Processing batch ${Math.floor(i/BATCH_SIZE) + 1}/${Math.ceil(allThreads.length/BATCH_SIZE)} (${batch.length} threads)`);
        
        const batchPromises = batch.map(async (thread) => {
          try {
            const threadResponse = await gmail.users.threads.get({
              userId: 'me',
              id: thread.id!,
              format: 'full'
            });
            
            const emails = threadResponse.data.messages || [];
            const firstEmail = emails[0];
            const lastEmail = emails[emails.length - 1];
            
            // This check should now catch fewer single-email threads due to better search query
            if (emails.length > 1 && firstEmail?.payload?.headers && lastEmail) {
              const headers = firstEmail.payload.headers;
              const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
              
              // Extract all participants
              const participants = new Set<string>();
              emails.forEach(email => {
                if (email.payload?.headers) {
                  const emailHeaders = email.payload.headers;
                  const from = emailHeaders.find(h => h.name === 'From')?.value;
                  const to = emailHeaders.find(h => h.name === 'To')?.value;
                  if (from) participants.add(from);
                  if (to) participants.add(to);
                }
              });

              return {
                threadId: thread.id!,
                emails: emails as GmailEmail[],
                subject,
                participants: Array.from(participants),
                lastEmailDate: lastEmail.internalDate ? new Date(parseInt(lastEmail.internalDate)).toISOString() : new Date().toISOString()
              };
            }
            return null;
          } catch (error) {
            console.error(`Failed to fetch thread ${thread.id}:`, error);
            return null;
          }
        });

        const batchResults = await Promise.all(batchPromises);
        const validResults = batchResults.filter(result => result !== null);
        threadData.push(...validResults);
        
        console.log(`[Gmail] Batch completed: ${validResults.length} conversation threads found in this batch`);
      }

      console.log(`Successfully fetched ${threadData.length} conversation threads (filtered out single-email threads)`);
      return threadData;

    } catch (error: unknown) {
      console.error('Error fetching Gmail threads:', error);
      throw new Error(`Failed to fetch threads: ${(error as Error).message || 'Unknown error'}`);
    }
  }

  /**
   * Setup Gmail watch with enhanced thread tracking
   * Now watches both SENT emails and inbox changes for tracked threads
   */
  async setupGmailWatch(userId: string, email: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log(`[Gmail Watch] Setting up enhanced watch for user ${userId}, email: ${email}`)

      // Get valid tokens
      const tokens = await this.getValidGmailTokens(userId)
      if (!tokens) {
        return { success: false, error: 'No valid Gmail tokens found' }
      }

      oauth2Client.setCredentials({
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken
      })

      const gmail = google.gmail({ version: 'v1', auth: oauth2Client })
      const topicName = process.env.GOOGLE_PUBSUB_TOPIC_NAME

      if (!topicName) {
        return { success: false, error: 'GOOGLE_PUBSUB_TOPIC_NAME environment variable not set' }
      }

      // Get current history ID
      const profile = await gmail.users.getProfile({ userId: 'me' })
      const currentHistoryId = profile.data.historyId

      if (!currentHistoryId) {
        return { success: false, error: 'Could not get current history ID' }
      }

      // Enhanced watch request - monitor both SENT and INBOX for comprehensive tracking
      const watchResponse = await gmail.users.watch({
        userId: 'me',
        requestBody: {
          topicName: topicName,
          labelIds: ['SENT', 'INBOX'] // Watch both sent emails and inbox changes
        }
      })

      if (!watchResponse.data.historyId || !watchResponse.data.expiration) {
        return { success: false, error: 'Invalid watch response from Gmail API' }
      }

      // Store watch request in database
      const { error } = await this.admin.rpc('upsert_gmail_watch_request', {
        p_user_id: userId,
        p_email: email,
        p_history_id: parseInt(currentHistoryId),
        p_expiration: new Date(parseInt(watchResponse.data.expiration)),
        p_topic_name: topicName
      })

      if (error) {
        console.error('[Gmail Watch] Failed to store watch request:', error)
        return { success: false, error: 'Failed to store watch request' }
      }

      console.log(`[Gmail Watch] Successfully set up enhanced watch for ${email}, expires: ${new Date(parseInt(watchResponse.data.expiration))}`)
      return { success: true }

    } catch (error) {
      console.error('[Gmail Watch] Setup failed:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  /**
   * Stop Gmail watch for a user
   */
  async stopGmailWatch(userId: string, email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const tokens = await this.getValidGmailTokens(userId);
      if (!tokens) {
        return { success: false, error: 'No valid Gmail tokens found' };
      }

      oauth2Client.setCredentials({ 
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken 
      });

      const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

      console.log(`[Gmail Watch] Stopping watch for user ${userId}, email: ${email}`);

      // Stop the watch
      await gmail.users.stop({
        userId: 'me'
      });

      // Deactivate in database
      const { error } = await this.admin.rpc('deactivate_gmail_watch', {
        p_user_id: userId,
        p_email: email
      });

      if (error) {
        console.error('Error deactivating watch request:', error);
        return { success: false, error: error.message };
      }

      console.log(`[Gmail Watch] Successfully stopped watch for user ${userId}`);
      return { success: true };

    } catch (error) {
      console.error('Error stopping Gmail watch:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Renew expiring Gmail watches
   */
  async renewExpiringWatches(): Promise<{ renewed: number; errors: string[] }> {
    try {
      console.log('[Gmail Watch] Checking for expiring watches...');

      const { data: expiringWatches, error } = await this.admin.rpc('get_expiring_gmail_watches');

      if (error) {
        console.error('Error getting expiring watches:', error);
        return { renewed: 0, errors: [error.message] };
      }

      if (!expiringWatches || expiringWatches.length === 0) {
        console.log('[Gmail Watch] No expiring watches found');
        return { renewed: 0, errors: [] };
      }

      console.log(`[Gmail Watch] Found ${expiringWatches.length} expiring watches`);

      const errors: string[] = [];
      let renewed = 0;

      for (const watch of expiringWatches) {
        try {
          const result = await this.setupGmailWatch(watch.user_id, watch.email);
          if (result.success) {
            renewed++;
          } else {
            errors.push(`Failed to renew watch for ${watch.email}: ${result.error}`);
          }
        } catch (error) {
          errors.push(`Error renewing watch for ${watch.email}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      console.log(`[Gmail Watch] Renewed ${renewed} watches, ${errors.length} errors`);
      return { renewed, errors };

    } catch (error) {
      console.error('Error in renewExpiringWatches:', error);
      return { 
        renewed: 0, 
        errors: [error instanceof Error ? error.message : 'Unknown error'] 
      };
    }
  }

  /**
   * Auto-setup watch when Gmail is connected
   */
  async autoSetupWatchForConnection(userId: string, email: string): Promise<void> {
    try {
      console.log(`[Gmail Watch] Auto-setting up watch for new connection: ${email}`);
      
      const result = await this.setupGmailWatch(userId, email);
      
      if (!result.success) {
        console.error(`[Gmail Watch] Failed to auto-setup watch for ${email}:`, result.error);
      } else {
        console.log(`[Gmail Watch] Successfully auto-setup watch for ${email}`);
      }
    } catch (error) {
      console.error(`[Gmail Watch] Error in auto-setup for ${email}:`, error);
    }
  }

  private parseEmailAddress(address: string): { name: string | null; email: string } {
    if (!address) return { name: null, email: '' };
    const emailMatch = address.match(/<([^>]+)>/);
    if (emailMatch) {
      const namePart = address.replace(emailMatch[0], '').trim();
      return { name: namePart || null, email: emailMatch[1] };
    }
    return { name: null, email: address.trim() };
  }

  private parseMultiEmails(addresses: string | string[] | undefined): Array<{ name: string | null; email: string }> {
    if (!addresses) return [];
    const list = Array.isArray(addresses) ? addresses : addresses.split(',');
    return list
      .map(a => a.trim())
      .filter(Boolean)
      .map(a => this.parseEmailAddress(a));
  }

  private async ensureThreadRecord(
    userId: string,
    threadData: {
      threadId: string;
      subject: string;
      participants: string[];
      lastEmailDate: string;
      emails: Array<{
        id: string;
        from: string;
        to: string;
        date: string;
        subject: string;
        text: string;
        snippet: string;
        isSent: boolean;
      }>
    }
  ): Promise<{ threadRowId: string }> {
    // Normalize participants
    const participants = threadData.participants.map(p => this.parseEmailAddress(p));

    // Upsert gmail_threads
    const { data: threadRow, error: threadErr } = await this.admin
      .from('gmail_threads')
      .upsert(
        {
          user_id: userId,
          thread_id: threadData.threadId,
          subject: threadData.subject,
          last_email_date: new Date(threadData.lastEmailDate).toISOString(),
          message_count: threadData.emails.length,
          participants_json: participants,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id,thread_id' }
      )
      .select('id')
      .single();

    if (threadErr) {
      console.error('[Gmail] Failed to upsert gmail_threads:', threadErr);
      throw threadErr;
    }

    return { threadRowId: threadRow.id };
  }

  private async upsertMessages(
    userId: string,
    threadRowId: string,
    emails: Array<{
      id: string;
      from: string;
      to: string;
      date: string;
      subject: string;
      text: string;
      snippet: string;
      isSent: boolean;
    }>
  ): Promise<void> {
    let position = 1;
    for (const msg of emails) {
      const fromParsed = this.parseEmailAddress(msg.from);
      const toParsed = this.parseMultiEmails(msg.to);

      const { error } = await this.admin
        .from('gmail_messages')
        .upsert(
          {
            user_id: userId,
            thread_ref: threadRowId,
            gmail_message_id: msg.id,
            is_sent: msg.isSent,
            from_name: fromParsed.name,
            from_email: fromParsed.email,
            to_emails: toParsed,
            cc_emails: [],
            bcc_emails: [],
            date: new Date(msg.date).toISOString(),
            subject: msg.subject,
            text_clean: msg.text,
            text_raw: msg.text, // store same for now; clean pipeline already applied
            snippet: msg.snippet,
            position,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'user_id,gmail_message_id' }
        );

      if (error) {
        console.error('[Gmail] Failed to upsert gmail_messages:', error);
      }

      position += 1;
    }
  }

  private async saveThreadToDB(userId: string, threadData: ProcessedThread): Promise<void> {
    try {
      const { threadRowId } = await this.ensureThreadRecord(userId, threadData);
      await this.upsertMessages(userId, threadRowId, threadData.emails);
    } catch (e) {
      console.error('[Gmail] saveThreadToDB error:', e);
    }
  }

  /**
   * Enhanced Gmail history processing - handles both sent emails and tracked thread responses
   */
  async processGmailHistory(
    userId: string,
    startHistoryId: string,
    endHistoryId: string
  ): Promise<{ success: boolean; sentEmails: ProcessedThread[]; trackedResponses: ProcessedThread[]; error?: string }> {
    try {
      console.log(`[Gmail History] Processing history for user ${userId} from ${startHistoryId} to ${endHistoryId}`)

      const tokens = await this.getValidGmailTokens(userId)
      if (!tokens) {
        return { success: false, sentEmails: [], trackedResponses: [], error: 'No valid tokens' }
      }

      oauth2Client.setCredentials({
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken
      })

      const gmail = google.gmail({ version: 'v1', auth: oauth2Client })

      // Get history changes
      const historyResponse = await gmail.users.history.list({
        userId: 'me',
        startHistoryId: startHistoryId,
        historyTypes: ['messageAdded'],
        maxResults: 100
      })

      if (!historyResponse.data.history) {
        console.log(`[Gmail History] No history changes found`)
        return { success: true, sentEmails: [], trackedResponses: [] }
      }

      const sentEmails: ProcessedThread[] = []
      const trackedResponses: ProcessedThread[] = []

      // Get list of tracked threads for this user
      const { data: trackedThreadsData } = await this.admin.rpc('get_tracked_threads', {
        p_user_id: userId,
        p_active_only: true
      })

      const trackedThreadIds = new Set((trackedThreadsData || []).map((t: any) => t.thread_id))
      console.log(`[Gmail History] User has ${trackedThreadIds.size} tracked threads`)

      // Process each history record
      for (const historyRecord of historyResponse.data.history) {
        if (!historyRecord.messagesAdded) continue

        for (const messageAdded of historyRecord.messagesAdded) {
          const message = messageAdded.message
          if (!message?.id || !message?.threadId) continue

          // Determine labels and status
          const labelIds = message.labelIds || []
          const isSentEmail = labelIds.includes('SENT')
          const isInboxEmail = labelIds.includes('INBOX')
          const isDraft = labelIds.includes('DRAFT') || labelIds.includes('SCHEDULED') || labelIds.includes('CHAT')
          // Check if message is in a tracked thread (response from others)
          const isTrackedThread = trackedThreadIds.has(message.threadId)

          // We only process: sent emails, or inbox messages in tracked threads. Skip drafts/scheduled/chat.
          if (isSentEmail && !isDraft) {
            console.log(`[Gmail History] Found sent email: ${message.id} in thread ${message.threadId}`)
            
            // Get full message details via RAW + mailparser
            let normalized: ReturnType<typeof normalizeParsedMail> | null = null
            try {
              const parsed = await fetchAndParseRawMessage(gmail, message.id)
              if (parsed) {
                // Attach id and threadId for downstream
                ;(parsed as any).id = message.id
                ;(parsed as any).threadId = message.threadId
                normalized = normalizeParsedMail(parsed)
              }
            } catch (e: unknown) {
              console.warn(`[Gmail History] Failed to parse message ${message.id} via mailparser:`, e)
            }

            // Get or create full thread context
            const threadData = await this.getFullThreadForMessage(
              gmail,
              message.id,
              message.threadId
            )

            if (threadData) {
              console.log(`📧 SENT EMAIL WITH THREAD CONTEXT:`)
              console.log(`Thread ID: ${threadData.threadId}`)
              console.log(`Subject: ${threadData.subject}`)
              console.log(`Participants: ${threadData.participants.join(', ')}`)
              console.log(`Sent message preview: ${threadData.sentMessage.text.substring(0, 100)}...`)
              console.log(`Total messages in thread: ${threadData.emails.length}`)

              // Persist normalized thread + messages
              await this.saveThreadToDB(userId, threadData);

              // If we have rich parsed content, persist to message row
              if (normalized) {
                try {
                  await this.admin
                    .from('gmail_messages')
                    .update({
                      html_raw: normalized.html || null,
                      segments_json: normalized.segments || []
                    })
                    .eq('user_id', userId)
                    .eq('gmail_message_id', message.id)
                } catch (e) {
                  console.warn('[Gmail] Failed to persist parsed segments/html:', e)
                }
              }

              // Add thread to tracking
              await this.admin.rpc('add_tracked_thread', {
                p_user_id: userId,
                p_thread_id: message.threadId,
                p_subject: threadData.subject,
                p_participants: threadData.participants,
                p_sent_date: new Date(threadData.sentMessage.date).toISOString()
              })

              // Record the sent activity
              await this.admin.rpc('record_thread_activity', {
                p_user_id: userId,
                p_thread_id: message.threadId,
                p_message_id: message.id,
                p_from_email: threadData.sentMessage.from,
                p_to_emails: [threadData.sentMessage.to],
                p_subject: threadData.sentMessage.subject,
                p_snippet: normalized ? pickDisplayText(normalized).substring(0, 200) : (''),
                p_activity_type: 'sent',
                p_activity_date: new Date(threadData.sentMessage.date).toISOString()
              })

              sentEmails.push(threadData)

              // Trigger thread analysis
              this.triggerThreadAnalysis(userId, threadData).catch((error: unknown) => {
                console.error(`[Gmail History] Thread analysis failed for sent email ${message.id}:`, error)
              })
            }
          } else if (isTrackedThread && isInboxEmail && !isDraft) {
            console.log(`[Gmail History] Found response in tracked thread: ${message.id} in thread ${message.threadId}`)
            
            // Get full message details via RAW + mailparser
            let normalized: any | null = null
            try {
              const parsed = await fetchAndParseRawMessage(gmail, message.id)
              if (parsed) {
                ;(parsed as any).id = message.id
                ;(parsed as any).threadId = message.threadId
                normalized = normalizeParsedMail(parsed as any)
              }
            } catch (e: unknown) {
              console.warn(`[Gmail History] Failed to parse message ${message.id} via mailparser:`, e)
            }

            let toEmail = ''
            if (normalized) {
              try {
                const toHeader = parsedHeaderValue(normalized, 'to')
                toEmail = toHeader || ''
              } catch {}
            }
            
            // Get updated thread context
            const threadData = await this.getFullThreadForMessage(
              gmail,
              message.id,
              message.threadId
            )

            if (threadData) {
              console.log(`📬 RESPONSE IN TRACKED THREAD:`)
              console.log(`Thread ID: ${threadData.threadId}`)
              console.log(`Subject: ${threadData.subject}`)
              if (normalized) {
                console.log(`New message from: ${normalized.from}`)
                console.log(`Message preview: ${pickDisplayText(normalized).substring(0, 100)}...`)
              }
              console.log(`Updated thread has ${threadData.emails.length} total messages`)

              // Persist normalized thread + messages
              await this.saveThreadToDB(userId, threadData);

              // Persist parsed segments/html for this message
              if (normalized) {
                try {
                  await this.admin
                    .from('gmail_messages')
                    .update({
                      html_raw: normalized.html || null,
                      segments_json: normalized.segments || []
                    })
                    .eq('user_id', userId)
                    .eq('gmail_message_id', message.id)
                } catch (e) {
                  console.warn('[Gmail] Failed to persist parsed segments/html:', e)
                }
              }

              // Record the received activity
              if (normalized) {
                await this.admin.rpc('record_thread_activity', {
                  p_user_id: userId,
                  p_thread_id: message.threadId,
                  p_message_id: message.id,
                  p_from_email: normalized.from,
                  p_to_emails: toEmail ? [toEmail] : [],
                  p_subject: normalized.subject,
                  p_snippet: pickDisplayText(normalized).substring(0, 200),
                  p_activity_type: 'received',
                  p_activity_date: new Date(normalized.date).toISOString()
                })
              }

              trackedResponses.push({
                ...threadData,
                newMessage: normalized ? {
                  id: message.id,
                  from: normalized.from,
                  to: toEmail,
                  date: normalized.date,
                  subject: normalized.subject,
                  text: pickDisplayText(normalized),
                  snippet: normalized.snippet || ''
                } : undefined
              })

              // Trigger thread analysis
              this.triggerThreadAnalysis(userId, threadData).catch((error: unknown) => {
                console.error(`[Gmail History] Thread analysis failed for tracked response ${message.id}:`, error)
              })
            }
          } else {
            // Skip drafts/scheduled/chat or non-inbox messages for received path
            console.log(`[Gmail History] Skipping non-finalized message ${message.id}. Labels: ${labelIds.join(',')}`)
          }
        }
      }

      console.log(`[Gmail History] Processed ${sentEmails.length} sent emails, ${trackedResponses.length} tracked responses`)
      return { success: true, sentEmails, trackedResponses }

    } catch (error) {
      console.error('[Gmail History] Processing failed:', error)
      return { 
        success: false, 
        sentEmails: [], 
        trackedResponses: [],
        error: error instanceof Error ? error.message : 'Unknown error' 
      }
    }
  }

  /**
   * Get full thread data for a specific message (including the sent email and all context)
   */
  private async getFullThreadForMessage(
    gmail: any,
    messageId: string,
    threadId: string
  ): Promise<{
    threadId: string;
    subject: string;
    participants: string[];
    sentMessage: {
      id: string;
      from: string;
      to: string;
      cc?: string;
      bcc?: string;
      date: string;
      subject: string;
      text: string;
      snippet: string;
    };
    emails: Array<{
      id: string;
      from: string;
      to: string;
      date: string;
      subject: string;
      text: string;
      snippet: string;
      isSent: boolean;
    }>;
    lastEmailDate: string;
  } | null> {
    try {
      // Get the full thread
      const threadResponse = await gmail.users.threads.get({
        userId: 'me',
        id: threadId,
        format: 'full'
      });

      const threadMessages = threadResponse.data.messages || [];
      // Filter out drafts/scheduled/chat messages so they never get stored or shown
      const filteredMessages = threadMessages.filter((msg: any) => {
        const labels: string[] = msg.labelIds || []
        return !labels.includes('DRAFT') && !labels.includes('SCHEDULED') && !labels.includes('CHAT')
      })
      
      if (filteredMessages.length === 0) {
        console.log(`[Gmail Thread] No messages found in thread ${threadId}`);
        return null;
      }

      // Find the specific sent message
      const sentMessageData = filteredMessages.find((msg: any) => msg.id === messageId);
      if (!sentMessageData) {
        console.log(`[Gmail Thread] Sent message ${messageId} not found in thread`);
        return null;
      }

      // Extract data from all messages in the thread
      const emails = filteredMessages.map((message: any) => {
        const extracted = this.extractEmailText(message);
        const headers = message.payload.headers;
        const to = headers.find((h: any) => h.name === 'To')?.value || '';
        const isSent = message.labelIds?.includes('SENT') || false;

        return {
          id: message.id,
          from: extracted.from,
          to: to,
          date: extracted.date,
          subject: extracted.subject,
          text: extracted.text,
          snippet: message.snippet || '',
          isSent
        };
      });

      // Extract detailed data from the sent message
      const sentExtracted = this.extractEmailText(sentMessageData);
      const sentHeaders = sentMessageData.payload.headers;
      const sentMessage = {
        id: sentMessageData.id,
        from: sentExtracted.from,
        to: sentHeaders.find((h: any) => h.name === 'To')?.value || '',
        cc: sentHeaders.find((h: any) => h.name === 'Cc')?.value,
        bcc: sentHeaders.find((h: any) => h.name === 'Bcc')?.value,
        date: sentExtracted.date,
        subject: sentExtracted.subject,
        text: sentExtracted.text,
        snippet: sentMessageData.snippet || ''
      };

      // Get all participants in the thread
      const participants = new Set<string>();
      emails.forEach((email: { from: string; to: string }) => {
        if (email.from) participants.add(email.from);
        if (email.to) {
          email.to.split(',').forEach((addr: string) => participants.add(addr.trim()));
        }
      });

      // Get thread metadata
      const firstMessage = emails[0];
      const lastMessage = emails[emails.length - 1];

      return {
        threadId,
        subject: firstMessage.subject,
        participants: Array.from(participants),
        sentMessage,
        emails,
        lastEmailDate: lastMessage.date
      };

    } catch (error) {
      console.error(`[Gmail Thread] Error getting thread ${threadId}:`, error);
      return null;
    }
  }

  /**
   * Get the last known history ID for a user (for processing incremental changes)
   */
  async getLastHistoryId(userId: string): Promise<string | null> {
    try {
      const { data: watchData, error } = await this.admin
        .from('gmail_watch_requests')
        .select('history_id')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error || !watchData) {
        console.log(`[Gmail History] No active watch found for user ${userId}`);
        return null;
      }

      return watchData.history_id.toString();
    } catch (error) {
      console.error(`[Gmail History] Error getting last history ID for user ${userId}:`, error);
      return null;
    }
  }

  /**
   * Update the last processed history ID for a user
   */
  async updateLastHistoryId(userId: string, historyId: string): Promise<void> {
    try {
      const { error } = await this.admin
        .from('gmail_watch_requests')
        .update({
          history_id: parseInt(historyId),
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .eq('is_active', true);

      if (error) {
        console.error(`[Gmail History] Error updating history ID for user ${userId}:`, error);
      } else {
        console.log(`[Gmail History] Updated last history ID to ${historyId} for user ${userId}`);
      }
    } catch (error) {
      console.error(`[Gmail History] Unexpected error updating history ID:`, error);
    }
  }

  /**
   * Trigger thread analysis for a given thread data
   */
  private async triggerThreadAnalysis(userId: string, threadData: ProcessedThread): Promise<void> {
    try {
      console.log(`[Thread Analysis] Triggering analysis for thread: ${threadData.threadId}`)

      // Convert thread data to the format expected by ThreadAnalysisService
      const analysisThreadData: ThreadData = {
        threadId: threadData.threadId,
        subject: threadData.subject,
        participants: threadData.participants,
        emails: threadData.emails.map((email: any) => ({
          id: email.id,
          from: email.from,
          to: email.to,
          date: email.date,
          subject: email.subject,
          text: email.text,
          snippet: email.snippet || '',
          isSent: email.isSent || false
        })),
        lastEmailDate: threadData.lastEmailDate
      }

      // Trigger asynchronous thread analysis
      setImmediate(async () => {
        try {
          const analysisResult = await threadAnalysisService.analyzeThread(userId, analysisThreadData)
          console.log(`[Thread Analysis] Completed analysis for thread ${threadData.threadId}:`, {
            relevant: analysisResult.relevance.isRelevant,
            sensitive: analysisResult.sensitivity.isSensitive,
            kbMatches: analysisResult.knowledgeBaseCategorization.matches.length
          })
        } catch (error) {
          console.error(`[Thread Analysis] Asynchronous analysis failed for thread ${threadData.threadId}:`, error)
        }
      })

      console.log(`[Thread Analysis] Analysis queued for thread: ${threadData.threadId}`)
    } catch (error) {
      console.error(`[Thread Analysis] Error triggering analysis for thread ${threadData.threadId}:`, error)
      throw error
    }
  }
}

// Helper to pluck a header value from a NormalizedEmail or ParsedMail-like object
function parsedHeaderValue(normalized: any, name: string): string | undefined {
  const lower = name.toLowerCase()
  if (normalized && normalized.headers && typeof normalized.headers.get === 'function') {
    const v = normalized.headers.get(lower) || normalized.headers.get(name)
    if (typeof v === 'string') return v
    if (v && typeof v.value === 'string') return v.value
  }
  if (normalized && Array.isArray(normalized.headers)) {
    const h = normalized.headers.find((h: any) => (h.name || '').toLowerCase() === lower)
    if (h) return h.value
  }
  // Fallback to fields we materialize on NormalizedEmail
  if (lower === 'from' && normalized.from) return normalized.from
  return undefined
}

export const gmailService = new GmailService(); 