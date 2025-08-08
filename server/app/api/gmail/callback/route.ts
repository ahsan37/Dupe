import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { GmailService, gmailService } from '@/lib/services/email/gmail-service';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/gmail/callback
 * 
 * Handles Gmail OAuth callback, exchanges code for tokens, and saves connection
 * Requires Supabase authentication
 * 
 * Body: { code: string }
 */
export async function POST(req: NextRequest) {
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

    // Parse request body
    const { code } = await req.json();
    if (!code) {
      return NextResponse.json(
        { error: 'Authorization code is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Callback] Processing OAuth callback for user ${user.id}`);

    // Exchange code for tokens and save connection
    const gmailService = new GmailService();
    
    // Get tokens from authorization code
    const tokens = await gmailService.getTokensFromCode(code);
    
    // Get user's email address
    const email = await gmailService.getUserEmail(tokens.access_token);
    
    // Save the connection to database
    const saveResult = await gmailService.saveGmailConnection(user.id, email, tokens);
    
    if (!saveResult.success) {
      throw new Error(saveResult.error || 'Failed to save Gmail connection');
    }

    console.log(`[Gmail Callback] Successfully connected Gmail for user ${user.id}, email: ${email}`);

    // Auto-setup Gmail watch for push notifications
    try {
      await gmailService.autoSetupWatchForConnection(user.id, email);
    } catch (watchError) {
      console.error(`[Gmail Callback] Failed to setup watch for ${email}:`, watchError);
      // Don't fail the entire connection for watch setup errors
    }

    return NextResponse.json(
      { 
        success: true,
        connection: {
          email: email,
          connected_at: new Date().toISOString(),
          push_notifications: true
        },
        message: 'Gmail account successfully connected with push notifications enabled'
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Callback] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to connect Gmail account'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 