import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { gmailService } from '@/lib/services/email/gmail-service';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/gmail/test-processing
 * 
 * Test endpoint to manually trigger Gmail history processing with enhanced thread tracking
 * This helps test both sent email detection and tracked thread response processing
 */
export async function POST(req: NextRequest) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Test] Starting enhanced history processing test for user ${user.id}`);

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

    // Get the last processed history ID
    const lastHistoryId = await gmailService.getLastHistoryId(user.id);
    
    if (!lastHistoryId) {
      return NextResponse.json(
        { 
          success: false,
          error: 'No previous history ID found. Send an email first to establish baseline.'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get current history ID to process up to now
    const tokens = await gmailService.getValidGmailTokens(user.id);
    if (!tokens) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Invalid Gmail tokens. Please reconnect Gmail.'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get current history ID from Gmail
    const { google } = require('googleapis');
    const { oauth2Client } = require('@/lib/clients/gmail');
    
    oauth2Client.setCredentials({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken
    });

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
    const profile = await gmail.users.getProfile({ userId: 'me' });
    const currentHistoryId = profile.data.historyId;

    if (!currentHistoryId) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Could not get current Gmail history ID'
        },
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Test] Processing history from ${lastHistoryId} to ${currentHistoryId}`);

    // Process Gmail history with enhanced tracking
    const result = await gmailService.processGmailHistory(
      user.id,
      lastHistoryId,
      currentHistoryId
    );

    if (!result.success) {
      return NextResponse.json(
        { 
          success: false,
          error: result.error || 'Failed to process Gmail history'
        },
        { status: 500, headers: corsHeaders }
      );
    }

    // Update the last processed history ID
    await gmailService.updateLastHistoryId(user.id, currentHistoryId);

    console.log(`[Gmail Test] Successfully processed: ${result.sentEmails.length} sent emails, ${result.trackedResponses.length} tracked responses`);

    return NextResponse.json(
      { 
        success: true,
        message: 'Enhanced Gmail history processing completed successfully',
        results: {
          sentEmails: result.sentEmails.length,
          trackedResponses: result.trackedResponses.length,
          processedHistoryRange: {
            from: lastHistoryId,
            to: currentHistoryId
          }
        },
        data: {
          sentEmails: result.sentEmails.map(email => ({
            threadId: email.threadId,
            subject: email.subject,
            participants: email.participants,
            messageCount: email.emails.length
          })),
          trackedResponses: result.trackedResponses.map(response => ({
            threadId: response.threadId,
            subject: response.subject,
            newMessageFrom: response.newMessage.from,
            totalMessages: response.emails.length
          }))
        }
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Test] Processing failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process Gmail history'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 