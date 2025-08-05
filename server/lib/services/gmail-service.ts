import { google } from "googleapis";
import type { gmail_v1 } from "googleapis";
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { oauth2Client } from '@/lib/clients/gmail';
import type { GmailOAuthTokens, GmailEmail, GmailConnectionData, EmailSyncResult, ExtractedEmailContent } from '@/lib/types/gmail';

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

    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent'
    });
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

    // 2. Remove very long tracking URLs (over 80 chars) but keep shorter URLs
    cleanedText = cleanedText.replace(
      /https?:\/\/[^\s\)\]]{80,}/g, 
      '[TRACKING_URL_REMOVED]'
    );

    console.log(`[Gmail] After URL removal: ${cleanedText.length} chars`);

    // 3. Remove base64-looking tracking parameters (60+ chars) but be more selective
    cleanedText = cleanedText.replace(
      /[A-Za-z0-9_-]{60,}/g, 
      (match) => {
        // Keep normal words and shorter identifiers
        if (match.match(/^[A-Z][a-z]+$/) || match.includes(' ') || match.length < 100) {
          return match; // Keep normal words and shorter strings
        }
        return '[TRACKING_ID_REMOVED]';
      }
    );

    console.log(`[Gmail] After base64 removal: ${cleanedText.length} chars`);

    // 4. Remove email tracking patterns but keep important content
    const trackingPatterns = [
      /\( https?:\/\/[^)]{50,}\)/g,               // Only very long links in parentheses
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
      '' // Remove copyright footers and everything after (single line mode)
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

    let text = '';

    // Extract text from email body
    if (email.payload.body?.data) {
      text = Buffer.from(email.payload.body.data, 'base64').toString('utf-8');
    } else if (email.payload.parts) {
      for (const part of email.payload.parts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          text += Buffer.from(part.body.data, 'base64').toString('utf-8');
        }
      }
    }

    if (!text.trim()) {
      text = email.snippet;
    }

    // Clean the extracted text to remove tracking junk
    const cleanedText = this.cleanEmailText(text);

    return {
      subject,
      from,
      text: cleanedText,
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
   * Set up Gmail watch request for push notifications
   */
  async setupGmailWatch(userId: string, email: string): Promise<{ success: boolean; error?: string }> {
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

      // Get the topic name from environment variable
      const topicName = process.env.GOOGLE_PUBSUB_TOPIC;
      if (!topicName) {
        return { success: false, error: 'GOOGLE_PUBSUB_TOPIC environment variable not set' };
      }

      console.log(`[Gmail Watch] Setting up watch for user ${userId}, email: ${email}`);

      // Set up watch request
      const watchResponse = await gmail.users.watch({
        userId: 'me',
        requestBody: {
          topicName: topicName,
          labelIds: ['SENT'] // Only watch for sent emails
        }
      });

      if (!watchResponse.data.historyId || !watchResponse.data.expiration) {
        return { success: false, error: 'Invalid watch response from Gmail API' };
      }

      // Store watch request in database
      const { data: watchId, error } = await this.admin.rpc('upsert_gmail_watch_request', {
        p_user_id: userId,
        p_email: email,
        p_history_id: parseInt(watchResponse.data.historyId),
        p_expiration: new Date(parseInt(watchResponse.data.expiration)).toISOString(),
        p_topic_name: topicName
      });

      if (error) {
        console.error('Error storing watch request:', error);
        return { success: false, error: error.message };
      }

      console.log(`[Gmail Watch] Successfully set up watch ${watchId} for user ${userId}`);
      return { success: true };

    } catch (error) {
      console.error('Error setting up Gmail watch:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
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
}

export const gmailService = new GmailService(); 