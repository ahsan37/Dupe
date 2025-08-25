// server/app/api/connections/[connectionId]/shared-spaces/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

/**
 * OPTIONS /api/connections/[connectionId]/shared-spaces → handle CORS preflight
 */
export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/connections/[connectionId]/shared-spaces
 * Get all shared spaces for a connection (both directions)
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
    const admin = createSupabaseAdminClient();

    // 1. Verify the connection exists and user is part of it
    const { data: connection, error: connectionError } = await admin
      .from('dupe_connections')
      .select('id, user_a, user_b, status')
      .eq('id', connectionId)
      .eq('status', 'accepted')
      .single();

    if (connectionError || !connection) {
      return NextResponse.json(
        { error: 'Connection not found or not accepted' },
        { status: 404, headers: corsHeaders }
      );
    }

    // Verify user is part of this connection
    if (connection.user_a !== user.id && connection.user_b !== user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403, headers: corsHeaders }
      );
    }

    // Determine the other user
    const otherUserId = connection.user_a === user.id ? connection.user_b : connection.user_a;

    // 2. Get spaces I'm sharing with them (my knowledge bases shared with other user)
    // First get my dupe_id
    const { data: myDupe, error: myDupeError } = await admin
      .from('dupes')
      .select('id')
      .eq('user_id', user.id)
      .single();

    const { data: otherUserDupe, error: otherDupeError } = await admin
      .from('dupes')
      .select('id')
      .eq('user_id', otherUserId)
      .single();

    if (myDupeError || !myDupe || otherDupeError || !otherUserDupe) {
      console.error('Error fetching dupe IDs:', { myDupeError, otherDupeError });
      return NextResponse.json(
        { error: 'User profiles not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    // Get my knowledge base IDs
    const { data: myKBs, error: myKBsError } = await admin
      .from('knowledge_bases')
      .select('id')
      .eq('dupe_id', myDupe.id);

    // Get their knowledge base IDs  
    const { data: theirKBs, error: theirKBsError } = await admin
      .from('knowledge_bases')
      .select('id')
      .eq('dupe_id', otherUserDupe.id);

    if (myKBsError || theirKBsError) {
      console.error('Error fetching KB IDs:', { myKBsError, theirKBsError });
    }

    const myKBIds = myKBs?.map(kb => kb.id) || [];
    const theirKBIds = theirKBs?.map(kb => kb.id) || [];

    // Get my knowledge bases that are shared with the other user
    let mySharedSpaces: { kb_id: string; knowledge_bases: { id: string; name: string; description: string | null } }[] = [];
    if (myKBIds.length > 0) {
      const { data, error: myShareError } = await admin
        .from('knowledge_base_access')
        .select(`
          kb_id,
          knowledge_bases!inner(id, name, description)
        `)
        .eq('grantee_user_id', otherUserId)
        .in('kb_id', myKBIds);

      if (myShareError) {
        console.error('Error fetching my shared spaces:', myShareError);
      } else {
        mySharedSpaces = (data || []) as unknown as { kb_id: string; knowledge_bases: { id: string; name: string; description: string | null } }[];
      }
    }

    // Get their knowledge bases that are shared with me
    let theirSharedSpaces: { kb_id: string; knowledge_bases: { id: string; name: string; description: string | null } }[] = [];
    if (theirKBIds.length > 0) {
      const { data, error: theirShareError } = await admin
        .from('knowledge_base_access')
        .select(`
          kb_id,
          knowledge_bases!inner(id, name, description)
        `)
        .eq('grantee_user_id', user.id)
        .in('kb_id', theirKBIds);

      if (theirShareError) {
        console.error('Error fetching their shared spaces:', theirShareError);
      } else {
        theirSharedSpaces = (data || []) as unknown as { kb_id: string; knowledge_bases: { id: string; name: string; description: string | null } }[];
      }
    }

    // Format the response
    const response = {
      mySharedSpaces: (mySharedSpaces || []).map((item: unknown) => {
        const record = item as { 
          kb_id: string; 
          knowledge_bases: { 
            id: string; 
            name: string; 
            description: string | null; 
          }; 
        };
        return {
          id: record.knowledge_bases.id,
          name: record.knowledge_bases.name,
          description: record.knowledge_bases.description
        };
      }),
      theirSharedSpaces: (theirSharedSpaces || []).map((item: unknown) => {
        const record = item as { 
          kb_id: string; 
          knowledge_bases: { 
            id: string; 
            name: string; 
            description: string | null; 
          }; 
        };
        return {
          id: record.knowledge_bases.id,
          name: record.knowledge_bases.name,
          description: record.knowledge_bases.description
        };
      })
    };

    return NextResponse.json(response, { headers: corsHeaders });

  } catch (error: unknown) {
    console.error('Error in GET shared-spaces:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * PUT /api/connections/[connectionId]/shared-spaces
 * Update which spaces I'm sharing with this connection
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
    const admin = createSupabaseAdminClient();

    // 1. Verify the connection exists and user is part of it
    const { data: connection, error: connectionError } = await admin
      .from('dupe_connections')
      .select('id, user_a, user_b, status')
      .eq('id', connectionId)
      .eq('status', 'accepted')
      .single();

    if (connectionError || !connection) {
      return NextResponse.json(
        { error: 'Connection not found or not accepted' },
        { status: 404, headers: corsHeaders }
      );
    }

    // Verify user is part of this connection
    if (connection.user_a !== user.id && connection.user_b !== user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403, headers: corsHeaders }
      );
    }

    // Determine the other user
    const otherUserId = connection.user_a === user.id ? connection.user_b : connection.user_a;

    // 2. Verify all provided KB IDs belong to the current user
    if (kbIds.length > 0) {
      const { data: userKBs, error: kbError } = await admin
        .from('knowledge_bases')
        .select('id, dupe_id, dupes!inner(user_id)')
        .in('id', kbIds)
        .eq('dupes.user_id', user.id);

      if (kbError || !userKBs || userKBs.length !== kbIds.length) {
        return NextResponse.json(
          { error: 'One or more knowledge bases not found or access denied' },
          { status: 403, headers: corsHeaders }
        );
      }
    }

    // 3. Remove all existing shares for this user-connection pair
    // First get the user's dupe_id
    const { data: userDupe, error: dupeError } = await admin
      .from('dupes')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (dupeError || !userDupe) {
      return NextResponse.json(
        { error: 'User dupe not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    // Get all KB IDs for this user
    const { data: userKBs, error: userKBsError } = await admin
      .from('knowledge_bases')
      .select('id')
      .eq('dupe_id', userDupe.id);

    if (userKBsError) {
      console.error('Error fetching user KBs:', userKBsError);
    }

    const userKBIds = userKBs?.map(kb => kb.id) || [];

    // Remove existing shares for this user's KBs to the other user
    if (userKBIds.length > 0) {
      const { error: deleteError } = await admin
        .from('knowledge_base_access')
        .delete()
        .eq('grantee_user_id', otherUserId)
        .in('kb_id', userKBIds);

      if (deleteError) {
        console.error('Error removing existing shares:', deleteError);
      }
    }

    // 4. Add new shares
    if (kbIds.length > 0) {
      const shareRecords = kbIds.map(kbId => ({
        kb_id: kbId,
        grantee_user_id: otherUserId
      }));

      const { error: insertError } = await admin
        .from('knowledge_base_access')
        .insert(shareRecords);

      if (insertError) {
        console.error('Error inserting new shares:', insertError);
        return NextResponse.json(
          { error: 'Failed to update shared spaces' },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    return NextResponse.json(
      { success: true, message: 'Shared spaces updated successfully' },
      { headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('Error in PUT shared-spaces:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
