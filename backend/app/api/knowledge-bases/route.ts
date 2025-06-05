import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';

export async function OPTIONS() {
    return handleOptionsRequest();
}

// GET /api/knowledge-bases - List user's knowledge bases
export async function GET(req: NextRequest) {
    try {
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const { supabaseClient } = await authenticateUserAndGetClient(authToken);

        const { data: knowledgeBases, error } = await supabaseClient
            .from('knowledge_bases')
            .select(`
                id,
                name,
                visibility,
                created_at,
                graphlit_collection_id,
                dupe_id
            `)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching knowledge bases:', error);
            return NextResponse.json(
                { error: 'Failed to fetch knowledge bases' },
                { status: 500, headers: corsHeaders }
            );
        }

        return NextResponse.json({ knowledge_bases: knowledgeBases }, { headers: corsHeaders });

    } catch (error: unknown) {
        return handleApiError(error, 'knowledge-bases GET');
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
        return handleApiError(error, 'knowledge-bases POST');
    }
} 