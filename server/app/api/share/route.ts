/**
 * Share Groups API Routes
 * 
 * Purpose: Handle HTTP requests for share group operations
 * - POST: Create new share groups
 * - GET: List existing share groups (future)
 */

import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { extractAuthToken, authenticateUserAndGetClient } from '@/lib/utils/auth';
import { sharingService } from '@/lib/services/sharing';
import { CreateShareGroupRequest, CreateShareGroupResponse } from '@/lib/types/sharing';

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * POST /api/share
 * 
 * Create a new share group for the authenticated user's dupe
 * 
 * Request body:
 * {
 *   kb_ids: string[],
 *   label?: string,
 *   expires_at?: string,
 *   create_link?: boolean,
 *   link_password?: string,
 *   custom_slug?: string,
 *   emails?: string[],
 *   domains?: string[]
 * }
 */
export async function POST(req: NextRequest) {
    try {
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { success: false, error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
        if (!user) {
            return NextResponse.json(
                { success: false, error: 'User not authenticated' },
                { status: 401, headers: corsHeaders }
            );
        }

        // Get the user's dupe ID from the dupes table
        const { data: dupeData, error: dupeError } = await supabaseClient
            .from('dupes')
            .select('id')
            .eq('user_id', user.id)
            .single();

        if (dupeError || !dupeData) {
            console.error('Error fetching user dupe:', dupeError);
            return NextResponse.json(
                { success: false, error: 'User dupe not found' },
                { status: 404, headers: corsHeaders }
            );
        }

        const dupeId = dupeData.id;

        // Parse and validate request body
        let requestBody: CreateShareGroupRequest;
        try {
            requestBody = await req.json();
        } catch {
            return NextResponse.json(
                { success: false, error: 'Invalid JSON in request body' },
                { status: 400, headers: corsHeaders }
            );
        }

        // Basic validation
        if (!requestBody.kb_ids || !Array.isArray(requestBody.kb_ids) || requestBody.kb_ids.length === 0) {
            return NextResponse.json(
                { success: false, error: 'At least one knowledge base ID is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        // Validate that at least one sharing method is specified
        const hasLink = requestBody.create_link === true;
        const hasEmails = requestBody.emails && Array.isArray(requestBody.emails) && requestBody.emails.length > 0;
        const hasDomains = requestBody.domains && Array.isArray(requestBody.domains) && requestBody.domains.length > 0;

        if (!hasLink && !hasEmails && !hasDomains) {
            return NextResponse.json(
                { success: false, error: 'At least one sharing method must be specified (link, emails, or domains)' },
                { status: 400, headers: corsHeaders }
            );
        }

        // Validate custom_slug is only provided when creating a link
        if (requestBody.custom_slug && !hasLink) {
            return NextResponse.json(
                { success: false, error: 'Custom slug can only be specified when creating a link (create_link: true)' },
                { status: 400, headers: corsHeaders }
            );
        }

        console.log(`Creating share group for dupe ${dupeId} with ${requestBody.kb_ids.length} knowledge bases`);

        // Create share group using the service
        const result = await sharingService.createShareGroup(dupeId, user.id, requestBody);

        if (!result.success) {
            // Determine appropriate status code based on error
            let statusCode = 500;
            if (result.error?.includes('not found') || result.error?.includes('access denied')) {
                statusCode = 404;
            } else if (result.error?.includes('Validation failed')) {
                statusCode = 400;
            } else if (result.error?.includes('not owned')) {
                statusCode = 403;
            }

            return NextResponse.json(
                { success: false, error: result.error },
                { status: statusCode, headers: corsHeaders }
            );
        }

        // Success response
        const response: CreateShareGroupResponse = {
            success: true,
            data: {
                share_group_id: result.data!.share_group_id,
                link_slug: result.data!.link_slug,
                kb_count: result.data!.kb_count,
                email_count: result.data!.email_count,
                domain_count: result.data!.domain_count,
                expires_at: requestBody.expires_at || null
            }
        };

        console.log(`Share group created successfully: ${result.data!.share_group_id}`);

        return NextResponse.json(response, { 
            status: 201, 
            headers: corsHeaders 
        });

    } catch (error: unknown) {
        console.error('Error in share group creation:', error);
        
        return NextResponse.json(
            { 
                success: false, 
                error: error instanceof Error ? error.message : 'Internal server error' 
            },
            { status: 500, headers: corsHeaders }
        );
    }
}