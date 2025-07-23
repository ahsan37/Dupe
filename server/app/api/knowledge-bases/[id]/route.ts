import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { fetchKnowledgeBaseDetails } from '@/lib/services/supabase';

export async function OPTIONS() {
    return handleOptionsRequest();
}

// GET /api/knowledge-bases/[id] - Get knowledge base details
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const { supabaseClient } = await authenticateUserAndGetClient(authToken);
        const { id: kbId } = await params;

        if (!kbId) {
            return NextResponse.json(
                { error: 'Knowledge base ID is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        // Use existing service function for consistency
        const kbDetails = await fetchKnowledgeBaseDetails(kbId, supabaseClient);

        return NextResponse.json({ knowledge_base: kbDetails }, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-bases GET by ID:', error);
        
        let errorMessage = 'An unexpected server error occurred.';
        let statusCode = 500;
        
        if (error instanceof Error) {
            errorMessage = error.message;
            if (error.message.includes('not found') || error.message.includes('access denied')) {
                statusCode = 404;
            } else if (error.message.includes('not authenticated')) {
                statusCode = 401;
            }
        }
        
        return NextResponse.json(
            { error: errorMessage }, 
            { status: statusCode, headers: corsHeaders }
        );
    }
}

// PATCH /api/knowledge-bases/[id] - Update a knowledge base
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
        const { id: kbId } = await params;

        if (!kbId) {
            return NextResponse.json(
                { error: 'Knowledge base ID is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        const { name, visibility } = body;

        // Use the update_knowledge_base RPC function
        const { data: updatedKB, error } = await supabaseClient
            .rpc('update_knowledge_base', {
                p_kb_id: kbId,
                p_name: name || null,
                p_visibility: visibility || null
            });

        if (error) {
            console.error('Error updating knowledge base:', error);
            return NextResponse.json(
                { error: 'Failed to update knowledge base' },
                { status: 500, headers: corsHeaders }
            );
        }

        return NextResponse.json({ knowledge_base: updatedKB }, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-bases PATCH:', error);
        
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

// DELETE /api/knowledge-bases/[id] - Delete a knowledge base
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const { supabaseClient } = await authenticateUserAndGetClient(authToken);
        const { id: kbId } = await params;

        if (!kbId) {
            return NextResponse.json(
                { error: 'Knowledge base ID is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        // Use the delete_knowledge_base RPC function
        const { error } = await supabaseClient
            .rpc('delete_knowledge_base', {
                p_kb_id: kbId
            });

        if (error) {
            console.error('Error deleting knowledge base:', error);
            return NextResponse.json(
                { error: 'Failed to delete knowledge base' },
                { status: 500, headers: corsHeaders }
            );
        }

        return NextResponse.json({ success: true }, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-bases DELETE:', error);
        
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