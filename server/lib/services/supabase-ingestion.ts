import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase helper functions for Pinecone status tracking
 */

export interface PineconeKnowledgeItem {
    id: string;
    kb_id: string;
    title?: string;
    raw_text: string;
    processing_status: 'pending' | 'processing' | 'completed' | 'failed';
    pinecone_vector_ids?: string[];
    processed_at?: string;
    metadata?: Record<string, unknown>;
}

/**
 * Create knowledge item with pending status (database-first approach)
 */
export async function createKnowledgeItemWithStatus(
    kb_id: string,
    text: string,
    title: string | undefined,
    supabaseClient: SupabaseClient
): Promise<PineconeKnowledgeItem> {
    const { data: newItem, error } = await supabaseClient
        .from('knowledge_items')
        .insert({
            kb_id: kb_id,
            source_type: 'text_note',
            source_ref: `text_${Date.now()}`,
            title: title,
            raw_text: text,
            processing_status: 'pending',
            metadata: {
                source: 'pinecone_api',
                created_via: 'text_upload',
                text_length: text.length
            }
        })
        .select()
        .single();

    if (error || !newItem) {
        console.error('Error creating knowledge item:', error);
        throw new Error(`Failed to create knowledge item: ${error?.message}`);
    }

    return newItem as PineconeKnowledgeItem;
}

/**
 * Update knowledge item status
 */
export async function updateKnowledgeItemStatus(
    itemId: string,
    status: 'pending' | 'processing' | 'completed' | 'failed',
    supabaseClient: SupabaseClient,
    errorMessage?: string
): Promise<void> {
    const { data: current, error: fetchError } = await supabaseClient
        .from('knowledge_items')
        .select('metadata')
        .eq('id', itemId)
        .single();

    if (fetchError) {
        console.error(`Error fetching current metadata for item ${itemId}:`, fetchError);
        throw new Error(`Failed to fetch current metadata: ${fetchError.message}`);
    }

    let newMetadata = current?.metadata || {};

    if (status === 'failed' && errorMessage) {
        newMetadata = {
            ...newMetadata,
            processing: {
                ...(newMetadata.processing || {}),
                error_message: errorMessage,
                failed_at: new Date().toISOString()
            }
        };
    }

    const updateData: Record<string, unknown> = {
        processing_status: status,
        processed_at: status === 'completed' || status === 'failed' ? new Date().toISOString() : null,
        metadata: newMetadata
    };

    const { error } = await supabaseClient
        .from('knowledge_items')
        .update(updateData)
        .eq('id', itemId);

    if (error) {
        console.error(`Error updating knowledge item ${itemId} status:`, error);
        throw new Error(`Failed to update status: ${error.message}`);
    }
}

/**
 * Update knowledge item with successful Pinecone processing
 */
export async function updateKnowledgeItemSuccess(
    itemId: string,
    vectorIds: string[],
    pineconeMetadata: {
        indexName?: string;
        chunksCount: number;
        tokensUsed: number;
        embeddingModel?: string;
        [key: string]: unknown;
    },
    supabaseClient: SupabaseClient
): Promise<void> {
    const { error } = await supabaseClient
        .from('knowledge_items')
        .update({
            processing_status: 'completed',
            pinecone_vector_ids: vectorIds,
            processed_at: new Date().toISOString(),
            metadata: {
                pinecone: {
                    ...pineconeMetadata,
                    processed_at: new Date().toISOString()
                }
            }
        })
        .eq('id', itemId);

    if (error) {
        console.error(`Error updating knowledge item ${itemId} with success:`, error);
        throw new Error(`Failed to update with success: ${error.message}`);
    }
}

/**
 * Get completed knowledge items for a knowledge base (for querying)
 */
export async function getCompletedKnowledgeItems(
    kb_ids: string[],
    supabaseClient: SupabaseClient
): Promise<PineconeKnowledgeItem[]> {
    const { data: items, error } = await supabaseClient
        .from('knowledge_items')
        .select('*')
        .in('kb_id', kb_ids)
        .eq('processing_status', 'completed');

    if (error) {
        console.error('Error getting completed knowledge items:', error);
        throw new Error(`Failed to get completed items: ${error.message}`);
    }

    return items as PineconeKnowledgeItem[];
}

/**
 * Get knowledge base processing stats
 */
// export async function getKnowledgeBaseStats(
//     kb_id: string,
//     supabaseClient: SupabaseClient
// ): Promise<{
//     total: number;
//     pending: number;
//     processing: number;
//     completed: number;
//     failed: number;
// }> {
//     const { data: stats, error } = await supabaseClient
//         .from('knowledge_items')
//         .select('processing_status')
//         .eq('kb_id', kb_id);

//     if (error) {
//         console.error('Error getting KB stats:', error);
//         throw new Error(`Failed to get stats: ${error.message}`);
//     }

//     const counts = {
//         total: stats.length,
//         pending: 0,
//         processing: 0,
//         completed: 0,
//         failed: 0
//     };

//     stats.forEach(item => {
//         counts[item.processing_status as keyof typeof counts]++;
//     });

//     return counts;
// } 