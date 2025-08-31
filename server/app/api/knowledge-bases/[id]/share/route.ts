// backend/app/api/knowledge-bases/[id]/share/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { connectionsService } from '@/lib/services/connections';

/**
 * OPTIONS /api/knowledge-bases/:id/share → CORS preflight
 */
export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/knowledge-bases/[id]/share
 * 
 * Get list of users who have access to a knowledge base
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Await params before using
    const { id: kbId } = await params;

    // 1. Verify the KB exists and belongs to the current user
    const { data: kb, error: kbError } = await supabaseClient
      .from('knowledge_bases')
      .select('id, dupe_id, name, visibility')
      .eq('id', kbId)
      .single();

    if (kbError || !kb) {
      return NextResponse.json(
        { error: 'Knowledge base not found or access denied' },
        { status: 404, headers: corsHeaders }
      );
    }

    // 2. Sharing via knowledge_base_access has been removed.
    // Return an empty list to avoid errors on clients that query sharing state.
    const sharedWith: Array<{
      user_id: string;
      email?: string | null;
      display_name?: string | null;
      permission?: string | null;
      shared_at?: string | null;
    }> = [];

    return NextResponse.json({
      kb_id: kbId,
      kb_name: kb.name,
      visibility: kb.visibility,
      shared_with: sharedWith
    }, { headers: corsHeaders });

  } catch (error: unknown) {
    console.error('Error in KB share GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * POST /api/knowledge-bases/[id]/share
 * Body: { grantee_user_id: string, permission: 'read' | 'write' }
 * 
 * Share a private knowledge base with a connected user
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Await params before using
    const { id: kbId } = await params;
    const { grantee_user_id, permission = 'read' } = await req.json();

    if (!grantee_user_id) {
      return NextResponse.json(
        { error: 'grantee_user_id is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!['read', 'write'].includes(permission)) {
      return NextResponse.json(
        { error: 'permission must be either "read" or "write"' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 1. Verify the KB exists and belongs to the current user
    const { data: kb, error: kbError } = await supabaseClient
      .from('knowledge_bases')
      .select('id, dupe_id, visibility')
      .eq('id', kbId)
      .single();

    if (kbError || !kb) {
      return NextResponse.json(
        { error: 'Knowledge base not found or access denied' },
        { status: 404, headers: corsHeaders }
      );
    }

    // Sharing is currently disabled (knowledge_base_access table removed).
    // Return a no-op success response so clients don't crash.
    return NextResponse.json({
      success: true,
      message: 'Sharing is currently disabled in this environment.'
    }, { headers: corsHeaders });

  } catch (error: unknown) {
    console.error('Error in KB share POST:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * DELETE /api/knowledge-bases/[id]/share
 * Body: { grantee_user_id: string }
 * 
 * Remove access to a knowledge base for a specific user
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Await params before using
    const { id: kbId } = await params;
    const { grantee_user_id } = await req.json();

    if (!grantee_user_id) {
      return NextResponse.json(
        { error: 'grantee_user_id is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 1. Verify the KB exists and belongs to the current user
    const { data: kb, error: kbError } = await supabaseClient
      .from('knowledge_bases')
      .select('id, dupe_id')
      .eq('id', kbId)
      .single();

    if (kbError || !kb) {
      return NextResponse.json(
        { error: 'Knowledge base not found or access denied' },
        { status: 404, headers: corsHeaders }
      );
    }

    // Sharing removal is a no-op since sharing is disabled.
    return NextResponse.json({
      success: true,
      message: 'Sharing is currently disabled in this environment.'
    }, { headers: corsHeaders });

  } catch (error: unknown) {
    console.error('Error in KB share DELETE:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
