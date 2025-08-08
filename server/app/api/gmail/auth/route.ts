import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { GmailService } from '@/lib/services/email/gmail-service';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/gmail/auth
 * 
 * Initiates Gmail OAuth flow by generating authorization URL
 * Requires Supabase authentication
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
        { error: 'User is not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Auth] Generating OAuth URL for user ${user.id}`);

    // Generate OAuth URL
    const gmailService = new GmailService();
    const authUrl = gmailService.getOAuthUrl();

    return NextResponse.json(
      { 
        success: true,
        auth_url: authUrl,
        message: 'Redirect user to this URL to authorize Gmail access'
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Auth] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to generate Gmail authorization URL'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 