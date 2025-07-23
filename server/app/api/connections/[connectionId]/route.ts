import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';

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
 * Changes the status of the given connectionId from 'pending' → 'accepted' or 'rejected'.
 * RLS "conn_update" ensures only user_a or user_b can perform this update.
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

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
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

    // Update the row. RLS "conn_update" will only allow this if user is user_a or user_b.
    const { data, error } = await supabaseClient
      .from('dupe_connections')
      .update({ status: status, updated_at: new Date().toISOString() })
      .eq('id', connectionId)
      .select()
      .single();

    if (error) {
      console.error(`PATCH /api/connections/${connectionId} error:`, error);
      return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
    }

    return NextResponse.json(data, { headers: corsHeaders });
  } catch (err: unknown) {
    console.error('PATCH /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}

/**
 * DELETE /api/connections/:connectionId
 * 
 * Deletes a connection row entirely (cancel or unfriend). RLS "conn_delete" ensures only participants can delete.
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

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated or invalid token' }, { status: 401, headers: corsHeaders });
    }

    // Delete the row—RLS "conn_delete" permits only user_a or user_b to delete.
    const { error } = await supabaseClient
      .from('dupe_connections')
      .delete()
      .eq('id', connectionId);

    if (error) {
      console.error(`DELETE /api/connections/${connectionId} error:`, error);
      return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
    }

    return NextResponse.json({ success: true }, { headers: corsHeaders });
  } catch (err: unknown) {
    console.error('DELETE /api/connections unexpected:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500, headers: corsHeaders });
  }
}
