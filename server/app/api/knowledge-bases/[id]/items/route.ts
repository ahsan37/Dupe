import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';

export async function OPTIONS() {
    return handleOptionsRequest();
}

// GET /api/knowledge-bases/[id]/items - Get all knowledge items for a knowledge base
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

        // Get knowledge items with permission check through knowledge base ownership
        const { data: items, error } = await supabaseClient
            .from('knowledge_items')
            .select(`
                id,
                kb_id,
                source_type,
                source_ref,
                raw_text,
                title,
                metadata,
                processing_status,
                pinecone_vector_ids,
                processed_at,
                ingested_at,
                knowledge_bases!inner(
                    id,
                    name,
                    dupes!inner(
                        id,
                        user_id
                    )
                )
            `)
            .eq('kb_id', kbId)
            .order('ingested_at', { ascending: false });

        if (error) {
            console.error('Error fetching knowledge items:', error);
            return NextResponse.json(
                { error: 'Failed to fetch knowledge items' },
                { status: 500, headers: corsHeaders }
            );
        }

        // Check if user owns the knowledge base (access control)
        const user = await supabaseClient.auth.getUser();
        if (items.length > 0) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const firstItem = items[0] as any;
            if (firstItem.knowledge_bases?.dupes?.user_id !== user.data.user?.id) {
                return NextResponse.json(
                    { error: 'Access denied' },
                    { status: 403, headers: corsHeaders }
                );
            }
        }

        // Clean up the nested structure for easier client consumption
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cleanItems = items.map((item: any) => {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { knowledge_bases, ...cleanItem } = item;
            return {
                ...cleanItem,
                // Extract title from metadata if it exists there, otherwise use the title field
                title: item.title || item.metadata?.title || null
            };
        });

        return NextResponse.json({ knowledge_items: cleanItems }, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-bases items GET:', error);
        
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
