import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/gmail/tracked-threads
 * 
 * Get tracked Gmail threads for the authenticated user
 * Shows threads where we've sent emails and are monitoring responses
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

    console.log(`[Gmail Tracked Threads] Fetching tracked threads for user ${user.id}`);

    const admin = createSupabaseAdminClient();

    // Get tracked threads with activity count
    const { data: trackedThreads, error } = await admin.rpc('get_tracked_threads', {
      p_user_id: user.id,
      p_active_only: true
    });

    if (error) {
      console.error('[Gmail Tracked Threads] Database error:', error);
      return NextResponse.json(
        { 
          success: false,
          error: 'Failed to fetch tracked threads'
        },
        { status: 500, headers: corsHeaders }
      );
    }

    // Get recent activities for each thread
    const threadsWithActivity = await Promise.all(
      (trackedThreads || []).map(async (thread: any) => {
        const { data: activities } = await admin
          .from('gmail_thread_activities')
          .select('*')
          .eq('tracked_thread_id', thread.id)
          .order('activity_date', { ascending: false })
          .limit(5);

        return {
          ...thread,
          recent_activities: activities || []
        };
      })
    );

    console.log(`[Gmail Tracked Threads] Found ${threadsWithActivity.length} tracked threads`);

    return NextResponse.json(
      { 
        success: true,
        tracked_threads: threadsWithActivity,
        total_count: threadsWithActivity.length,
        message: `Found ${threadsWithActivity.length} tracked email threads`
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Tracked Threads] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch tracked threads'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 