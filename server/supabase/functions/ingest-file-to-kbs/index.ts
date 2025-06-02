import { graphlit } from '../_shared/graphlit.ts';
import { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders, handleOptionsRequest } from '../_shared/cors.ts';
// import { authenticateUserAndGetClient } from '../_shared/auth-utils.ts'; // TEMPORARILY NOT INCLUDED
import { createSupabaseClient } from '../_shared/supabase-client.ts'; // Comment out or remove this line
import { KnowledgeBaseData, fetchKnowledgeBaseDetails, ensureGraphlitCollectionAndUpdateKb } from '../_shared/kb-crud-utils.ts';

// Interfaces specific to this function or that might become more generic later
interface ValidatedFormData {
    file: File;
    kb_ids: string[];
    sanitizedFileName: string;
}

interface ProcessKbResult {
    kb_id: string;
    success: boolean;
    error?: string;
    graphlit_content_id?: string;
    knowledge_item_uri?: string;
    storage_path?: string;
}

/**
 * This edge function is used to ingest a file into a knowledge base. 
 * 
 * We go through the following steps:
 * 1. Authenticate the user and get the supabase client
 * 2. Extract the file URI, the knowledge base IDs (that we are adding the file to), and the sanitized file name
 * 3. For each knowledge base, we do the following:
 *    a. Ensure that the Graphlit collection associated with the knowledge base exists. If it does not exist, we create it and update our DB
 *    b. Upload the file to Supabase Storage
 *    c. Ingest the file into the Graphlit collection (Ingest = store + embeddings + re-ranking / the full workflow)
 *    d. Create a knowledge item in Supabase
 * 4. Return a successful response if successful and otherwise catch/return errors
 */
