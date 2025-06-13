import { NextRequest, NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { fetchKnowledgeBaseDetails, updateKnowledgeBaseWithGraphlitId, createTextKnowledgeItem } from '@/lib/services/supabase';
import { ensureCollection, ingestTextToGraphlit } from '@/lib/services/graphlit';
import { extractAndValidateTextData } from '@/lib/utils/validation';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { ProcessKbResult } from '@/lib/types';

/**
 * This API is used to ingest text into a knowledge base. 
 * 
 * We go through the following steps:
 * 1. Extract the auth token from the POST request sent to our backend calling this function
 * 2. Authenticate the user and get the supabase client
 * 3. Extract the text, the knowledge base IDs (that we are adding the text to), and optional title (passed in the POST body, see interface ValidatedTextData)
 * 4. For each knowledge base, we do the following:
 *    a. Ensure that the Graphlit collection associated with the knowledge base exists. If it does not exist, we create it and update our DB
 *    b. Ingest the text into the Graphlit collection (Ingest = store + embeddings + re-ranking / the full workflow)
 *    c. Create a knowledge item in Supabase with the text stored in the raw_text column
 * 5. Return a successful response if successful and otherwise catch/return errors
 */

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * /api/ingest-text-to-kbs
 * METHOD: POST
 * BODY {
 *  text: string,
 *  kb_ids: string[],
 *  title?: string (optional)
 * }
 */
export async function POST(req: NextRequest) {
    try {
        // Authentication
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const { supabaseClient } = await authenticateUserAndGetClient(authToken);

        // Extract and validate data received from body of API
        const { text, kb_ids, title } = await extractAndValidateTextData(req);

        // Process each knowledge base
        const results: ProcessKbResult[] = [];
        for (const kb_id of kb_ids) {
            const result = await processSingleKnowledgeBaseText(kb_id, text, title, supabaseClient);
            results.push(result);
        }

        return NextResponse.json({ results }, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        return handleApiError(error, 'ingest-text-to-kbs');
    }
}

// Main processing logic for a single knowledge base with text content
async function processSingleKnowledgeBaseText(
    kb_id: string, 
    text: string, 
    title: string | undefined, 
    supabaseClient: SupabaseClient
): Promise<ProcessKbResult> {
    try {
        const displayTitle = title || 'Untitled Text';
        console.log(`Processing KB: ${kb_id}, Text: ${displayTitle}`);
        
        // 1. Fetch KB details
        const kbData = await fetchKnowledgeBaseDetails(kb_id, supabaseClient);
        
        // 2. Ensure Graphlit collection exists
        const finalGraphlitCollectionId = await ensureCollection(
            `kb_${kb_id}`,
            kbData.graphlit_collection_id || undefined
        );

        // 3. Update KB with collection ID if it changed
        if (finalGraphlitCollectionId !== kbData.graphlit_collection_id) {
            await updateKnowledgeBaseWithGraphlitId(kb_id, finalGraphlitCollectionId, supabaseClient);
        }

        // 4. Ingest text to Graphlit
        const graphlitContentId = await ingestTextToGraphlit(
            text,
            title,
            finalGraphlitCollectionId
        );

        // 5. Create knowledge item in database with text stored in raw_text column
        await createTextKnowledgeItem(
            kb_id,
            text,
            title,
            graphlitContentId,
            supabaseClient
        );

        console.log(`Successfully completed text processing for KB: ${kb_id}`);
        return {
            kb_id,
            success: true,
            graphlit_content_id: graphlitContentId,
            knowledge_item_uri: `graphlit:${graphlitContentId}`
        };
    } catch (error: unknown) {
        let errorMessage = 'An unexpected error occurred while processing this knowledge base.';
        if (error instanceof Error) {
            errorMessage = error.message;
        } else if (typeof error === 'string') {
            errorMessage = error;
        }
        console.error(`Processing error for KB ${kb_id}:`, errorMessage);
        return { kb_id, success: false, error: `Error processing KB ${kb_id}: ${errorMessage}` };
    }
} 