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

    // 2. Get shared access records for this KB
    const admin = createSupabaseAdminClient();
    const { data: accessRecords, error: accessError } = await admin
      .from('knowledge_base_access')
      .select('grantee_user_id, permission, created_at')
      .eq('kb_id', kbId);

    if (accessError) {
      console.error('Error fetching KB access records:', accessError);
      return NextResponse.json(
        { error: 'Failed to fetch sharing information' },
        { status: 500, headers: corsHeaders }
      );
    }

    // 3. Get user details for each shared user
    const sharedWith = [];
    if (accessRecords && accessRecords.length > 0) {
      // Get user auth data
      const { data: authUsers, error: authError } = await admin.auth.admin.listUsers();
      
      if (!authError && authUsers?.users) {
        for (const record of accessRecords) {
          const authUser = authUsers.users.find(u => u.id === record.grantee_user_id);
          
          if (authUser) {
            sharedWith.push({
              user_id: record.grantee_user_id,
              email: authUser.email,
              display_name: authUser.user_metadata?.display_name || authUser.email,
              permission: record.permission,
              shared_at: record.created_at
            });
          }
        }
      }
    }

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

    // 2. Use connections service to verify the users are connected
    const areConnected = await connectionsService.areUsersConnected(user.id, grantee_user_id);
    
    if (!areConnected) {
      return NextResponse.json(
        { error: 'You can only share with users you are connected to' },
        { status: 403, headers: corsHeaders }
      );
    }

    // 3. Prevent sharing with yourself
    if (grantee_user_id === user.id) {
      return NextResponse.json(
        { error: 'Cannot share with yourself' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 4. Insert or update the knowledge_base_access record using proper upsert
    const admin = createSupabaseAdminClient();
    const { data: accessRecord, error: accessError } = await admin
      .from('knowledge_base_access')
      .upsert({
        kb_id: kbId,
        grantee_user_id,
        permission
      }, {
        onConflict: 'kb_id,grantee_user_id'
      })
      .select()
      .single();

    if (accessError) {
      console.error('Error sharing knowledge base:', accessError);
      return NextResponse.json(
        { error: 'Failed to share knowledge base' },
        { status: 500, headers: corsHeaders }
      );
    }

    return NextResponse.json(accessRecord, { headers: corsHeaders });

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

    // 2. Remove the access record
    const admin = createSupabaseAdminClient();
    const { error: deleteError } = await admin
      .from('knowledge_base_access')
      .delete()
      .eq('kb_id', kbId)
      .eq('grantee_user_id', grantee_user_id);

    if (deleteError) {
      console.error('Error removing KB access:', deleteError);
      return NextResponse.json(
        { error: 'Failed to remove access' },
        { status: 500, headers: corsHeaders }
      );
    }

    return NextResponse.json({ success: true }, { headers: corsHeaders });

  } catch (error: unknown) {
    console.error('Error in KB share DELETE:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
