import { NextRequest, NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { fetchKnowledgeBaseDetails } from '@/lib/services/supabase';
import { 
    createKnowledgeItemWithStatus, 
    updateKnowledgeItemStatus, 
    updateKnowledgeItemSuccess 
} from '@/lib/services/supabase-pinecone';
import { pineconeVectorService } from '@/lib/services/pinecone-vector-service';
import { extractAndValidateTextData } from '@/lib/utils/validation';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';

interface PineconeIngestionResult {
    kb_id: string;
    success: boolean;
    knowledge_item_id: string;
    processing_status: 'pending' | 'processing' | 'completed' | 'failed';
    error?: string;
}

/**
 * Database-First Pinecone Text Ingestion API
 * 
 * Process:
 * 1. Authenticate user
 * 2. Validate text and knowledge base IDs
 * 3. Save to Supabase immediately with 'pending' status
 * 4. Return success immediately (non-blocking)
 * 5. Process Pinecone in background
 * 6. Update status when complete/failed
 */

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * POST /api/pinecone/ingest-text
 * Body: {
 *   text: string,
 *   kb_ids: string[],
 *   title?: string
 * }
 */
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

        const { text, kb_ids, title } = await extractAndValidateTextData(req);

        console.log(`Database-first Pinecone ingestion starting for ${kb_ids.length} knowledge bases`);

        const results: PineconeIngestionResult[] = [];
        for (const kb_id of kb_ids) {
            const result = await saveTextToDatabaseFirst(kb_id, text, title, supabaseClient);
            results.push(result);
        }

        const successCount = results.filter(r => r.success).length;
        console.log(`Saved ${successCount}/${kb_ids.length} items to database, starting background processing...`);

        return NextResponse.json({
            success: true,
            message: `Saved ${successCount} items successfully. Processing in background...`,
            results,
            processing_note: "Items are being processed in the background. Check status in a few moments."
        }, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        return handleApiError(error, 'pinecone-ingest-text');
    }
}

/**
 * Save text to database first, then start background processing
 */
async function saveTextToDatabaseFirst(
    kb_id: string,
    text: string,
    title: string | undefined,
    supabaseClient: SupabaseClient
): Promise<PineconeIngestionResult> {
    try {
        const displayTitle = title || 'Untitled Text';
        console.log(`📝 Saving to database first: KB ${kb_id}: "${displayTitle}"`);

        // 1. Validate KB exists and user has access
        await fetchKnowledgeBaseDetails(kb_id, supabaseClient);

        // 2. Save to database immediately with 'pending' status
        const knowledgeItem = await createKnowledgeItemWithStatus(
            kb_id,
            text,
            title,
            supabaseClient
        );

        console.log(`Saved to database: KB ${kb_id}, Item ID: ${knowledgeItem.id}`);

        // 3. Start background processing (don't await - fire and forget)
        processInBackground(knowledgeItem.id, kb_id, text, title, supabaseClient)
            .catch(error => {
                console.error(`Background processing failed for item ${knowledgeItem.id}:`, error);
            });

        return {
            kb_id,
            success: true,
            knowledge_item_id: knowledgeItem.id,
            processing_status: 'pending'
        };

    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`❌ Database save failed for KB ${kb_id}:`, errorMessage);
        
        return {
            kb_id,
            success: false,
            knowledge_item_id: '',
            processing_status: 'failed',
            error: errorMessage
        };
    }
}

/**
 * Background processing function - runs after user gets response
 */
async function processInBackground(
    itemId: string,
    kb_id: string,
    text: string,
    title: string | undefined,
    supabaseClient: SupabaseClient
): Promise<void> {
    try {
        console.log(`Starting background processing for item ${itemId}`);

        // Update status to 'processing'
        await updateKnowledgeItemStatus(itemId, 'processing', supabaseClient);

        // Ensure Pinecone index exists
        const indexExists = await pineconeVectorService.pineconeIndexExists(kb_id);
        if (!indexExists) {
            console.log(`🔧 Creating Pinecone index for KB: ${kb_id}`);
            const createResult = await pineconeVectorService.createPineconeIndex(kb_id);
            if (!createResult.success) {
                throw new Error(`Failed to create Pinecone index: ${createResult.error}`);
            }
            // Brief wait for index readiness
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        // Process with Pinecone
        const ingestionResult = await pineconeVectorService.ingestTextToPineconeIndex(
            kb_id,
            text,
            {
                title: title,
                fileType: 'text/plain'
            }
        );

        if (ingestionResult.success) {
            await updateKnowledgeItemSuccess(
                itemId,
                ingestionResult.data?.vectorIds || [],
                {
                    indexName: `kb-${kb_id}`,
                    chunksCount: ingestionResult.data?.chunksProcessed || 0,
                    tokensUsed: ingestionResult.data?.tokensUsed || 0
                },
                supabaseClient
            );
            console.log(`Background processing completed for item ${itemId}: ${ingestionResult.data?.chunksProcessed} chunks, ${ingestionResult.data?.tokensUsed} tokens`);
        } else {
            throw new Error(ingestionResult.error || 'Pinecone ingestion failed');
        }

    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        await updateKnowledgeItemStatus(
            itemId,
            'failed',
            supabaseClient,
            errorMessage
        );
        console.error(`Background processing failed for item ${itemId}:`, errorMessage);
    }
} 