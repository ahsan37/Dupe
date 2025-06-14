import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { checkKnowledgeBaseAccess, getUserDupeInfo } from '@/lib/services/supabase';
import type { KnowledgeBaseData } from '@/lib/types';
import { pineconeService } from '@/lib/services/pinecone/pinecone-service';
import { OpenAIService } from '@/lib/services/openai-service';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import type { QueryResponse } from '@/lib/types/pinecone';
import type { QueryKBsRequest, QueryKBsResponse } from '@/lib/types/query';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/query-kbs
 * 
 * Query one or more knowledge bases using hybrid search (dense + sparse)
 * and optionally generate AI responses from the results.
 * 
 * Body: {
 *   kb_ids: string[],        // Array of knowledge base IDs to query
 *   question: string,        // User's question
 *   options?: {
 *     top_k?: number,        // Number of results to return (default: 10)
 *     min_score?: number,    // Minimum similarity score (default: 0.008)
 *     hybrid_alpha?: number, // Weight for dense vs sparse (default: 0.5)
 *     ai_model?: string,     // OpenAI model to use (default: 'gpt-4o')
 *     use_ai?: boolean       // Whether to generate AI response (default: true)
 *   }
 * }
 */
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  let authTime = 0;
  let accessCheckTime = 0;
  let searchTime = 0;
  let aiGenerationTime = 0;

  try {
    // Extract and validate auth token
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Authenticate user and get Supabase client
    const authStartTime = Date.now();
    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    authTime = Date.now() - authStartTime;

    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Parse and validate request body
    const body: QueryKBsRequest = await req.json();
    const { kb_ids, question, options = {} } = body;

    // Validate required parameters
    if (!kb_ids || !Array.isArray(kb_ids) || kb_ids.length === 0) {
      return NextResponse.json(
        { error: 'kb_ids array is required and must not be empty' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return NextResponse.json(
        { error: 'question string is required and must not be empty' },
        { status: 400, headers: corsHeaders }
      );
    }

    console.log(`[Query KBs] Starting query: "${question}" across ${kb_ids.length} KBs for user ${user.id}`);

    // Get user's dupe info (ID + display name) in a single call
    let dupeInfo: { id: string; display_name: string; avatar_url?: string; };
    try {
      dupeInfo = await getUserDupeInfo(supabaseClient);
    } catch (error) {
      const response: QueryKBsResponse = {
        success: false,
        error: `Could not determine user's dupe: ${error instanceof Error ? error.message : 'Unknown error'}`,
        citations: [],
        metadata: {
          query_time_ms: Date.now() - startTime,
          kb_count: kb_ids.length,
          accessible_kb_count: 0,
          citations_found: 0,
          auth_time_ms: authTime,
          access_check_time_ms: 0
        }
      };
      return NextResponse.json(response, { status: 400, headers: corsHeaders });
    }

    // Check user access to specific knowledge bases (more efficient)
    const accessCheckStartTime = Date.now();
    const { accessible, inaccessible } = await checkKnowledgeBaseAccess(kb_ids, supabaseClient);
    accessCheckTime = Date.now() - accessCheckStartTime;

    console.log(`[Query KBs] Access check: ${accessible.length} accessible, ${inaccessible.length} inaccessible`);

    if (accessible.length === 0) {
      const response: QueryKBsResponse = {
        success: false,
        error: 'No accessible knowledge bases found',
        citations: [],
        metadata: {
          query_time_ms: Date.now() - startTime,
          kb_count: kb_ids.length,
          accessible_kb_count: 0,
          citations_found: 0,
          auth_time_ms: authTime,
          access_check_time_ms: accessCheckTime
        }
      };
      return NextResponse.json(response, { status: 403, headers: corsHeaders });
    }

    if (inaccessible.length > 0) {
      const response: QueryKBsResponse = {
        success: false,
        error: `Access denied to knowledge bases: ${inaccessible.join(', ')}`,
        citations: [],
        metadata: {
          query_time_ms: Date.now() - startTime,
          kb_count: kb_ids.length,
          accessible_kb_count: accessible.length,
          citations_found: 0,
          auth_time_ms: authTime,
          access_check_time_ms: accessCheckTime
        }
      };
      return NextResponse.json(response, { status: 403, headers: corsHeaders });
    }

    // Perform hybrid search using the new pinecone service
    const searchStartTime = Date.now();
    const accessibleKbIds = accessible.map((kb: KnowledgeBaseData) => kb.id);
    const searchOptions = {
      topK: options.top_k || 10,
      minScore: options.min_score || 0.008,
      hybridAlpha: options.hybrid_alpha || 0.5
    };

    console.log(`[Query KBs] Searching with options:`, searchOptions);

    const searchResults: QueryResponse = await pineconeService.queryKnowledgeBases(
      dupeInfo.id,
      accessibleKbIds,
      question,
      searchOptions
    );
    searchTime = Date.now() - searchStartTime;

    console.log(`[Query KBs] Search completed: ${searchResults.citations.length} citations found`);

    // Calculate search score range for metadata
    const scores = searchResults.citations.map(c => c.score);
    const searchScoreRange = scores.length > 0 ? {
      min: Math.min(...scores),
      max: Math.max(...scores)
    } : undefined;

    let finalAnswer = '';
    let tokensUsed = 0;
    let aiModel = '';

    // Generate AI response if requested (default: true)
    if (options.use_ai !== false && searchResults.citations.length > 0) {
      try {
        const aiStartTime = Date.now();
        const openaiService = new OpenAIService();
        
        // Use dupe display name for personalized responses
        const dupeName = dupeInfo.display_name;
        
        const aiResponse = await openaiService.generateResponseFromCitations(
          question,
          searchResults.citations,
          {
            model: options.ai_model || 'gpt-4o',
            dupeName: dupeName,
            maxTokens: 1000,
            temperature: 0.3
          }
        );

        finalAnswer = aiResponse.answer;
        tokensUsed = aiResponse.tokensUsed;
        aiModel = aiResponse.model;
        aiGenerationTime = Date.now() - aiStartTime;

        console.log(`[Query KBs] AI response generated in ${aiGenerationTime}ms using ${tokensUsed} tokens`);
      } catch (aiError) {
        console.error('[Query KBs] AI generation failed:', aiError);
        finalAnswer = `Found ${searchResults.citations.length} relevant passages, but could not generate AI response. Please review the citations below.`;
      }
    }

    // Format response
    const response: QueryKBsResponse = {
      success: true,
      answer: finalAnswer || undefined,
      citations: searchResults.citations.map(citation => ({
        text: citation.text,
        score: citation.score,
        source: citation.source
      })),
      metadata: {
        query_time_ms: Date.now() - startTime,
        kb_count: kb_ids.length,
        accessible_kb_count: accessible.length,
        citations_found: searchResults.citations.length,
        search_score_range: searchScoreRange,
        tokens_used: tokensUsed > 0 ? tokensUsed : undefined,
        generation_time_ms: aiGenerationTime > 0 ? aiGenerationTime : undefined,
        ai_model: aiModel || undefined,
        auth_time_ms: authTime,
        access_check_time_ms: accessCheckTime,
        search_time_ms: searchTime,
        ai_generation_time_ms: aiGenerationTime > 0 ? aiGenerationTime : undefined,
        hybrid_alpha: searchOptions.hybridAlpha
      }
    };

    console.log(`[Query KBs] Request completed successfully in ${Date.now() - startTime}ms`);
    return NextResponse.json(response, { status: 200, headers: corsHeaders });

  } catch (error: unknown) {
    console.error('[Query KBs] Request failed:', error);
    
    const errorResponse: QueryKBsResponse = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      citations: [],
      metadata: {
        query_time_ms: Date.now() - startTime,
        kb_count: 0,
        accessible_kb_count: 0,
        citations_found: 0,
        auth_time_ms: authTime,
        access_check_time_ms: accessCheckTime,
        search_time_ms: searchTime,
        ai_generation_time_ms: aiGenerationTime
      }
    };

    return NextResponse.json(errorResponse, { 
      status: 500, 
      headers: corsHeaders 
    });
  }
} 