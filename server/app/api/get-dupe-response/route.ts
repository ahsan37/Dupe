import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { extractAndValidateGetDupeResponseData } from '@/lib/utils/validation';
import { getAccessibleKnowledgeBases, getGraphlitCollectionIds } from '@/lib/services/supabase';
import { createConversationAndPrompt } from '@/lib/services/graphlit';
import { getAIModelById, getDefaultAIModel, AIModelConfig } from '@/lib/constants/ai-models';
import { handleGetDupeResponseError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { GetDupeResponseResult, GetDupeResponseError, KnowledgeBaseData } from '@/lib/types';

/**
 * This API generates responses to user questions using knowledge bases through Graphlit conversations.
 * 
 * Process:
 * 1. Authenticate the user
 * 2. Validate the request (ensure a kb_ids array and question string is entered)
 * 3. Check which knowledge bases the user has access to (owned or shared), error if there are no accessible/any inaccessible 
 * 4. Get Graphlit collection IDs for accessible knowledge bases
 * 5. Optionally get and validate AI model if ai_model_id is provided, otherwise use default
 * 6. Get the pre-configured Graphlit specification ID from the AI model
 * 7. Create a Graphlit conversation with collections filter and specification
 * 8. Prompt the conversation with the user's question
 * 9. Return the response with citations and metadata
 * 10. TODO: Add conversation ID to database so user can come back to this convo
 */

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * /api/get-dupe-response
 * METHOD: POST
 * BODY: {
 *   kb_ids: string[],
 *   question: string,
 *   ai_model_id?: string (optional)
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

        // Extract and validate request data
        const { kb_ids, question, ai_model_id } = await extractAndValidateGetDupeResponseData(req);

        console.log(`Processing get-dupe-response for ${kb_ids.length} knowledge bases${ai_model_id ? ` with AI model ${ai_model_id}` : ''}`);

        // Check user access to knowledge bases
        const { accessible, inaccessible } = await getAccessibleKnowledgeBases(kb_ids, supabaseClient);
        
        console.log(`🔍 [DEBUG] getAccessibleKnowledgeBases results:`, {
            accessible: accessible.map(kb => ({ id: kb.id, name: kb.name })),
            inaccessible,
            kb_ids,
            accessibleCount: accessible.length,
            inaccessibleCount: inaccessible.length
        });
        
        const accessError = validateKnowledgeBaseAccess(accessible, inaccessible, kb_ids);
        if (accessError) {
            console.log(`🔍 [DEBUG] Access validation failed:`, accessError);
            return NextResponse.json(accessError, { status: 403, headers: corsHeaders });
        }
        
        // Get Graphlit collection IDs from the knowledge_bases table
        const { collectionIds, kbsWithoutCollections } = await getGraphlitCollectionIds(
            accessible.map(kb => kb.id),
            supabaseClient
        );
        const collectionError = validateGraphlitCollections(collectionIds, kbsWithoutCollections, accessible.length);
        if (collectionError) {
            return NextResponse.json(collectionError, { status: 400, headers: corsHeaders });
        }

        // Get AI model configuration
        const aiModel = getAIModelConfiguration(ai_model_id);
        const aiModelError = validateAIModelAccess(aiModel);
        if (aiModelError) {
            return NextResponse.json(aiModelError, { status: 400, headers: corsHeaders });
        }
        console.log(`Using AI model: ${aiModel!.name} (${aiModel!.openaiModel})`);

        // Use the pre-configured Graphlit specification ID
        const specificationId = aiModel!.graphlitSpecificationId;

        // Create conversation and get response
        const {
            conversationId,
            response,
            citations,
            tokens,
            completionTime
        } = await createConversationAndPrompt(collectionIds, question, specificationId);

        const successResponse: GetDupeResponseResult = {
            success: true,
            conversation_id: conversationId,
            response,
            citations,
            tokens_used: tokens,
            completion_time: completionTime,
            accessible_kb_count: accessible.length,
            total_kb_count: kb_ids.length,
            ai_model_used: aiModel!.name
        };

        console.log(`Successfully generated response using ${aiModel!.name}. Conversation ID: ${conversationId}, Tokens: ${tokens}`);
        return NextResponse.json(successResponse, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        return handleGetDupeResponseError(error);
    }
}

/**
 * Get AI model configuration from constants
 */
function getAIModelConfiguration(ai_model_id?: string): AIModelConfig | null {
    if (ai_model_id) {
        return getAIModelById(ai_model_id);
    } else {
        return getDefaultAIModel();
    }
}

function validateAIModelAccess(
    aiModel: AIModelConfig | null
): GetDupeResponseError | null {
    // If no AI model is found, return an error
    if (!aiModel) {
        return {
            success: false,
            error: 'Invalid AI model ID specified. Please use a valid ai_model_id from the available models.'
        };
    }
    
    return null;
}

function validateKnowledgeBaseAccess(
    accessible: KnowledgeBaseData[], 
    inaccessible: string[], 
    kb_ids: string[]
): GetDupeResponseError | null {
    console.log(`🔍 [DEBUG] validateKnowledgeBaseAccess called with:`, {
        accessibleCount: accessible.length,
        accessibleIds: accessible.map(kb => kb.id),
        inaccessibleCount: inaccessible.length,
        inaccessibleIds: inaccessible,
        totalRequested: kb_ids.length,
        requestedIds: kb_ids
    });

    // If no knowledge bases are accessible, return an error
    if (accessible.length === 0) {
        console.log(`🔍 [DEBUG] No accessible KBs found - returning error`);
        return {
            success: false,
            error: 'No accessible knowledge bases found. You may not have permission to access the requested knowledge bases.',
            accessible_kb_count: 0,
            total_kb_count: kb_ids.length
        };
    }

    // If any knowledge bases are inaccessible, treat as potential security issue
    if (inaccessible.length > 0) {
        console.log(`🔍 [DEBUG] Some KBs are inaccessible - returning error`);
        return {
            success: false,
            error: `Access denied to knowledge bases with IDs: ${inaccessible.join(', ')}. This may indicate unauthorized access attempt.`,
            accessible_kb_count: accessible.length,
            total_kb_count: kb_ids.length
        };
    }
    
    console.log(`🔍 [DEBUG] All KBs are accessible - validation passed`);
    return null;
}function validateGraphlitCollections(
    collectionIds: string[],
    kbsWithoutCollections: string[],
    accessibleKbCount: number
): GetDupeResponseError | null {
    // If no collections are available, we can't proceed with the query
    if (collectionIds.length === 0) {
        return {
            success: false,
            error: 'No knowledge bases have been set up with Graphlit collections yet. Please ingest some content first.',
            accessible_kb_count: accessibleKbCount,
            total_kb_count: accessibleKbCount
        };
    }

    // Warn about KBs without collections, but allow the request to proceed
    if (kbsWithoutCollections.length > 0) {
        console.warn(`Knowledge bases without Graphlit collections: ${kbsWithoutCollections.join(', ')}. These knowledge bases may have no content ingested yet.`);
    }

    return null;
}