Deno.serve(async (req) => {
    const optionsResponse = handleOptionsRequest(req);
    if (optionsResponse) {
        return optionsResponse;
    }

    try {
        // ---- TEMPORARY AUTHENTICATION ----
        //const { supabaseClient } = await authenticateUserAndGetClient(req); // Original line restored
        const supabaseClient = createSupabaseClient(req); // Temporary line commented out/removed
        // ---- END TEMPORARY ----

        const { file, kb_ids, sanitizedFileName } = await extractAndValidateFormData(req);

        const results: ProcessKbResult[] = [];
        for (const kb_id of kb_ids) {
            const result = await processSingleKnowledgeBase(kb_id, file, sanitizedFileName, supabaseClient);
            results.push(result);
        }

        return new Response(JSON.stringify({ results }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error: unknown) {
        if (error instanceof Response) { // If error is already a Response, return it
            return error;
        }
        let errorMessage = 'An unexpected server error occurred.';
        if (error instanceof Error) {
            errorMessage = error.message;
        }
        console.error('General error in ingest-file-to-kbs function:', errorMessage);
        return new Response(JSON.stringify({ error: errorMessage }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
});


// Helper to extract and validate form data
async function extractAndValidateFormData(req: Request): Promise<ValidatedFormData> {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const kbIdsString = formData.get('kb_ids') as string | null;

    if (!file) {
        throw new Response(JSON.stringify({ error: 'File not provided' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

    if (!kbIdsString) {
        throw new Response(JSON.stringify({ error: 'kb_ids not provided' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

    let kb_ids: string[];
    try {
        kb_ids = JSON.parse(kbIdsString);
        if (!Array.isArray(kb_ids) || kb_ids.some(id => typeof id !== 'string' || id.trim() === '')) {
            throw new Error('kb_ids must be a non-empty array of strings.');
        }
    } catch (e: unknown) {
        let errorMessage = 'Invalid kb_ids format. Must be a JSON array of non-empty strings.';
        if (e instanceof Error) {
            errorMessage = e.message;
        }
        console.error('Invalid kb_ids format:', errorMessage);
        throw new Response(JSON.stringify({ error: errorMessage }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
    const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    return { file, kb_ids, sanitizedFileName };
}

// Helper to upload file to Supabase Storage
async function uploadFileToStorage(
    kb_id: string,
    sanitizedFileName: string,
    file: File,
    supabaseClient: SupabaseClient
): Promise<string> {
    const storageFilePath = `kb_files/${kb_id}/${sanitizedFileName}`;
    const fileBuffer = await file.arrayBuffer();
    const { error: uploadError } = await supabaseClient.storage
        .from(Deno.env.get('FILE_UPLOAD_BUCKET_NAME')!)
        .upload(storageFilePath, fileBuffer, {
            cacheControl: '3600',
            upsert: true,
            contentType: file.type || 'application/octet-stream',
        });

    if (uploadError) {
        console.error(`Error uploading file to Supabase Storage for KB ${kb_id} at ${storageFilePath}:`, uploadError);
        throw new Error(`Storage upload failed. ${uploadError.message}`);
    }
    return storageFilePath;
}

// Helper to get public URL of the stored file
function getPublicUrlForFile(storageFilePath: string, supabaseClient: SupabaseClient): string {
    const { data: publicUrlData } = supabaseClient.storage
        .from(Deno.env.get('FILE_UPLOAD_BUCKET_NAME')!)
        .getPublicUrl(storageFilePath);

    if (!publicUrlData || !publicUrlData.publicUrl) {
        console.error(`Error getting public URL for ${storageFilePath}`);
        throw new Error('Failed to get public URL for stored file.');
    }
    return publicUrlData.publicUrl;
}

// Helper to ingest URI into Graphlit
async function ingestUriToGraphlit(
    fileUriToIngest: string,
    sanitizedFileName: string,
    graphlitCollectionId: string,
    fileType: string | null
): Promise<string> {
    const ingestResponse = await graphlit.ingestUri({
        uri: fileUriToIngest,
        name: sanitizedFileName,
        collections: [{ id: graphlitCollectionId }],
        isSynchronous: false,
        mimeType: fileType || undefined
    });

    if (!ingestResponse?.ingestUri?.id) {
        console.error(`Error ingesting URI to Graphlit. URI: ${fileUriToIngest}. Response:`, ingestResponse);
        throw new Error('Graphlit ingestion failed.');
    }
    return ingestResponse.ingestUri.id;
}

// Helper to create knowledge item in Supabase (we could generalize this into a shared function later maybe)
async function createKnowledgeItemInSupabase(
    kb_id: string,
    fileUriToIngest: string,
    originalFileName: string,
    sanitizedFileName: string,
    fileType: string | null,
    fileSize: number,
    storageFilePath: string,
    graphlitContentId: string,
    supabaseClient: SupabaseClient
): Promise<void> {
    const { error: createItemError } = await supabaseClient.rpc('create_knowledge_item', {
        p_kb_id: kb_id,
        p_source_type: 'file_upload',
        p_source_ref: fileUriToIngest,
        p_raw_text: null,
        p_metadata: {
            original_filename: originalFileName,
            sanitized_filename: sanitizedFileName,
            mime_type: fileType,
            size: fileSize,
        },
        p_file_key: storageFilePath,
        p_graphlit_content_id: graphlitContentId
    });

    if (createItemError) {
        console.error(`Error creating knowledge item for KB ${kb_id} via RPC:`, createItemError);
        throw new Error(`Failed to create knowledge item. ${createItemError.message}`);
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
        const kbData: KnowledgeBaseData = await fetchKnowledgeBaseDetails(kb_id, supabaseClient);
        
        const finalGraphlitCollectionId = await ensureGraphlitCollectionAndUpdateKb(
            kb_id,
            kbData.graphlit_collection_id,
            supabaseClient
        );

        const storageFilePath = await uploadFileToStorage(kb_id, sanitizedFileName, file, supabaseClient);
        const fileUriToIngest = getPublicUrlForFile(storageFilePath, supabaseClient);
        
        const graphlitContentId = await ingestUriToGraphlit(
            fileUriToIngest,
            sanitizedFileName,
            finalGraphlitCollectionId,
            file.type
        );

        await createKnowledgeItemInSupabase(
            kb_id,
            fileUriToIngest,
            file.name,
            sanitizedFileName,
            file.type,
            file.size,
            storageFilePath,
            graphlitContentId,
            supabaseClient
        );

        return {
            kb_id,
            success: true,
            graphlit_content_id: graphlitContentId,
            knowledge_item_uri: fileUriToIngest,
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
