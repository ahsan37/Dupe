import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { GmailService } from '@/lib/services/email/gmail-service';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/gmail/emails
 * 
 * @deprecated Use /api/gmail/threads for conversation-grouped emails
 * 
 * Fetch emails from Gmail for the authenticated user
 * Returns emails from the last month with extracted content
 */
export async function GET(req: NextRequest) {
  try {
    // Extract and validate auth token
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Authenticate user with Supabase
    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Emails] Fetching emails for user ${user.id}`);

    const gmailService = new GmailService();
    
    // Check if user has Gmail connected
    const hasConnection = await gmailService.hasGmailConnected(user.id);
    if (!hasConnection) {
      return NextResponse.json(
        { 
          success: false,
          error: 'No Gmail connection found. Please connect Gmail first.'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get valid tokens
    const tokens = await gmailService.getValidGmailTokens(user.id);
    if (!tokens) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Gmail tokens are invalid. Please reconnect Gmail.'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Fetch emails from Gmail
    console.log(`[Gmail Emails] Fetching emails from Gmail API...`);
    const emails = await gmailService.getEmailsFromLastMonth(tokens.accessToken, tokens.refreshToken);
    
    // Extract and format email content
    const formattedEmails = emails.map(email => {
      const extracted = gmailService.extractEmailText(email);
      return {
        id: email.id,
        threadId: email.threadId,
        subject: extracted.subject,
        from: extracted.from,
        date: extracted.date,
        snippet: email.snippet,
        full_text: extracted.text,
        text_preview: extracted.text.substring(0, 200) + (extracted.text.length > 200 ? '...' : ''),
        text_length: extracted.text.length,
        has_full_content: extracted.text.length > email.snippet.length
      };
    });

    console.log(`[Gmail Emails] Successfully fetched ${formattedEmails.length} emails`);

    return NextResponse.json(
      { 
        success: true,
        deprecated: true,
        deprecation_message: "This endpoint is deprecated. Use /api/gmail/threads for conversation-grouped emails.",
        emails: formattedEmails,
        total_count: formattedEmails.length,
        message: `Successfully fetched ${formattedEmails.length} emails from the last month`
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Emails] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch Gmail emails'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 