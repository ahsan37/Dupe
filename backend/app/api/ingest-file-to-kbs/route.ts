import { NextRequest, NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { fetchKnowledgeBaseDetails, updateKnowledgeBaseWithGraphlitId, createKnowledgeItem } from '@/lib/services/supabase';
import { ensureCollection, ingestFileToGraphlit } from '@/lib/services/graphlit';
import { uploadFileToStorage } from '@/lib/services/storage';
import { extractAndValidateFormData } from '@/lib/utils/validation';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { ProcessKbResult } from '@/lib/types/api';

/**
 * This API is used to ingest a file into a knowledge base. 
 * 
 * We go through the following steps:
 * 1. Extract the auth token from the POST request sent to our backend calling this function
 * 2. Authenticate the user and get the supabase client
 * 2. Extract the file URI, the knowledge base IDs (that we are adding the file to), and the sanitized file name (passed in the POST body, see interface ValidatedFormData)
 * 3. For each knowledge base, we do the following:
 *    a. Ensure that the Graphlit collection associated with the knowledge base exists. If it does not exist, we create it and update our DB
 *    b. Upload the file to Supabase Storage
 *    c. Ingest the file into the Graphlit collection (Ingest = store + embeddings + re-ranking / the full workflow)
 *    d. Create a knowledge item in Supabase
 * 4. Return a successful response if successful and otherwise catch/return errors
 */

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * /api/ingest-file-to-kbs
 * METHOD: POST
 * BODY {
 *  file: File,
 *  kb_ids: string[]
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

        // Extract and validate data received from body of API + create sanitizedFileName
        const { file, kb_ids, sanitizedFileName } = await extractAndValidateFormData(req);

        // Process each knowledge base
        const results: ProcessKbResult[] = [];
        for (const kb_id of kb_ids) {
            const result = await processSingleKnowledgeBase(kb_id, file, sanitizedFileName, supabaseClient);
            results.push(result);
        }

        return NextResponse.json({ results }, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in ingest-file-to-kbs:', error);
        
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

// Main processing logic for a single knowledge base
async function processSingleKnowledgeBase(
    kb_id: string,
    file: File,
    sanitizedFileName: string,
    supabaseClient: SupabaseClient
): Promise<ProcessKbResult> {
    try {
        console.log(`Processing KB: ${kb_id}, File: ${file.name}`);
        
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

        // 4. Upload file to storage
        const storageFilePath = await uploadFileToStorage(kb_id, sanitizedFileName, file, supabaseClient);
        
        // 5. Ingest file to Graphlit
        const graphlitContentId = await ingestFileToGraphlit(
            file,
            sanitizedFileName,
            finalGraphlitCollectionId
        );

        // 6. Create knowledge item in database
        await createKnowledgeItem(
            kb_id,
            `graphlit:${graphlitContentId}`,
            file.name,
            sanitizedFileName,
            file.type,
            file.size,
            storageFilePath,
            graphlitContentId,
            supabaseClient
        );

        console.log(`Successfully completed processing for KB: ${kb_id}`);
        return {
            kb_id,
            success: true,
            graphlit_content_id: graphlitContentId,
            knowledge_item_uri: `graphlit:${graphlitContentId}`,
            storage_path: storageFilePath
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