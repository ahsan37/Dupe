// server/app/api/connections/[connectionId]/shared-spaces/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

// Type for connection objects returned by get_user_connections RPC
interface UserConnection {
  connection_id: string;
  share_group_id: string;
  other_user_id: string;
  other_user_email: string;
  other_user_display_name: string | null;
  other_user_avatar_url: string | null;
  status: string;
  is_requester: boolean;
  created_at: string;
  updated_at: string;
  accepted_at: string | null;
  kb_count: number;
  outgoing_kb_count: number;
  incoming_kb_count: number;
  message: string | null;
}

/**
 * OPTIONS /api/connections/[connectionId]/shared-spaces → handle CORS preflight
 */
export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/connections/[connectionId]/shared-spaces
 * Get which spaces I'm currently sharing with this connection
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ connectionId: string }> }
) {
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

    const { connectionId } = await params;

    // Use a simple query to get what KBs I'm sharing with this connection
    const admin = createSupabaseAdminClient();
    
    // Get my share_group_id for this connection
    console.log(`[GET shared-spaces] User ${user.id} requesting shared spaces for connection ${connectionId}`);
    
    const { data: myShareGroup, error: shareGroupError } = await admin
      .rpc('get_user_connections', { p_user_id: user.id });

    if (shareGroupError) {
      console.error('Error fetching user connections:', shareGroupError);
      return NextResponse.json(
        { error: 'Failed to fetch connection info' },
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`Found ${myShareGroup?.length || 0} total connections for user`);
    console.log('All connections:', myShareGroup?.map((c: UserConnection) => ({
      id: c.connection_id,
      other_user: c.other_user_email,
      is_requester: c.is_requester,
      outgoing_count: c.outgoing_kb_count,
      incoming_count: c.incoming_kb_count
    })));

    // Find the connection and get the outgoing share_group_id
    const connection = myShareGroup?.find((conn: UserConnection) => conn.connection_id === connectionId);
    if (!connection) {
      console.error(`Connection ${connectionId} not found in user's connections`);
      return NextResponse.json(
        { error: 'Connection not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    console.log(`Found connection:`, {
      id: connection.connection_id,
      other_user: connection.other_user_email,
      is_requester: connection.is_requester,
      share_group_id: connection.share_group_id,
      outgoing_count: connection.outgoing_kb_count,
      incoming_count: connection.incoming_kb_count
    });

    // Use the get_user_connections data to get the correct share_group_id for my outgoing shares
    // The connection object already has the bidirectional logic built-in
    let myOutgoingShareGroupId = null;
    
    console.log(`Determining outgoing share group. Am I requester? ${connection.is_requester}`);
    
    if (connection.is_requester) {
      // I'm the original requester, so my outgoing shares are in the main share_group
      myOutgoingShareGroupId = connection.share_group_id;
      console.log(`I'm requester, using main share_group_id: ${myOutgoingShareGroupId}`);
    } else {
      // I'm the grantee, need to find my reverse share_group
      // Look for a connection where I'm the requester to the same user
      console.log(`I'm grantee, looking for reverse connection to user ${connection.other_user_id}`);
      
      const reverseConnection = myShareGroup?.find((conn: UserConnection) => 
        conn.other_user_id === connection.other_user_id && 
        conn.is_requester === true
      );
      
      if (reverseConnection) {
        myOutgoingShareGroupId = reverseConnection.share_group_id;
        console.log(`Found reverse connection with share_group_id: ${myOutgoingShareGroupId}`);
      } else {
        console.log(`No reverse connection found where I'm the requester`);
      }
    }

    if (!myOutgoingShareGroupId) {
      console.log(`No outgoing share group found, returning empty list`);
      // No outgoing shares yet
      return NextResponse.json(
        {
          connection_id: connectionId,
          shared_kb_ids: []
        },
        { headers: corsHeaders }
      );
    }

    console.log(`Using share_group_id ${myOutgoingShareGroupId} to find shared KBs`);

    // Get the KBs I'm sharing
    const { data: sharedKBs, error: kbError } = await admin
      .from('share_group_kbs')
      .select('knowledge_base_id')
      .eq('share_group_id', myOutgoingShareGroupId);

    if (kbError) {
      console.error('Error fetching shared KBs:', kbError);
      return NextResponse.json(
        { error: 'Failed to fetch shared spaces' },
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`Raw shared KBs from database:`, sharedKBs);

    const kbIds = sharedKBs?.map(kb => kb.knowledge_base_id) || [];
    
    console.log(`Final result - returning ${kbIds.length} shared KB IDs:`, kbIds);

    return NextResponse.json(
      {
        connection_id: connectionId,
        shared_kb_ids: kbIds
      },
      { headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('Error in GET /api/connections/[connectionId]/shared-spaces:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * PUT /api/connections/[connectionId]/shared-spaces
 * Update which spaces I'm sharing with this platform connection
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ connectionId: string }> }
) {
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

    const { connectionId } = await params;
    const { kbIds = [] } = await req.json() as { kbIds: string[] };

    // Use new RPC function to update connection shared KBs
    const admin = createSupabaseAdminClient();
    const { data: result, error } = await admin.rpc('update_connection_shared_kbs', {
      p_connection_id: connectionId,
      p_user_id: user.id,
      p_kb_ids: kbIds
    });

    if (error) {
      console.error('Error updating connection shared KBs:', error);
      return NextResponse.json(
        { error: 'Failed to update shared spaces' },
        { status: 500, headers: corsHeaders }
      );
    }

    const updateResult = result?.[0];
    if (!updateResult?.success) {
      return NextResponse.json(
        { error: updateResult?.error_message || 'Failed to update shared spaces' },
        { status: 400, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      {
        success: true,
        shared_kb_count: updateResult.kb_count,
        message: `Updated sharing: ${updateResult.kb_count} knowledge bases shared`
      },
      { headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('Error in PUT /api/connections/[connectionId]/shared-spaces:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
