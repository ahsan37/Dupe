// backend/app/api/connections/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { User } from '@supabase/supabase-js';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { connectionsService } from '@/lib/services/connections';

/**
 * OPTIONS /api/connections → handle CORS preflight
 */
export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/connections
 * List all connection rows where the current user is either user_a or user_b.
 */
export async function GET(req: NextRequest) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json({ error: 'Authorization header required' }, { status: 401, headers: corsHeaders });
    }

    // 1) Authenticate and get user
    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated or invalid token' }, { status: 401, headers: corsHeaders });
    }

    // 2) Use connections service to fetch enriched connections
    const enrichedConnections = await connectionsService.fetchEnrichedConnections(user.id);

    return NextResponse.json({ connections: enrichedConnections }, { headers: corsHeaders });
  } catch (err: unknown) {
    console.error('GET /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}

/**
 * POST /api/connections
 *
 * Body can be:
 *   { otherUserId: string }
 *   OR
 *   { otherUserEmail: string }
 *
 * We convert email → userId if necessary, then insert the pending connection.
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

    // 2) Read the request body - accept either otherUserId or otherUserEmail, plus optional shared KBs
    const body = await req.json() as {
      otherUserId?: string
      otherUserEmail?: string
      sharedKBIds?: string[]
    };

    // 3) If they passed an email instead of ID, look up that user by email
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
      
      // Find user by email - fix TypeScript error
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

    // 4) Prevent "connect to yourself"
    if (otherUserId === user.id) {
      return NextResponse.json(
        { error: 'Cannot connect to yourself' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 5) Sort so user_a < user_b satisfies the CHECK constraint
    const [a, b] = [user.id, otherUserId].sort();

    // 6) Insert as "pending" - store requester info in dedicated column
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('dupe_connections')
      .insert({ 
        user_a: a, 
        user_b: b, 
        status: 'pending',
        requester_id: user.id
      })
      .select()
      .single();

    if (error) {
      console.error('POST /api/connections error:', error);
      return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
    }

    // 7) If shared KB IDs were provided, set up sharing once connection is created
    if (body.sharedKBIds && body.sharedKBIds.length > 0 && data) {
      try {
        // Share the specified knowledge bases with the other user
        for (const kbId of body.sharedKBIds) {
          const shareResult = await admin
            .from('knowledge_base_access')
            .upsert({
              kb_id: kbId,
              grantee_user_id: otherUserId
            }, {
              onConflict: 'kb_id,grantee_user_id'
            });

          if (shareResult.error) {
            console.error(`Failed to share KB ${kbId}:`, shareResult.error);
            // Continue with other KBs even if one fails
          }
        }
      } catch (shareErr) {
        console.error('Error setting up initial KB sharing:', shareErr);
        // Don't fail the whole connection creation, just log the error
      }
    }

    return NextResponse.json(data, { status: 201, headers: corsHeaders });
  } catch (err: unknown) {
    console.error('POST /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}
