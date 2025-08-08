import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { gmailService } from '@/lib/services/email/gmail-service';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/gmail/watch
 * 
 * Get Gmail watch status for the authenticated user
 */
export async function GET(req: NextRequest) {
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

    // Get Gmail connection
    const connection = await gmailService.getGmailConnection(user.id);
    if (!connection) {
      return NextResponse.json(
        { 
          success: false,
          error: 'No Gmail connection found'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get watch status from database
    const admin = createSupabaseAdminClient();
    const { data: watches, error } = await admin
      .from('gmail_watch_requests')
      .select('*')
      .eq('user_id', user.id)
      .eq('email', connection.email)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Failed to get watch status'
        },
        { status: 500, headers: corsHeaders }
      );
    }

    const activeWatch = watches?.[0];
    const isActive = !!activeWatch;
    const expiresAt = activeWatch?.expiration;
    const needsRenewal = expiresAt ? new Date(expiresAt) < new Date(Date.now() + 24 * 60 * 60 * 1000) : false;

    return NextResponse.json(
      { 
        success: true,
        watch_active: isActive,
        email: connection.email,
        expires_at: expiresAt,
        needs_renewal: needsRenewal,
        push_notifications_enabled: isActive
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Watch GET] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get watch status'
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * POST /api/gmail/watch
 * 
 * Start Gmail watch for push notifications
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

    console.log(`[Gmail Watch POST] Setting up watch for user ${user.id}`);

    // Get Gmail connection
    const connection = await gmailService.getGmailConnection(user.id);
    if (!connection) {
      return NextResponse.json(
        { 
          success: false,
          error: 'No Gmail connection found. Please connect Gmail first.'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Set up the watch
    const result = await gmailService.setupGmailWatch(user.id, connection.email);

    if (!result.success) {
      return NextResponse.json(
        { 
          success: false,
          error: result.error || 'Failed to setup Gmail watch'
        },
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Watch POST] Successfully set up watch for user ${user.id}`);

    return NextResponse.json(
      { 
        success: true,
        message: 'Gmail watch successfully activated',
        email: connection.email,
        push_notifications_enabled: true
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Watch POST] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to setup Gmail watch'
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * DELETE /api/gmail/watch
 * 
 * Stop Gmail watch for the authenticated user
 */
export async function DELETE(req: NextRequest) {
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

    console.log(`[Gmail Watch DELETE] Stopping watch for user ${user.id}`);

    // Get Gmail connection
    const connection = await gmailService.getGmailConnection(user.id);
    if (!connection) {
      return NextResponse.json(
        { 
          success: false,
          error: 'No Gmail connection found'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Stop the watch
    const result = await gmailService.stopGmailWatch(user.id, connection.email);

    if (!result.success) {
      return NextResponse.json(
        { 
          success: false,
          error: result.error || 'Failed to stop Gmail watch'
        },
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Watch DELETE] Successfully stopped watch for user ${user.id}`);

    return NextResponse.json(
      { 
        success: true,
        message: 'Gmail watch successfully stopped',
        email: connection.email,
        push_notifications_enabled: false
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Watch DELETE] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to stop Gmail watch'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 