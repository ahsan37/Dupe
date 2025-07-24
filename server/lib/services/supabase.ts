import type { SupabaseClient } from '@supabase/supabase-js';
import { isAdminClient } from '@/lib/clients/supabase';
import { KnowledgeBaseData } from '@/lib/types';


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
// export async function getDupeDetails(
//     dupe_id: string,
//     supabaseClient: SupabaseClient
// ): Promise<{ id: string; display_name: string; avatar_url?: string; } | null> {
//     if (!dupe_id) return null;

//     const { data: dupeData, error: dupeError } = await supabaseClient
//         .rpc('get_dupe_info', {
//             p_dupe_id: dupe_id
//         });

//     if (dupeError || !dupeData) {
//         console.error(`Dupe ${dupe_id} not found:`, dupeError);
//         // We don't throw an error here, as it's not critical for the query to fail
//         // if the dupe name can't be fetched.
//         return null;
//     }

//     // Map the new column names back to the expected format
//     return {
//         id: dupeData.dupe_id,
//         display_name: dupeData.dupe_display_name,
//         avatar_url: dupeData.dupe_avatar_url
//     };
// }

/**
 * Update knowledge base with Graphlit collection ID
 */

// export async function updateKnowledgeBaseWithGraphlitId(
//     kb_id: string,
//     graphlitCollectionId: string,
//     supabaseClient: SupabaseClient
// ): Promise<void> {
//     // Try using RPC first, but if it fails with ownership error and we have admin privileges,
//     // fall back to direct table update
//     try {
//         const { error: updateKbError } = await supabaseClient.rpc('update_knowledge_base_with_graphlit_id', {
//             p_kb_id: kb_id,
//             p_graphlit_collection_id: graphlitCollectionId
//         });
        
//         if (updateKbError) {
//             // If it's an ownership error and we have admin privileges, try direct update
//             if (updateKbError.message?.includes('not_kb_owner') && isAdminClient()) {
//                 console.log('RPC ownership check failed, using direct update with admin privileges');
//                 return await updateKbWithDirectQuery(kb_id, graphlitCollectionId, supabaseClient);
//             }
            
//             console.error(`Error updating KB ${kb_id} with Graphlit collection ID:`, updateKbError);
//             throw new Error(`Failed to update KB with Graphlit ID. ${updateKbError.message}`);
//         }
//     } catch (error) {
//         // If RPC fails and we have admin privileges, try direct update
//         if (isAdminClient()) {
//             console.log('RPC failed, using direct update with admin privileges');
//             return await updateKbWithDirectQuery(kb_id, graphlitCollectionId, supabaseClient);
//         }
//         throw error;
//     }
// }



// Direct table update for admin privileges (bypasses RLS and RPC ownership checks)
// async function updateKbWithDirectQuery(
//     kb_id: string, 
//     graphlitCollectionId: string, 
//     supabaseClient: SupabaseClient
// ): Promise<void> {
//     const { error: directUpdateError } = await supabaseClient
//         .from('knowledge_bases')
//         .update({ 
//             graphlit_collection_id: graphlitCollectionId
//         })
//         .eq('id', kb_id);

//     if (directUpdateError) {
//         console.error(`Direct update failed for KB ${kb_id}:`, directUpdateError);
//         throw new Error(`Failed to update KB with direct query. ${directUpdateError.message}`);
//     }
// }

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
                // return await createKnowledgeItemDirectly(
                //     kb_id, fileUriToIngest, originalFileName, sanitizedFileName, 
                //     fileType, fileSize, storageFilePath, graphlitContentId, 
                //     supabaseClient, sourceType
                // );
            }
            
            console.error(`Error creating knowledge item for KB ${kb_id}:`, createItemError);
            throw new Error(`Failed to create knowledge item. ${createItemError.message}`);
        }
    } catch (error) {
        // If RPC fails and we have admin privileges, try direct insert
        if (isAdminClient()) {
            console.log('RPC failed, using direct insert with admin privileges');
            // return await createKnowledgeItemDirectly(
            //     kb_id, fileUriToIngest, originalFileName, sanitizedFileName, 
            //     fileType, fileSize, storageFilePath, graphlitContentId, 
            //     supabaseClient, sourceType
            // );
        }
        throw error;
    }
}

// Direct table insert for admin privileges (bypasses RLS and RPC ownership checks)
// Only should be used for testing purposes when we want to use the Service Key Role directly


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
            .select('id, name, dupe_id')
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

    // Use the SQL function to get all accessible KBs (owned, shared, public from connections)
    const { data: allAccessibleKbs, error: rpcError } = await supabaseClient.rpc('get_user_accessible_knowledge_bases', { p_user_id: user.id });
    if (rpcError) {
        console.error('Error fetching accessible knowledge bases via RPC:', rpcError);
        throw new Error(`Failed to fetch accessible knowledge bases: ${rpcError.message}`);
    }

    // Filter to only those requested
    const accessible = (allAccessibleKbs || []).filter((kb: { id: string }) => kb_ids.includes(kb.id));
    const accessibleIds = new Set(accessible.map((kb: { id: string }) => kb.id));
    const inaccessible = kb_ids.filter(id => !accessibleIds.has(id));

    const result = { accessible, inaccessible };
    accessCache.set(cacheKey, {
        result,
        timestamp: Date.now(),
        ttl: ACCESS_CACHE_TTL
    });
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

