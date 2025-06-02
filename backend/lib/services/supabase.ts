import { createClient, SupabaseClient, SupabaseClientOptions } from '@supabase/supabase-js';
import { KnowledgeBaseData } from '@/lib/types/api';

// Supabase client creation
export const createSupabaseClient = (authToken?: string, options?: SupabaseClientOptions<"public">) => {
    const clientOptions: SupabaseClientOptions<"public"> = {
        global: {
            headers: {
                Authorization: authToken || `Bearer ${process.env.SUPABASE_ANON_KEY!}`,
            },
        },
        ...options
    };

    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_ANON_KEY!,
        clientOptions
    );
};

// Create admin client for backend operations
export const createSupabaseAdminClient = () => {
    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
};

// Helper to check if we're using service role (admin privileges)
function isAdminClient(): boolean {
    return process.env.SUPABASE_SERVICE_ROLE_KEY !== undefined;
}

/**
 * Fetch knowledge base details
 */
export async function fetchKnowledgeBaseDetails(
    kb_id: string, 
    supabaseClient: SupabaseClient
): Promise<KnowledgeBaseData> {
    const { data: kbData, error: kbError } = await supabaseClient
        .from('knowledge_bases')
        .select('id, name, graphlit_collection_id, dupe_id')
        .eq('id', kb_id)
        .single();

    if (kbError || !kbData) {
        console.error(`KB ${kb_id} not found:`, kbError);
        throw new Error(`KB ${kb_id} not found or access denied. ${kbError?.message}`);
    }
    return kbData as KnowledgeBaseData;
}

/**
 * Update knowledge base with Graphlit collection ID
 */
export async function updateKnowledgeBaseWithGraphlitId(
    kb_id: string,
    graphlitCollectionId: string,
    supabaseClient: SupabaseClient
): Promise<void> {
    // Try using RPC first, but if it fails with ownership error and we have admin privileges,
    // fall back to direct table update
    try {
        const { error: updateKbError } = await supabaseClient.rpc('update_knowledge_base_with_graphlit_id', {
            p_kb_id: kb_id,
            p_graphlit_collection_id: graphlitCollectionId
        });
        
        if (updateKbError) {
            // If it's an ownership error and we have admin privileges, try direct update
            if (updateKbError.message?.includes('not_kb_owner') && isAdminClient()) {
                console.log('RPC ownership check failed, using direct update with admin privileges');
                return await updateKbWithDirectQuery(kb_id, graphlitCollectionId, supabaseClient);
            }
            
            console.error(`Error updating KB ${kb_id} with Graphlit collection ID:`, updateKbError);
            throw new Error(`Failed to update KB with Graphlit ID. ${updateKbError.message}`);
        }
    } catch (error) {
        // If RPC fails and we have admin privileges, try direct update
        if (isAdminClient()) {
            console.log('RPC failed, using direct update with admin privileges');
            return await updateKbWithDirectQuery(kb_id, graphlitCollectionId, supabaseClient);
        }
        throw error;
    }
}

// Direct table update for admin privileges (bypasses RLS and RPC ownership checks)
async function updateKbWithDirectQuery(
    kb_id: string, 
    graphlitCollectionId: string, 
    supabaseClient: SupabaseClient
): Promise<void> {
    const { error: directUpdateError } = await supabaseClient
        .from('knowledge_bases')
        .update({ 
            graphlit_collection_id: graphlitCollectionId
        })
        .eq('id', kb_id);

    if (directUpdateError) {
        console.error(`Direct update failed for KB ${kb_id}:`, directUpdateError);
        throw new Error(`Failed to update KB with direct query. ${directUpdateError.message}`);
    }
}

/**
 * Create knowledge item in Supabase database
 */
export async function createKnowledgeItem(
    kb_id: string,
    fileUriToIngest: string,
    originalFileName: string,
    sanitizedFileName: string,
    fileType: string | null,
    fileSize: number,
    storageFilePath: string,
    graphlitContentId: string,
    supabaseClient: SupabaseClient,
    sourceType = 'file_upload'
): Promise<void> {
    // Try RPC first, fallback to direct insert if ownership issues with admin privileges
    try {
        const { error: createItemError } = await supabaseClient.rpc('create_knowledge_item', {
            p_kb_id: kb_id,
            p_source_type: sourceType,
            p_source_ref: fileUriToIngest,
            p_raw_text: `File: ${originalFileName}`, // Provide actual text since it cannot be null
            p_metadata: {
                original_filename: originalFileName,
                sanitized_filename: sanitizedFileName,
                mime_type: fileType,
                size: fileSize,
                storage_path: storageFilePath
            },
            p_graphlit_content_id: graphlitContentId
        });

        if (createItemError) {
            // If it's an ownership error and we have admin privileges, try direct insert
            if (createItemError.message?.includes('not_kb_owner') && isAdminClient()) {
                console.log('RPC ownership check failed, using direct insert with admin privileges');
                return await createKnowledgeItemDirectly(
                    kb_id, fileUriToIngest, originalFileName, sanitizedFileName, 
                    fileType, fileSize, storageFilePath, graphlitContentId, 
                    supabaseClient, sourceType
                );
            }
            
            console.error(`Error creating knowledge item for KB ${kb_id}:`, createItemError);
            throw new Error(`Failed to create knowledge item. ${createItemError.message}`);
        }
    } catch (error) {
        // If RPC fails and we have admin privileges, try direct insert
        if (isAdminClient()) {
            console.log('RPC failed, using direct insert with admin privileges');
            return await createKnowledgeItemDirectly(
                kb_id, fileUriToIngest, originalFileName, sanitizedFileName, 
                fileType, fileSize, storageFilePath, graphlitContentId, 
                supabaseClient, sourceType
            );
        }
        throw error;
    }
}

// Direct table insert for admin privileges (bypasses RLS and RPC ownership checks)
// Only should be used for testing purposes when we want to use the Service Key Role directly
async function createKnowledgeItemDirectly(
    kb_id: string,
    fileUriToIngest: string,
    originalFileName: string,
    sanitizedFileName: string,
    fileType: string | null,
    fileSize: number,
    storageFilePath: string,
    graphlitContentId: string,
    supabaseClient: SupabaseClient,
    sourceType: string
): Promise<void> {
    const { error: directInsertError } = await supabaseClient
        .from('knowledge_items')
        .insert({
            kb_id: kb_id,
            source_type: sourceType,
            source_ref: fileUriToIngest,
            raw_text: `File: ${originalFileName}`, // Cannot be null, provide a description
            metadata: {
                original_filename: originalFileName,
                sanitized_filename: sanitizedFileName,
                mime_type: fileType,
                size: fileSize,
                storage_path: storageFilePath
            },
            graphlit_content_id: graphlitContentId
        });

    if (directInsertError) {
        console.error(`Direct insert failed for knowledge item in KB ${kb_id}:`, directInsertError);
        throw new Error(`Failed to create knowledge item with direct insert. ${directInsertError.message}`);
    }
} 