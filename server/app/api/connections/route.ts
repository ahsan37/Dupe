// backend/app/api/connections/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { User } from '@supabase/supabase-js';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

/**
 * OPTIONS /api/connections → handle CORS preflight
 */
export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/connections
 */
export async function GET(req: NextRequest) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json({ error: 'Authorization header required' }, { status: 401, headers: corsHeaders });
    }

    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated or invalid token' }, { status: 401, headers: corsHeaders });
    }

    // 2) RPC function to get platform connections
    const admin = createSupabaseAdminClient();
    const { data: connections, error } = await admin.rpc('get_user_connections', {
      p_user_id: user.id
    });

    if (error) {
      console.error('Error fetching connections:', error);
      return NextResponse.json({ error: 'Failed to fetch connections' }, { status: 500, headers: corsHeaders });
    }
    // 3) Format connections for frontend
    const formattedConnections = connections?.map((conn: {
      connection_id: string;
      status: string;
      created_at: string;
      updated_at: string;
      accepted_at: string | null;
      is_requester: boolean;
      other_user_id: string;
      other_user_email: string;
      other_user_display_name: string | null;
      other_user_avatar_url: string | null;
      kb_count: number;
      outgoing_kb_count: number;
      incoming_kb_count: number;
      message: string | null;
    }) => ({
      id: conn.connection_id,
      status: conn.status,
      created_at: conn.created_at,
      updated_at: conn.updated_at,
      accepted_at: conn.accepted_at,
      isRequester: conn.is_requester,
      otherUser: {
        id: conn.other_user_id,
        email: conn.other_user_email,
        display_name: conn.other_user_display_name,
        avatar_url: conn.other_user_avatar_url
      },
      kb_count: conn.kb_count,
      outgoing_kb_count: conn.outgoing_kb_count,
      incoming_kb_count: conn.incoming_kb_count,
      message: conn.message
    })) || [];

    return NextResponse.json({ connections: formattedConnections }, { headers: corsHeaders });
  } catch (err: unknown) {
    console.error('GET /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}

/**
 * POST /api/connections
 *
 * Body can be:
 *   { otherUserId: string, sharedKBIds: string[] }
 *   OR
 *   { otherUserEmail: string, sharedKBIds: string[] }
 *
 * Creates a platform connection request using the new share_groups system.
 */
export async function POST(req: NextRequest) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json({ error: 'Authorization header required' }, { status: 401, headers: corsHeaders });
    }

    // 1) Authenticate as user so we know who "me" is
    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated or invalid token' }, { status: 401, headers: corsHeaders });
    }

    // 2) Read the request body - accept either otherUserId or otherUserEmail, plus shared KBs
    const body = await req.json() as {
      otherUserId?: string
      otherUserEmail?: string
      sharedKBIds?: string[]
      message?: string
    };

    // 3) Validate that sharedKBIds is provided and not empty
    if (!body.sharedKBIds || body.sharedKBIds.length === 0) {
      return NextResponse.json(
        { error: 'At least one knowledge base must be selected to share' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 4) If they passed an email instead of ID, look up that user by email
    let otherUserId = body.otherUserId;
    if (!otherUserId && body.otherUserEmail) {
      console.log(`Looking up user ID for email: ${body.otherUserEmail}`);
      
      const admin = createSupabaseAdminClient();
      const { data: users, error: lookupError } = await admin.auth.admin.listUsers();
      
      if (lookupError) {
        console.error('Failed to list users:', lookupError);
        return NextResponse.json({ 
          error: 'Failed to lookup user' 
        }, { status: 500, headers: corsHeaders });
      }
      
      // Find user by email
      const matchedUser = users.users?.find((u: User) => u.email === body.otherUserEmail);
      
      if (!matchedUser) {
        console.error(`User with email ${body.otherUserEmail} not found`);
        return NextResponse.json(
          { error: 'No user found with that email' },
          { status: 404, headers: corsHeaders }
        );
      }
      
      otherUserId = matchedUser.id;
      console.log(`Found user ID ${otherUserId} for email ${body.otherUserEmail}`);
    }

    if (!otherUserId) {
      return NextResponse.json(
        { error: 'otherUserId or otherUserEmail is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 5) Use new RPC function to send connection request
    const admin = createSupabaseAdminClient();
    const { data: result, error } = await admin.rpc('send_connection_request', {
      p_requester_user_id: user.id,
      p_grantee_user_id: otherUserId,
      p_kb_ids: body.sharedKBIds,
      p_message: body.message || null
    });

    if (error) {
      console.error('Error sending connection request:', error);
      return NextResponse.json({ error: 'Failed to send connection request' }, { status: 500, headers: corsHeaders });
    }

    const connectionResult = result?.[0];
    if (!connectionResult?.success) {
      return NextResponse.json(
        { error: connectionResult?.error_message || 'Failed to create connection' },
        { status: 400, headers: corsHeaders }
      );
    }

    // Return success response with connection details
    return NextResponse.json({
      success: true,
      connection_id: connectionResult.connection_id,
      share_group_id: connectionResult.share_group_id,
      message: 'Connection request sent successfully'
    }, { status: 201, headers: corsHeaders });

  } catch (err: unknown) {
    console.error('POST /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}
