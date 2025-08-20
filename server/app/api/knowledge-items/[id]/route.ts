import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { pineconeService } from '@/lib/services/vectorstore/pinecone-service';
import { fetchKnowledgeBaseDetails } from '@/lib/data/supabase';

export async function OPTIONS() {
    return handleOptionsRequest();
}

// GET /api/knowledge-items/[id] - Get knowledge item details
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
        const { id: itemId } = await params;

        if (!itemId) {
            return NextResponse.json(
                { error: 'Knowledge item ID is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        // Get knowledge item with permission check
        const { data: item, error } = await supabaseClient
            .from('knowledge_items')
            .select(`
                *,
                knowledge_bases!inner(
                    id,
                    name,
                    dupes!inner(
                        id,
                        user_id
                    )
                )
            `)
            .eq('id', itemId)
            .single();

        if (error || !item) {
            console.error('Error fetching knowledge item:', error);
            return NextResponse.json(
                { error: 'Knowledge item not found or access denied' },
                { status: 404, headers: corsHeaders }
            );
        }

        // Check if user owns the dupe (access control)
        if (item.knowledge_bases.dupes.user_id !== (await supabaseClient.auth.getUser()).data.user?.id) {
            return NextResponse.json(
                { error: 'Access denied' },
                { status: 403, headers: corsHeaders }
            );
        }

        return NextResponse.json({ knowledge_item: item }, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-items GET:', error);
        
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

// PATCH /api/knowledge-items/[id] - Update a knowledge item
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
        const { id: itemId } = await params;

        if (!itemId) {
            return NextResponse.json(
                { error: 'Knowledge item ID is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        const { title, raw_text } = body;

        // First, get the current item data to check if content changed
        const { data: currentItem, error: fetchError } = await supabaseClient
            .from('knowledge_items')
            .select(`
                id,
                kb_id,
                title,
                raw_text,
                pinecone_vector_ids,
                knowledge_bases!inner(
                    id,
                    dupe_id,
                    dupes!inner(
                        id,
                        user_id
                    )
                )
            `)
            .eq('id', itemId)
            .single();

        if (fetchError || !currentItem) {
            console.error('Error fetching current knowledge item:', fetchError);
            return NextResponse.json(
                { error: 'Knowledge item not found or access denied' },
                { status: 404, headers: corsHeaders }
            );
        }

        // Check if user owns the dupe (access control)
        const user = await supabaseClient.auth.getUser();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((currentItem as any).knowledge_bases?.dupes?.user_id !== user.data.user?.id) {
            return NextResponse.json(
                { error: 'Access denied' },
                { status: 403, headers: corsHeaders }
            );
        }

        // Check if the content (raw_text) has changed
        const contentChanged = raw_text && raw_text !== currentItem.raw_text;
        let pineconeUpdated = false;
        let vectorUpdateError = null;

        if (contentChanged) {
            console.log(`Content changed for item ${itemId}, updating Pinecone vectors`);
            
            try {
                // Get knowledge base details for dupeId
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const kbDetails = await fetchKnowledgeBaseDetails((currentItem as any).kb_id, supabaseClient);
                
                // Delete old vectors from Pinecone if they exist
                if (currentItem.pinecone_vector_ids && Array.isArray(currentItem.pinecone_vector_ids) && currentItem.pinecone_vector_ids.length > 0) {
                    console.log(`Deleting ${currentItem.pinecone_vector_ids.length} old vectors from Pinecone`);
                    
                    const deleteResult = await pineconeService.deleteVectorItem(currentItem.pinecone_vector_ids);
                    
                    if (!deleteResult.success) {
                        console.error('Failed to delete old vectors from Pinecone:', deleteResult.error);
                        vectorUpdateError = `Failed to delete old vectors: ${deleteResult.error}`;
                    }
                }

                // Re-ingest the updated content to Pinecone
                const ingestionResult = await pineconeService.ingestText(
                    kbDetails.dupe_id,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (currentItem as any).kb_id,
                    raw_text,
                    {
                        title: title || currentItem.title,
                        fileType: 'text/plain'
                    }
                );

                if (ingestionResult.success) {
                    // Update the item with new vector IDs
                    const { error: vectorUpdateError } = await supabaseClient
                        .from('knowledge_items')
                        .update({
                            pinecone_vector_ids: ingestionResult.data?.vectorIds || [],
                            processing_status: 'completed',
                            processed_at: new Date().toISOString()
                        })
                        .eq('id', itemId);

                    if (vectorUpdateError) {
                        console.error('Error updating vector IDs:', vectorUpdateError);
                    } else {
                        pineconeUpdated = true;
                        console.log(`Successfully updated Pinecone vectors for item ${itemId}`);
                    }
                } else {
                    console.error('Failed to ingest updated content to Pinecone:', ingestionResult.error);
                    vectorUpdateError = `Failed to create new vectors: ${ingestionResult.error}`;
                }

            } catch (error) {
                console.error('Error updating Pinecone vectors:', error);
                vectorUpdateError = error instanceof Error ? error.message : 'Unknown vector update error';
            }
        }

        // Update the knowledge item in Supabase
        const { data: updatedItem, error } = await supabaseClient
            .rpc('update_knowledge_item', {
                p_item_id: itemId,
                p_raw_text: raw_text || null,
                p_metadata: title ? { title } : null
            });

        if (error) {
            console.error('Error updating knowledge item:', error);
            return NextResponse.json(
                { error: 'Failed to update knowledge item' },
                { status: 500, headers: corsHeaders }
            );
        }

        // Return success with vector update status
        const response = {
            knowledge_item: updatedItem,
            pineconeUpdated: contentChanged ? pineconeUpdated : null,
            vectorUpdateError: vectorUpdateError
        };

        if (vectorUpdateError) {
            console.warn('Knowledge item updated in Supabase but vector update failed:', vectorUpdateError);
        }

        return NextResponse.json(response, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-items PATCH:', error);
        
        let errorMessage = 'An unexpected server error occurred.';
        let statusCode = 500;
        
        if (error instanceof Error) {
            errorMessage = error.message;
            if (error.message.includes('not authenticated')) {
                statusCode = 401;
            } else if (error.message.includes('no_write_permission')) {
                statusCode = 403;
            }
        }
        
        return NextResponse.json(
            { error: errorMessage }, 
            { status: statusCode, headers: corsHeaders }
        );
    }
}

// DELETE /api/knowledge-items/[id] - Delete a knowledge item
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
        const { id: itemId } = await params;

        if (!itemId) {
            return NextResponse.json(
                { error: 'Knowledge item ID is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        // First, get the knowledge item details including Pinecone vector IDs
        const { data: item, error: fetchError } = await supabaseClient
            .from('knowledge_items')
            .select(`
                id,
                kb_id,
                pinecone_vector_ids,
                knowledge_bases!inner(
                    id,
                    name,
                    dupe_id,
                    dupes!inner(
                        id,
                        user_id
                    )
                )
            `)
            .eq('id', itemId)
            .single();

        if (fetchError || !item) {
            console.error('Error fetching knowledge item for deletion:', fetchError);
            return NextResponse.json(
                { error: 'Knowledge item not found or access denied' },
                { status: 404, headers: corsHeaders }
            );
        }

        // Check if user owns the dupe (access control)
        const user = await supabaseClient.auth.getUser();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((item as any).knowledge_bases?.dupes?.user_id !== user.data.user?.id) {
            return NextResponse.json(
                { error: 'Access denied' },
                { status: 403, headers: corsHeaders }
            );
        }

        // Delete vectors from Pinecone first (if they exist)
        let pineconeDeleted = true;
        if (item.pinecone_vector_ids && Array.isArray(item.pinecone_vector_ids) && item.pinecone_vector_ids.length > 0) {
            console.log(`Deleting ${item.pinecone_vector_ids.length} vectors from Pinecone for item ${itemId}`);
            
            const pineconeResult = await pineconeService.deleteVectorItem(item.pinecone_vector_ids);
            
            if (!pineconeResult.success) {
                console.error('Failed to delete vectors from Pinecone:', pineconeResult.error);
                pineconeDeleted = false;
                // Log but don't fail the entire operation - Supabase deletion is more critical
                console.warn('Proceeding with Supabase deletion despite Pinecone error');
            }
        } else {
            console.log(`No Pinecone vectors found for item ${itemId}, skipping vector deletion`);
        }

        // Then delete from Supabase using the RPC function
        const { error: deleteError } = await supabaseClient
            .rpc('delete_knowledge_item', {
                p_item_id: itemId
            });

        if (deleteError) {
            console.error('Error deleting knowledge item from Supabase:', deleteError);
            return NextResponse.json(
                { error: 'Failed to delete knowledge item' },
                { status: 500, headers: corsHeaders }
            );
        }

        console.log(`Successfully deleted knowledge item ${itemId}`);
        return NextResponse.json({ 
            success: true,
            pineconeDeleted,
            vectorsDeleted: item.pinecone_vector_ids?.length || 0
        }, { headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in knowledge-items DELETE:', error);
        
        let errorMessage = 'An unexpected server error occurred.';
        let statusCode = 500;
        
        if (error instanceof Error) {
            errorMessage = error.message;
            if (error.message.includes('not authenticated')) {
                statusCode = 401;
            } else if (error.message.includes('no_write_permission')) {
                statusCode = 403;
            }
        }
        
        return NextResponse.json(
            { error: errorMessage }, 
            { status: statusCode, headers: corsHeaders }
        );
    }
}