/**
 * More efficient: Check access to specific knowledge base IDs
 * Only queries the specific KBs requested, not all accessible KBs
 */
export async function checkKnowledgeBaseAccess(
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
    
    if (isAdmin) {
        console.log('Using admin privileges - accessing all requested knowledge bases');
        // With admin privileges, get all requested KBs directly
        const { data: allKbs, error: adminError } = await supabaseClient
            .from('knowledge_bases')
            .select('id, name, dupe_id')
            .in('id', kb_ids);

        if (adminError) {
            console.error('Error fetching knowledge bases with admin privileges:', adminError);
            throw new Error(`Failed to fetch knowledge bases: ${adminError.message}`);
        }

        const accessible = (allKbs || []) as KnowledgeBaseData[];
        const accessibleIds = new Set(accessible.map(kb => kb.id));
        const inaccessible = kb_ids.filter(id => !accessibleIds.has(id));

        return { accessible, inaccessible };
    }

    // Regular user authentication required
    if (!user?.id) {
        throw new Error('User not authenticated');
    }

    // Use a targeted query to check access to specific KB IDs
    const { data: accessibleKbs, error: accessError } = await supabaseClient
        .rpc('check_knowledge_base_access', { 
            p_user_id: user.id,
            p_kb_ids: kb_ids
        });

    if (accessError) {
        console.error('Error checking knowledge base access:', accessError);
        throw new Error(`Failed to check knowledge base access: ${accessError.message}`);
    }

    const accessible = (accessibleKbs || []) as KnowledgeBaseData[];
    const accessibleIds = new Set(accessible.map(kb => kb.id));
    const inaccessible = kb_ids.filter(id => !accessibleIds.has(id));

    return { accessible, inaccessible };
}



/**
 * Get user's complete dupe info (ID + details) in a single call
 * More efficient than calling getUserDupeId + getDupeDetails separately
 */
export async function getUserDupeInfo(
    supabaseClient: SupabaseClient
): Promise<{ id: string; display_name: string; avatar_url?: string; }> {
    const user = (await supabaseClient.auth.getUser()).data.user;
    
    if (!user?.id) {
        throw new Error('User not authenticated');
    }

    const { data: dupe, error } = await supabaseClient
        .from('dupes')
        .select('id, display_name, avatar_url')
        .eq('user_id', user.id)
        .single();

    if (error || !dupe) {
        console.error('Error fetching user dupe info:', error);
        throw new Error(`User dupe not found: ${error?.message || 'Unknown error'}`);
    }

    return {
        id: dupe.id,
        display_name: dupe.display_name || 'My Dupe',
        avatar_url: dupe.avatar_url
    };
}

/**
 * Get display names for multiple dupes by their IDs
 * Returns a map of dupeId -> display name
 */
export async function getDupeDisplayNames(
    dupeIds: string[],
    supabaseClient: SupabaseClient
): Promise<Map<string, string>> {
    if (dupeIds.length === 0) {
        return new Map();
    }

    console.log(`[Supabase] Fetching display names for ${dupeIds.length} dupes:`, dupeIds);

    const dupeDisplayNames = new Map<string, string>();

    // Try to get dupe info for each dupe ID using the RPC function
    // This function checks access permissions (owned, connected, or accessible via KBs)
    for (const dupeId of dupeIds) {
        try {
            // Check if this looks like a test dupe ID (not a UUID)
            const isTestData = !dupeId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
            
            if (isTestData) {
                // For test data, create a friendly name from the dupe ID
                const friendlyName = dupeId
                    .split('-')
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(' ')
                    .replace(/\d+$/, '') // Remove trailing numbers
                    .trim();
                
                dupeDisplayNames.set(dupeId, friendlyName || 'Test User');
                console.log(`[Supabase] Test dupe ${dupeId} mapped to: ${friendlyName}`);
                continue;
            }

            const { data: dupeInfo, error } = await supabaseClient
                .rpc('get_dupe_info', { p_dupe_id: dupeId });

            if (!error && dupeInfo && dupeInfo.length > 0) {
                const displayName = dupeInfo[0].display_name || 'Unknown User';
                dupeDisplayNames.set(dupeId, displayName);
                console.log(`[Supabase] Found dupe ${dupeId}: ${displayName}`);
            } else {
                console.warn(`[Supabase] Could not get info for dupe ${dupeId}:`, error?.message || 'No data');
                // Try to extract a meaningful name from the UUID or provide a fallback
                const fallbackName = `User ${dupeId.slice(0, 8)}`;
                dupeDisplayNames.set(dupeId, fallbackName);
            }
        } catch (error) {
            console.error(`[Supabase] Error fetching dupe info for ${dupeId}:`, error);
            // Provide a reasonable fallback name
            const fallbackName = dupeId.includes('-') && !dupeId.match(/^[0-9a-f-]+$/) 
                ? dupeId.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
                : `User ${dupeId.slice(0, 8)}`;
            dupeDisplayNames.set(dupeId, fallbackName);
        }
    }

    console.log(`[Supabase] Retrieved ${dupeDisplayNames.size} dupe display names:`, 
        Array.from(dupeDisplayNames.entries()));
    return dupeDisplayNames;
} 