import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

/**
 * OPTIONS /api/connections/:connectionId → CORS preflight
 */
export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * PATCH /api/connections/:connectionId
 * Body: { status: 'accepted' | 'rejected' }
 * 
 * Updates the status of a platform connection request using the new share_group_members system.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ connectionId: string }> }) {
  try {
    // Await params before using
    const { connectionId } = await params;
    if (!connectionId) {
      return NextResponse.json({ error: 'connectionId is required' }, { status: 400, headers: corsHeaders });
    }

    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json({ error: 'Authorization header required' }, { status: 401, headers: corsHeaders });
    }

    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated or invalid token' }, { status: 401, headers: corsHeaders });
    }

    const { status } = (await req.json()) as { status?: 'accepted' | 'rejected' };
    if (status !== 'accepted' && status !== 'rejected') {
      return NextResponse.json(
        { error: "status must be either 'accepted' or 'rejected'" },
        { status: 400, headers: corsHeaders }
      );
    }

    // Use new RPC function to update connection status
    const admin = createSupabaseAdminClient();
    const { data: result, error } = await admin.rpc('update_connection_status', {
      p_connection_id: connectionId,
      p_user_id: user.id,
      p_status: status
    });

    if (error) {
      console.error(`Error updating connection ${connectionId}:`, error);
      return NextResponse.json({ error: 'Failed to update connection status' }, { status: 500, headers: corsHeaders });
    }

    const updateResult = result?.[0];
    if (!updateResult?.success) {
      return NextResponse.json(
        { error: updateResult?.error_message || 'Failed to update connection' },
        { status: 400, headers: corsHeaders }
      );
    }

    return NextResponse.json({ success: true, status }, { headers: corsHeaders });
  } catch (err: unknown) {
    console.error('PATCH /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}


/**
 * DELETE /api/connections/:connectionId
 * 
 * Removes/revokes a platform connection using the new share_group_members system.
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ connectionId: string }> }) {
  try {
    // Await params before using
    const { connectionId } = await params;
    if (!connectionId) {
      return NextResponse.json({ error: 'connectionId is required' }, { status: 400, headers: corsHeaders });
    }

    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json({ error: 'Authorization header required' }, { status: 401, headers: corsHeaders });
    }

    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated or invalid token' }, { status: 401, headers: corsHeaders });
    }

    // Use new RPC function to remove connection
    const admin = createSupabaseAdminClient();
    const { data: result, error } = await admin.rpc('remove_connection', {
      p_connection_id: connectionId,
      p_user_id: user.id
    });

    if (error) {
      console.error(`Error removing connection ${connectionId}:`, error);
      return NextResponse.json({ error: 'Failed to remove connection' }, { status: 500, headers: corsHeaders });
    }

    const removeResult = result?.[0];
    if (!removeResult?.success) {
      return NextResponse.json(
        { error: removeResult?.error_message || 'Failed to remove connection' },
        { status: 400, headers: corsHeaders }
      );
    }

    return NextResponse.json({ success: true }, { headers: corsHeaders });
  } catch (err: unknown) {
    console.error('DELETE /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}
