import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';

// Type definitions for knowledge base data
interface AccessibleKBData {
    id: string;
    name: string;
    visibility: string;
    created_at: string;
    graphlit_collection_id: string | null;
    dupe_id: string;
    document_count: number;
    is_own: boolean;        // Required field from SQL
    is_connected: boolean;  // Required field from SQL
    access_type: 'owner' | 'connections' | 'shared';  // Required field from SQL
    owner_dupe_id?: string | null;
    owner_user_id?: string | null;
    owner_display_name?: string | null;
    owner_avatar_url?: string | null;
    permission?: string | null;
}

export async function OPTIONS() {
    return handleOptionsRequest();
}

// GET /api/knowledge-bases - List user's knowledge bases + connected users' accessible KBs
export async function GET(req: NextRequest) {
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

        console.log(`Fetching knowledge bases for user: ${user.id}`);

        // Use RPC function to get all accessible knowledge bases in a single query
        const { data: knowledgeBases, error } = await supabaseClient
            .rpc('get_user_accessible_knowledge_bases', { 
                p_user_id: user.id 
            });

        if (error) {
            console.error('Error fetching knowledge bases:', error);
            return NextResponse.json(
                { error: 'Failed to fetch knowledge bases' },
                { status: 500, headers: corsHeaders }
            );
        }

        // Transform to match existing frontend expectations
        const transformedKBs = (knowledgeBases as AccessibleKBData[] || []).map((kb: AccessibleKBData) => {
            return {
                ...kb,
                documentCount: kb.document_count
            };
        });

        // Debug: Log the final transformed data
        console.log('Final transformed KB sample:', transformedKBs[0]);
        console.log('Fields present:', Object.keys(transformedKBs[0] || {}));

        // Calculate stats for response
        const ownCount = transformedKBs.filter(kb => kb.is_own).length;
        const connectedCount = transformedKBs.filter(kb => kb.is_connected).length;

        console.log(`Returning ${ownCount} own KBs and ${connectedCount} connected/shared KBs`);

        return NextResponse.json({ 
            knowledge_bases: transformedKBs,
            stats: {
                own_count: ownCount,
                connected_count: connectedCount,
                total_count: transformedKBs.length
            }
        }, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-bases GET:', error);
        
        let errorMessage = 'An unexpected server error occurred.';
        let statusCode = 500;
        
        if (error instanceof Error) {
            errorMessage = error.message;
            if (error.message.includes('not authenticated')) {
                statusCode = 401;
            }
        }
        
        return NextResponse.json(
            { error: errorMessage }, 
            { status: statusCode, headers: corsHeaders }
        );
    }
}

// POST /api/knowledge-bases - Create a new knowledge base
export async function POST(req: NextRequest) {
    try {
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const { supabaseClient } = await authenticateUserAndGetClient(authToken);
        const body = await req.json();

        const { name, visibility = 'private', dupe_id } = body;

        if (!name || !dupe_id) {
            return NextResponse.json(
                { error: 'Name and dupe_id are required' },
                { status: 400, headers: corsHeaders }
            );
        }

        const { data: newKB, error } = await supabaseClient
            .rpc('create_knowledge_base', {
                p_dupe_id: dupe_id,
                p_name: name,
                p_visibility: visibility
            });

        if (error) {
            console.error('Error creating knowledge base:', error);
            return NextResponse.json(
                { error: 'Failed to create knowledge base' },
                { status: 500, headers: corsHeaders }
            );
        }

        return NextResponse.json({ knowledge_base: newKB }, { status: 201, headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-bases POST:', error);
        
        let errorMessage = 'An unexpected server error occurred.';
        let statusCode = 500;
        
        if (error instanceof Error) {
            errorMessage = error.message;
            if (error.message.includes('not authenticated')) {
                statusCode = 401;
            }
        }
        
        return NextResponse.json(
            { error: errorMessage }, 
            { status: statusCode, headers: corsHeaders }
        );
    }
} 