import { createClient, SupabaseClient, SupabaseClientOptions } from '@supabase/supabase-js';
import { KnowledgeBaseData } from '@/lib/types';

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

// Type for shared knowledge base access query result
interface SharedKnowledgeBaseAccess {
    kb_id: string;
    knowledge_bases: {
        id: string;
        name: string;
        graphlit_collection_id: string | null;
        dupe_id: string;
    } | {
        id: string;
        name: string;
        graphlit_collection_id: string | null;
        dupe_id: string;
    }[];
}

// Simple in-memory cache for knowledge base access
const accessCache = new Map<string, { 
  result: { accessible: KnowledgeBaseData[]; inaccessible: string[] }; 
  timestamp: number; 
  ttl: number;
}>();

const ACCESS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache

/**
 * Fetch knowledge base details
 */
export async function fetchKnowledgeBaseDetails(
    kb_id: string, 
    supabaseClient: SupabaseClient
): Promise<KnowledgeBaseData> {
    const { data: kbData, error: kbError } = await supabaseClient
        .from('knowledge_bases')
        .select('id, name, dupe_id')
        .eq('id', kb_id)
        .single();

    if (kbError || !kbData) {
        console.error(`KB ${kb_id} not found:`, kbError);
        throw new Error(`KB ${kb_id} not found or access denied. ${kbError?.message}`);
    }
    return kbData as KnowledgeBaseData;
}

/**
 * Fetch dupe details by dupe_id
 */
export async function getDupeDetails(
    dupe_id: string,
    supabaseClient: SupabaseClient
): Promise<{ id: string; display_name: string; } | null> {
    if (!dupe_id) return null;

    const { data: dupeData, error: dupeError } = await supabaseClient
        .from('dupes')
        .select('id, display_name')
        .eq('id', dupe_id)
        .single();

    if (dupeError || !dupeData) {
        console.error(`Dupe ${dupe_id} not found:`, dupeError);
        // We don't throw an error here, as it's not critical for the query to fail
        // if the dupe name can't be fetched.
        return null;
    }
    return dupeData;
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
 * Updated to work with new schema: no raw_text, includes storage_path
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
            p_storage_path: storageFilePath,
            p_metadata: {
                original_filename: originalFileName,
                sanitized_filename: sanitizedFileName,
                mime_type: fileType,
                size: fileSize,
            },
            p_graphlit_content_id: graphlitContentId
        });

        if (createItemError) {
            // If it's an ownership error and we have admin privileges, try direct insert
            if (createItemError.message?.includes('no_write_permission') && isAdminClient()) {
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
            storage_path: storageFilePath,
            metadata: {
                original_filename: originalFileName,
                sanitized_filename: sanitizedFileName,
                mime_type: fileType,
                size: fileSize,
            },
            graphlit_content_id: graphlitContentId
        });

    if (directInsertError) {
        console.error(`Direct insert failed for knowledge item in KB ${kb_id}:`, directInsertError);
        throw new Error(`Failed to create knowledge item with direct insert. ${directInsertError.message}`);
    }
}

/**
 * Create knowledge item in Supabase database for text content
 * Uses the updated schema with title and raw_text columns
 */
export async function createTextKnowledgeItem(
    kb_id: string,
    text: string,
    title: string | undefined,
    graphlitContentId: string,
    supabaseClient: SupabaseClient,
    sourceType = 'text_note'
): Promise<void> {
    // Try RPC first, fallback to direct insert if ownership issues with admin privileges
    try {
        const { error: createItemError } = await supabaseClient.rpc('create_knowledge_item', {
            p_kb_id: kb_id,
            p_source_type: sourceType,
            p_source_ref: `graphlit:${graphlitContentId}`,
            p_storage_path: null, // No storage path for text
            p_metadata: {
                text_length: text.length,
                created_via: 'api'
            },
            p_graphlit_content_id: graphlitContentId,
            p_title: title,
            p_raw_text: text
        });

        if (createItemError) {
            // If it's an ownership error and we have admin privileges, try direct insert
            if (createItemError.message?.includes('no_write_permission') && isAdminClient()) {
                console.log('RPC ownership check failed, using direct insert with admin privileges');
                return await createTextKnowledgeItemDirectly(
                    kb_id, text, title, graphlitContentId, supabaseClient, sourceType
                );
            }
            
            console.error(`Error creating text knowledge item for KB ${kb_id}:`, createItemError);
            throw new Error(`Failed to create text knowledge item. ${createItemError.message}`);
        }
    } catch (error) {
        // If RPC fails and we have admin privileges, try direct insert
        if (isAdminClient()) {
            console.log('RPC failed, using direct insert with admin privileges');
            return await createTextKnowledgeItemDirectly(
                kb_id, text, title, graphlitContentId, supabaseClient, sourceType
            );
        }
        throw error;
    }
}

