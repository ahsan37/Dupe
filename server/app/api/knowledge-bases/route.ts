import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';

// Type definitions for knowledge base data
interface AccessibleKBData {
    id: string;
    name: string;
    visibility: string;
    created_at: string;
    summary: string | null;
    dupe_id: string;
    document_count: number;
    is_own: boolean;        // Required field from SQL
    is_connected: boolean;  // Required field from SQL
    access_type: 'owner' | 'connections' | 'shared';  // Required field from SQL
    owner_dupe_id?: string | null;
    owner_user_id?: string | null;
    owner_display_name?: string | null;
    owner_avatar_url?: string | null;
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

        // Use RPC function to get all accessible knowledge bases in a single query
        const { data: knowledgeBases, error } = await supabaseClient
            .rpc('get_user_accessible_knowledge_bases', { 
                p_user_id: user.id 
            });


        if (error) {
            console.error('Error fetching knowledge bases:', error);
            
            // If it's a permission column error, try a fallback approach
            if (error.message && error.message.includes('permission does not exist')) {
                console.log('Detected permission column issue, using fallback query...');
                
                // Fallback: Get only user's own knowledge bases for now
                const { data: fallbackKBs, error: fallbackError } = await supabaseClient
                    .from('knowledge_bases')
                    .select(`
                        id,
                        name,
                        visibility,
                        created_at,
                        summary,
                        dupe_id,
                        dupes!inner(user_id)
                    `)
                    .eq('dupes.user_id', user.id);

                if (fallbackError) {
                    console.error('Fallback query also failed:', fallbackError);
                    return NextResponse.json(
                        { error: 'Failed to fetch knowledge bases' },
                        { status: 500, headers: corsHeaders }
                    );
                }

                // Transform fallback data to match expected format
                const transformedFallbackKBs = (fallbackKBs as unknown[] || []).map((kb: unknown) => {
                    const record = kb as {
                        id: string;
                        name: string;
                        visibility: string;
                        created_at: string;
                        summary: string | null;
                        dupe_id: string;
                    };
                    return {
                        ...record,
                        document_count: 0, // We'll skip count for fallback
                        documentCount: 0,
                        is_own: true,
                        is_connected: false,
                        access_type: 'owner' as const
                    };
                });

                return NextResponse.json({ 
                    knowledge_bases: transformedFallbackKBs,
                    stats: {
                        own_count: transformedFallbackKBs.length,
                        connected_count: 0,
                        total_count: transformedFallbackKBs.length
                    },
                    fallback_mode: true
                }, { headers: corsHeaders });
            }
            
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

        // Calculate stats for response
        const ownCount = transformedKBs.filter(kb => kb.is_own).length;
        const connectedCount = transformedKBs.filter(kb => kb.is_connected).length;

        return NextResponse.json({ 
            knowledge_bases: transformedKBs,
            stats: {
                own_count: ownCount,
                connected_count: connectedCount,
                total_count: transformedKBs.length
            }
        }, { headers: corsHeaders });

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
                p_visibility: visibility,
                p_summary: body.summary || null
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