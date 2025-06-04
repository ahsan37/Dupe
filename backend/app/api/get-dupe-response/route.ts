import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { extractAndValidateGetDupeResponseData } from '@/lib/utils/validation';
import { getAccessibleKnowledgeBases, getGraphlitCollectionIds } from '@/lib/services/supabase';
import { createConversationAndPrompt } from '@/lib/services/graphlit';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { GetDupeResponseResult, GetDupeResponseError, KnowledgeBaseData } from '@/lib/types/api';

/**
 * This API generates responses to user questions using knowledge bases through Graphlit conversations.
 * 
 * Process:
 * 1. Authenticate the user
 * 2. Validate the request (ensure a kb_ids array and question string is entered)
 * 3. Check which knowledge bases the user has access to (owned or shared), error if there are no accessible/any inaccessible 
 * 4. Get Graphlit collection IDs for accessible knowledge bases
 * 5. Create a Graphlit conversation with collections filter passing in graphlit collection IDs
 * 6. Prompt the conversation with the user's question
 * 7. Return the response with citations and metadata
 * 8. TODO: Add conversation ID to database so user can come back to this convo
 */

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * /api/get-dupe-response
 * METHOD: POST
 * BODY: {
 *   kb_ids: string[],
 *   question: string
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
        const { kb_ids, question } = await extractAndValidateGetDupeResponseData(req);

        console.log(`Processing get-dupe-response for ${kb_ids.length} knowledge bases`);

        // Check user access to knowledge bases
        const { accessible, inaccessible } = await getAccessibleKnowledgeBases(kb_ids, supabaseClient);
        const accessError = validateKnowledgeBaseAccess(accessible, inaccessible, kb_ids);
        if (accessError) {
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

        // Create conversation and get response
        const {
            conversationId,
            response,
            citations,
            tokens,
            completionTime
        } = await createConversationAndPrompt(collectionIds, question);

        const successResponse: GetDupeResponseResult = {
            success: true,
            conversation_id: conversationId,
            response,
            citations,
            tokens_used: tokens,
            completion_time: completionTime,
            accessible_kb_count: accessible.length,
            total_kb_count: kb_ids.length
        };

        console.log(`Successfully generated response. Conversation ID: ${conversationId}, Tokens: ${tokens}`);
        return NextResponse.json(successResponse, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in get-dupe-response:', error);
        
        let errorMessage = 'An unexpected server error occurred while generating the response.';
        let statusCode = 500;
        
        if (error instanceof Error) {
            errorMessage = error.message;
            
            // Categorize error types for appropriate status codes
            if (error.message.includes('not authenticated')) {
                statusCode = 401;
            } else if (error.message.includes('must be') || error.message.includes('Invalid')) {
                statusCode = 400;
            } else if (error.message.includes('Graphlit')) {
                statusCode = 502; // Bad Gateway for external service errors
            }
        }
        
        const errorResponse: GetDupeResponseError = {
            success: false,
            error: errorMessage
        };
        
        return NextResponse.json(
            errorResponse,
            { status: statusCode, headers: corsHeaders }
        );
    }
}

function validateKnowledgeBaseAccess(
    accessible: KnowledgeBaseData[], 
    inaccessible: string[], 
    kb_ids: string[]
): GetDupeResponseError | null {
    // If no knowledge bases are accessible, return an error
    if (accessible.length === 0) {
        return {
            success: false,
            error: 'No accessible knowledge bases found. You may not have permission to access the requested knowledge bases.',
            accessible_kb_count: 0,
            total_kb_count: kb_ids.length
        };
    }

    // If any knowledge bases are inaccessible, treat as potential security issue
    if (inaccessible.length > 0) {
        return {
            success: false,
            error: `Access denied to knowledge bases with IDs: ${inaccessible.join(', ')}. This may indicate unauthorized access attempt.`,
            accessible_kb_count: accessible.length,
            total_kb_count: kb_ids.length
        };
    }
    
    return null;
}

function validateGraphlitCollections(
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