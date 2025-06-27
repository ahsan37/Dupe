import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { GmailService } from '@/lib/services/gmail-service';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/gmail/threads
 * 
 * Fetch Gmail conversation threads for the authenticated user
 * Returns only email threads with multiple messages (actual conversations)
 * Single-email threads are excluded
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

    console.log(`[Gmail Threads] Fetching email threads for user ${user.id}`);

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

    // Fetch threads from Gmail
    console.log(`[Gmail Threads] Fetching threads from Gmail API...`);
    const threads = await gmailService.getThreadsFromLastMonth(tokens.accessToken, tokens.refreshToken);
    
    // Format thread data for response
    const formattedThreads = threads.map(thread => ({
      threadId: thread.threadId,
      subject: thread.subject,
      participants: thread.participants,
      lastEmailDate: thread.lastEmailDate,
      emailCount: thread.emails.length,
      emails: thread.emails.map(email => {
        const extracted = gmailService.extractEmailText(email);
        return {
          id: email.id,
          subject: extracted.subject,
          from: extracted.from,
          date: extracted.date,
          snippet: email.snippet,
          full_text: extracted.text,
          text_preview: extracted.text.substring(0, 200) + (extracted.text.length > 200 ? '...' : '')
        };
      })
    }));

    console.log(`[Gmail Threads] Successfully fetched ${formattedThreads.length} threads`);

    return NextResponse.json(
      { 
        success: true,
        threads: formattedThreads,
        total_threads: formattedThreads.length,
        total_emails: formattedThreads.reduce((sum, thread) => sum + thread.emailCount, 0),
        message: `Successfully fetched ${formattedThreads.length} conversation threads from the last month (single-email threads excluded)`
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Threads] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch Gmail threads'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 