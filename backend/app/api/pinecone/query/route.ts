import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';

import { getAccessibleKnowledgeBases, getDupeDetails } from '@/lib/services/supabase';
import { pineconeVectorService } from '@/lib/services/pinecone-vector-service';
import { openaiService } from '@/lib/services/openai-service';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';

interface PineconeQueryResult {
    success: boolean;
    answer: string;
    citations: Array<{
        id: string;
        text: string;
        score: number;
        source: {
            title?: string;
            kb_id: string;
            chunk_index?: number;
        };
    }>;
    metadata: {
        query_time_ms: number;
        kb_count: number;
        accessible_kb_count: number;
        citations_found: number;
        search_score_range?: {
            min: number;
            max: number;
        };
        // OpenAI generation metadata
        tokens_used?: number;
        generation_time_ms?: number;
        ai_model?: string;
        // Performance breakdown
        auth_time_ms?: number;
        access_check_time_ms?: number;
        index_check_time_ms?: number;
        vector_search_time_ms?: number;
    };
}

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * POST /api/pinecone/query
 * Body: {
 *   kb_ids: string[],
 *   question: string,
 *   options?: {
 *     top_k?: number,
 *     min_score?: number,
 *     stream?: boolean
 *   }
 * }
 */
export async function POST(req: NextRequest) {
    const startTime = Date.now();
    let authTime = 0;
    let accessCheckTime = 0;
    let indexCheckTime = 0;
    let vectorSearchTime = 0;
    
    try {
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const authStartTime = Date.now();
        const { supabaseClient } = await authenticateUserAndGetClient(authToken);
        authTime = Date.now() - authStartTime;

        const body = await req.json();
        const { kb_ids, question } = body;
        const options = body.options || {};

        if (!kb_ids || !Array.isArray(kb_ids) || kb_ids.length === 0) {
            return NextResponse.json(
                { error: 'kb_ids array is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        if (!question || typeof question !== 'string') {
            return NextResponse.json(
                { error: 'question string is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        console.log(`Pinecone query starting: "${question}" across ${kb_ids.length} KBs`);

        // Check user access to knowledge bases
        const accessCheckStartTime = Date.now();
        const { accessible, inaccessible } = await getAccessibleKnowledgeBases(kb_ids, supabaseClient);
        accessCheckTime = Date.now() - accessCheckStartTime;
        
        if (accessible.length === 0) {
            return NextResponse.json({
                success: false,
                error: 'No accessible knowledge bases found',
                metadata: {
                    query_time_ms: Date.now() - startTime,
                    kb_count: kb_ids.length,
                    accessible_kb_count: 0,
                    citations_found: 0,
                    auth_time_ms: authTime,
                    access_check_time_ms: accessCheckTime
                }
            }, { status: 403, headers: corsHeaders });
        }

        if (inaccessible.length > 0) {
            return NextResponse.json({
                success: false,
                error: `Access denied to knowledge bases: ${inaccessible.join(', ')}`,
                metadata: {
                    query_time_ms: Date.now() - startTime,
                    kb_count: kb_ids.length,
                    accessible_kb_count: accessible.length,
                    citations_found: 0,
                    auth_time_ms: authTime,
                    access_check_time_ms: accessCheckTime
                }
            }, { status: 403, headers: corsHeaders });
        }

        const accessibleKbIds = accessible.map(kb => kb.id);
        
        // Parallel index checking
        const indexCheckStartTime = Date.now();
        const kbsWithIndexes = await checkPineconeIndexesParallel(accessibleKbIds);
        indexCheckTime = Date.now() - indexCheckStartTime;
        
        if (kbsWithIndexes.length === 0) {
            return NextResponse.json({
                success: false,
                error: 'No knowledge bases have Pinecone indexes. Please ingest content first.',
                metadata: {
                    query_time_ms: Date.now() - startTime,
                    kb_count: kb_ids.length,
                    accessible_kb_count: accessible.length,
                    citations_found: 0,
                    auth_time_ms: authTime,
                    access_check_time_ms: accessCheckTime,
                    index_check_time_ms: indexCheckTime
                }
            }, { status: 400, headers: corsHeaders });
        }

        const vectorSearchStartTime = Date.now();
        const queryResult = await pineconeVectorService.queryPineconeIndexes(
            kbsWithIndexes,
            question,
            {
                topK: options.top_k || 5,
                minScore: options.min_score || 0.7
            }
        );
        vectorSearchTime = Date.now() - vectorSearchStartTime;

        // --- Dupe Persona Logic ---
        let dupeNameToUse: string | undefined = undefined;
        if (accessible.length > 0 && accessible[0].dupe_id) {
            const dupeDetails = await getDupeDetails(accessible[0].dupe_id, supabaseClient);
            if (dupeDetails) {
                dupeNameToUse = dupeDetails.display_name;
                console.log(` Using dupe persona: ${dupeNameToUse}`);
            }
        }
        // --- End Dupe Persona Logic ---

        const aiResponse = await openaiService.generateResponseFromCitations(
            question, 
            queryResult.citations,
            { dupeName: dupeNameToUse }
        );
        
        let scoreRange;
        if (queryResult.citations.length > 0) {
            const scores = queryResult.citations.map(c => c.score);
            scoreRange = {
                min: Math.min(...scores),
                max: Math.max(...scores)
            };
        }

        const result: PineconeQueryResult = {
            success: true,
            answer: aiResponse.answer,
            citations: queryResult.citations.map((citation, index) => ({
                id: `${citation.source?.kbId}_${citation.source?.chunkIndex}_${index}`,
                text: citation.text,
                score: citation.score,
                source: {
                    title: citation.source?.title,
                    kb_id: citation.source?.kbId || 'unknown',
                    chunk_index: citation.source?.chunkIndex
                }
            })),
            metadata: {
                query_time_ms: Date.now() - startTime,
                kb_count: kb_ids.length,
                accessible_kb_count: accessible.length,
                citations_found: queryResult.citations.length,
                search_score_range: scoreRange,
                // OpenAI metadata
                tokens_used: aiResponse.tokensUsed,
                generation_time_ms: aiResponse.generationTime,
                ai_model: aiResponse.model,
                // Performance breakdown
                auth_time_ms: authTime,
                access_check_time_ms: accessCheckTime,
                index_check_time_ms: indexCheckTime,
                vector_search_time_ms: vectorSearchTime
            }
        };

        console.log(`Pinecone + OpenAI query completed: ${queryResult.citations.length} citations, ${aiResponse.tokensUsed} tokens, ${Date.now() - startTime}ms total`);
        console.log(`Performance breakdown - Auth: ${authTime}ms, Access: ${accessCheckTime}ms, Index: ${indexCheckTime}ms, Vector: ${vectorSearchTime}ms, AI: ${aiResponse.generationTime}ms`);
        
        return NextResponse.json(result, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        console.error('❌ Pinecone query error:', error);
        return handleApiError(error, 'pinecone-query');
    }
}

// Optimized parallel index checking with smarter caching
async function checkPineconeIndexesParallel(kbIds: string[]): Promise<string[]> {
    console.log(`Checking ${kbIds.length} indexes in parallel...`);
    
    // For small numbers of KBs, we can be more aggressive about assuming they exist
    // if the user recently accessed them successfully
    if (kbIds.length <= 3) {
        console.log(`Small KB set (${kbIds.length}), using optimistic checking...`);
    }
    
    const indexCheckPromises = kbIds.map(async (kbId) => {
        try {
            const hasIndex = await pineconeVectorService.pineconeIndexExists(kbId);
            return hasIndex ? kbId : null;
        } catch (error) {
            console.error(`Error checking index for KB ${kbId}:`, error);
            return null;
        }
    });

    const results = await Promise.all(indexCheckPromises);
    const available = results.filter((kbId): kbId is string => kbId !== null);
    
    console.log(`Found ${available.length}/${kbIds.length} KBs with indexes`);
    return available;
}

 