// Direct table insert for admin privileges for text content
async function createTextKnowledgeItemDirectly(
    kb_id: string,
    text: string,
    title: string | undefined,
    graphlitContentId: string,
    supabaseClient: SupabaseClient,
    sourceType: string
): Promise<void> {
    const { error: directInsertError } = await supabaseClient
        .from('knowledge_items')
        .insert({
            kb_id: kb_id,
            source_type: sourceType,
            source_ref: `graphlit:${graphlitContentId}`,
            storage_path: null,
            metadata: {
                text_length: text.length,
                created_via: 'api'
            },
            graphlit_content_id: graphlitContentId,
            title: title,
            raw_text: text
        });

    if (directInsertError) {
        console.error(`Direct insert failed for text knowledge item in KB ${kb_id}:`, directInsertError);
        throw new Error(`Failed to create text knowledge item with direct insert. ${directInsertError.message}`);
    }
}

/**
 * Check which knowledge bases the user has access to and return their details
 * Returns both owned and shared knowledge bases
 * When using service role (admin), returns all requested KBs
 */
export async function getAccessibleKnowledgeBases(
    kb_ids: string[],
    supabaseClient: SupabaseClient
): Promise<{
    accessible: KnowledgeBaseData[];
    inaccessible: string[];
}> {
    if (kb_ids.length === 0) {
        return { accessible: [], inaccessible: [] };
    }

    const user = (await supabaseClient.auth.getUser()).data.user;
    
    // Check if we're using admin privileges (service role key)
    const isAdmin = !user && isAdminClient();
    
    // Create cache key
    const cacheKey = `${user?.id || 'admin'}-${kb_ids.sort().join(',')}`;
    const cached = accessCache.get(cacheKey);
    
    // Return cached result if valid
    if (cached && Date.now() - cached.timestamp < cached.ttl) {
        console.log(`Using cached access result for ${kb_ids.length} KBs`);
        return cached.result;
    }
    
    if (isAdmin) {
        console.log('Using admin privileges - accessing all requested knowledge bases');
        // With admin privileges, get all requested KBs directly
        const { data: allKbs, error: adminError } = await supabaseClient
            .from('knowledge_bases')
            .select('id, name, graphlit_collection_id, dupe_id')
            .in('id', kb_ids);

        if (adminError) {
            console.error('Error fetching knowledge bases with admin privileges:', adminError);
            throw new Error(`Failed to fetch knowledge bases: ${adminError.message}`);
        }

        const accessible = (allKbs || []) as KnowledgeBaseData[];
        const accessibleIds = new Set(accessible.map(kb => kb.id));
        const inaccessible = kb_ids.filter(id => !accessibleIds.has(id));

        const result = { accessible, inaccessible };
        
        // Cache admin results for shorter time
        accessCache.set(cacheKey, {
            result,
            timestamp: Date.now(),
            ttl: 2 * 60 * 1000 // 2 minutes for admin
        });

        return result;
    }

    // Regular user authentication required
    if (!user?.id) {
        throw new Error('User not authenticated');
    }

    console.log(`🔍 [DEBUG] getAccessibleKnowledgeBases called for user ${user.id} with KB IDs:`, kb_ids);

    // Get knowledge bases the user owns
    const { data: ownedKbs, error: ownedError } = await supabaseClient
        .from('knowledge_bases')
        .select(`
            id,
            name,
            graphlit_collection_id,
            dupe_id,
            dupes!inner(user_id)
        `)
        .in('id', kb_ids)
        .eq('dupes.user_id', user.id);

    console.log(`🔍 [DEBUG] Owned KBs query result:`, { ownedKbs: ownedKbs?.map(kb => kb.id), error: ownedError });

    if (ownedError) {
        console.error('Error fetching owned knowledge bases:', ownedError);
    }

    // Get knowledge bases shared with the user
    console.log(`🔍 [DEBUG] Querying shared KBs for user ${user.id} in KB IDs:`, kb_ids);
    
    const { data: sharedKbs, error: sharedError } = await supabaseClient
        .from('knowledge_base_access')
        .select(`
            kb_id,
            knowledge_bases!inner(
                id,
                name,
                graphlit_collection_id,
                dupe_id
            )
        `)
        .in('kb_id', kb_ids)
        .eq('grantee_user_id', user.id);

    console.log(`🔍 [DEBUG] Shared KBs query result:`, { 
        sharedKbs: sharedKbs?.map(kb => ({ kb_id: kb.kb_id, name: kb.knowledge_bases?.[0]?.name })), 
        error: sharedError,
        query: `grantee_user_id = ${user.id}, kb_ids IN [${kb_ids.join(', ')}]`,
        rawSharedKbs: sharedKbs
    });

    if (sharedError) {
        console.error('Error fetching shared knowledge bases:', sharedError);
    }

    // Combine owned and shared knowledge bases
    const accessible: KnowledgeBaseData[] = [];
    const accessibleIds = new Set<string>();

    // Add owned KBs
    if (ownedKbs) {
        for (const kb of ownedKbs) {
            accessible.push({
                id: kb.id,
                name: kb.name,
                graphlit_collection_id: kb.graphlit_collection_id,
                dupe_id: kb.dupe_id
            } as KnowledgeBaseData);
            accessibleIds.add(kb.id);
        }
    }

    // Add shared KBs (avoid duplicates)
    if (sharedKbs) {
        console.log(`🔍 [DEBUG] Processing ${sharedKbs.length} shared KB records`);
        for (const sharedAccess of sharedKbs) {
            console.log(`🔍 [DEBUG] Processing shared access:`, sharedAccess);
            
            // Handle both cases: knowledge_bases as object or array
            const kbData = (sharedAccess as SharedKnowledgeBaseAccess).knowledge_bases;
            console.log(`🔍 [DEBUG] KB data from shared access:`, kbData);
            
            // If it's an array, get the first element; if it's an object, use it directly
            const kb = Array.isArray(kbData) ? kbData[0] : kbData;
            console.log(`🔍 [DEBUG] Extracted KB:`, kb);
            
            if (kb && !accessibleIds.has(kb.id)) {
                console.log(`🔍 [DEBUG] Adding shared KB to accessible:`, kb.id);
                accessible.push(kb as KnowledgeBaseData);
                accessibleIds.add(kb.id);
            } else if (kb) {
                console.log(`🔍 [DEBUG] KB already in accessible list:`, kb.id);
            } else {
                console.log(`🔍 [DEBUG] KB is null/undefined, skipping`);
            }
        }
    }

    // Determine inaccessible KBs
    const inaccessible = kb_ids.filter(id => !accessibleIds.has(id));

    const result = { accessible, inaccessible };
    
    // Cache the result
    accessCache.set(cacheKey, {
        result,
        timestamp: Date.now(),
        ttl: ACCESS_CACHE_TTL
    });

    console.log(`Cached access result for user ${user.id} with ${accessible.length} accessible KBs`);

    return result;
}

/**
 * Get graphlit collection IDs for knowledge bases that have them
 * Filters out KBs without collection IDs
 */
export async function getGraphlitCollectionIds(
    kb_ids: string[],
    supabaseClient: SupabaseClient
): Promise<{
    collectionIds: string[];
    kbsWithoutCollections: string[];
}> {
    const { accessible } = await getAccessibleKnowledgeBases(kb_ids, supabaseClient);
    
    const collectionIds: string[] = [];
    const kbsWithoutCollections: string[] = [];

    for (const kb of accessible) {
        if (kb.graphlit_collection_id) {
            collectionIds.push(kb.graphlit_collection_id);
        } else {
            kbsWithoutCollections.push(kb.id);
        }
    }

    return { collectionIds, kbsWithoutCollections };
} 