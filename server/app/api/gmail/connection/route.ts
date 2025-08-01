import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { GmailService } from '@/lib/services/email/gmail-service';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/gmail/connection
 * 
 * Get current Gmail connection status for the authenticated user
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

    const gmailService = new GmailService();
    const connection = await gmailService.getGmailConnection(user.id);

    if (!connection) {
      return NextResponse.json(
        { 
          success: true,
          connected: false,
          message: 'No Gmail connection found'
        },
        { status: 200, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { 
        success: true,
        connected: true,
        connection: {
          email: connection.email,
          connected_at: connection.created_at,
          last_sync: connection.last_sync,
          total_emails_synced: connection.total_emails_synced,
          sync_enabled: connection.sync_enabled
        }
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Connection GET] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get Gmail connection status'
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * DELETE /api/gmail/connection
 * 
 * Delete Gmail connection for the authenticated user
 */
export async function DELETE(req: NextRequest) {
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

    console.log(`[Gmail Connection DELETE] Deleting Gmail connection for user ${user.id}`);

    const gmailService = new GmailService();
    const deleteResult = await gmailService.deleteGmailConnection(user.id);

    if (!deleteResult.success) {
      return NextResponse.json(
        { 
          success: false,
          error: deleteResult.error || 'Failed to delete Gmail connection'
        },
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Connection DELETE] Successfully deleted Gmail connection for user ${user.id}`);

    return NextResponse.json(
      { 
        success: true,
        message: 'Gmail connection successfully deleted'
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Connection DELETE] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete Gmail connection'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 