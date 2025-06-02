// @deno-types="https://esm.sh/@supabase/supabase-js@2/dist/module/index.d.ts"
import { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { ensureCollection } from './graphlit.ts';

export interface KnowledgeBaseData {
    id: string;
    name: string;
    graphlit_collection_id: string | null;
    dupe_id: string;
}

// Helper to fetch knowledge base details
export async function fetchKnowledgeBaseDetails(kb_id: string, supabaseClient: SupabaseClient): Promise<KnowledgeBaseData> {
    const { data: kbData, error: kbError } = await supabaseClient
        .from('knowledge_bases')
        .select('id, name, graphlit_collection_id, dupe_id')
        .eq('id', kb_id)
        .single();

    if (kbError || !kbData) {
        console.error(`Error fetching KB ${kb_id} or KB not found:`, kbError);
        throw new Error(`KB ${kb_id} not found or access denied. ${kbError?.message}`);
    }
    // Cast needed if Supabase types are generic, ensure this matches your actual data structure
    return kbData as KnowledgeBaseData;
}

// Helper to ensure Graphlit collection associated with kb exists and update KB if needed
export async function ensureGraphlitCollectionAndUpdateKb(
    kb_id: string,
    currentGraphlitCollectionId: string | null, // Can be fetched from KnowledgeBaseData
    supabaseClient: SupabaseClient
): Promise<string> { // Returns the ensured Graphlit Collection ID
    const graphlitCollectionName = `kb_${kb_id}`;
    
    const ensuredCollectionId = await ensureCollection(graphlitCollectionName, currentGraphlitCollectionId || undefined);

    if (!ensuredCollectionId) {
        console.error(`Failed to ensure Graphlit collection for KB ${kb_id} with name ${graphlitCollectionName}`);
        throw new Error('Failed to ensure Graphlit collection.');
    }

    if (ensuredCollectionId !== currentGraphlitCollectionId) {
        const { error: updateKbError } = await supabaseClient.rpc('update_knowledge_base_with_graphlit_id', {
            p_kb_id: kb_id,
            p_graphlit_collection_id: ensuredCollectionId
        });
        if (updateKbError) {
            console.error(`Error updating KB ${kb_id} with new Graphlit collection ID ${ensuredCollectionId}:`, updateKbError);
            throw new Error(`Failed to update KB with Graphlit ID. ${updateKbError.message}`);
        }
    }
    return ensuredCollectionId;
} 