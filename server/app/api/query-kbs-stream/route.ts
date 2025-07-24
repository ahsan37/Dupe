import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { checkKnowledgeBaseAccess, getUserDupeInfo } from '@/lib/services/supabase';
import type { KnowledgeBaseData } from '@/lib/types';
import { pineconeService } from '@/lib/services/pinecone/pinecone-service';
import { OpenAIService } from '@/lib/services/openai-service';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import type { QueryResponse } from '@/lib/types/pinecone';
import type { QueryKBsRequest } from '@/lib/types/query';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/query-kbs-stream
 * 
 * Stream query response from knowledge bases using Server-Sent Events
 * Now supports cross-dupe querying!
 */
export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    const body: QueryKBsRequest = await req.json();
    const { kb_ids, question, options = {} } = body;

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

    console.log(`[Query KBs Stream] Starting cross-dupe stream: "${question}" across ${kb_ids.length} KBs for user ${user.id}`);

    let dupeInfo: { id: string; display_name: string; avatar_url?: string; };
    try {
      dupeInfo = await getUserDupeInfo(supabaseClient);
    } catch (error) {
      return NextResponse.json(
        { error: `Could not determine user's dupe: ${error instanceof Error ? error.message : 'Unknown error'}` },
        { status: 400, headers: corsHeaders }
      );
    }

    const { accessible, inaccessible } = await checkKnowledgeBaseAccess(kb_ids, supabaseClient);

    if (accessible.length === 0) {
      return NextResponse.json(
        { error: 'No accessible knowledge bases found' },
        { status: 403, headers: corsHeaders }
      );
    }

    if (inaccessible.length > 0) {
      return NextResponse.json(
        { error: `Access denied to knowledge bases: ${inaccessible.join(', ')}` },
        { status: 403, headers: corsHeaders }
      );
    }

    // --- FIX: Patch owner info for user's own KBs ---
    // The checkKnowledgeBaseAccess function doesn't always return owner info for the user's own KBs.
    // We'll add it here using the dupeInfo we fetched at the start of the request.
    accessible.forEach(kb => {
      if (kb.is_own) {
        kb.dupe_id = dupeInfo.id;
        kb.owner_display_name = dupeInfo.display_name;
      }
    });
    // --- END FIX ---

    // --- Log accessible KBs and create a Dupe Name Map ---
    console.log('[Query KBs Stream] Accessible KBs with owner info (after patching):', 
      accessible.map(kb => ({
        kb_id: kb.id,
        kb_name: kb.name,
        dupe_id: kb.dupe_id,
        owner_name: kb.owner_display_name,
        is_own: kb.is_own
      }))
    );

    const dupeNameMap = new Map<string, string>();
    accessible.forEach(kb => {
      if (kb.dupe_id && kb.owner_display_name) {
        dupeNameMap.set(kb.dupe_id, kb.owner_display_name);
      }
    });

    console.log('[Query KBs Stream] Created Dupe Name Map from accessible KBs:', Object.fromEntries(dupeNameMap));
    // --- END NEW ---

    // Build dupeKBPairs for cross-dupe querying
    // Group accessible KBs by their dupe_id
    const dupeKBMap = new Map<string, string[]>();
    
    accessible.forEach((kb: KnowledgeBaseData) => {
      const dupeId = kb.dupe_id;
      if (!dupeKBMap.has(dupeId)) {
        dupeKBMap.set(dupeId, []);
      }
      dupeKBMap.get(dupeId)!.push(kb.id);
    });

    // Convert to dupeKBPairs array for the service
    const dupeKBPairs = Array.from(dupeKBMap.entries()).map(([dupeId, kbIds]) => ({
      dupeId,
      kbIds
    }));

    console.log(`[Query KBs Stream] Cross-dupe query setup:`, {
      totalKBs: accessible.length,
      dupesInvolved: dupeKBPairs.length,
      dupeBreakdown: dupeKBPairs.map(p => ({ dupeId: p.dupeId, kbCount: p.kbIds.length }))
    });

    const searchOptions = {
      topK: options.top_k || 10,
      minScore: options.min_score || 0.008,
      hybridAlpha: options.hybrid_alpha || 0.5
    };

    const searchResults: QueryResponse = await pineconeService.queryKnowledgeBases(
      dupeKBPairs,
      question,
      searchOptions
    );

    console.log(`[Query KBs Stream] Cross-dupe search completed: ${searchResults.citations.length} citations found`);

    // --- REFACTORED: Get the list of ALL dupes that were queried ---
    const allQueriedDupeNames = Array.from(dupeNameMap.values());
    console.log('[Query KBs Stream] All dupe names being passed to LLM:', allQueriedDupeNames);
    // --- END REFACTORED ---

    // Create streaming response
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          const metadataEvent = {
            type: 'metadata',
            citations: searchResults.citations.map(citation => ({
              text: citation.text,
              score: citation.score,
              source: citation.source
            })),
            metadata: {
              kb_count: kb_ids.length,
              accessible_kb_count: accessible.length,
              dupes_queried: dupeKBPairs.length,
              citations_found: searchResults.citations.length,
              search_time_ms: Date.now() - startTime
            }
          };

          const metadataChunk = `data: ${JSON.stringify(metadataEvent)}\n\n`;
          controller.enqueue(encoder.encode(metadataChunk));

          // If no citations found, send completion and close
          if (searchResults.citations.length === 0) {
            const noResultsEvent = {
              type: 'complete',
              content: "I couldn't find any relevant information in your accessible knowledge bases to answer this question. Try adding more content or rephrasing your question."
            };
            const noResultsChunk = `data: ${JSON.stringify(noResultsEvent)}\n\n`;
            controller.enqueue(encoder.encode(noResultsChunk));
            
            const doneChunk = `data: ${JSON.stringify({ type: 'done' })}\n\n`;
            controller.enqueue(encoder.encode(doneChunk));
            controller.close();
            return;
          }

          // Generate AI response with streaming
          const openaiService = new OpenAIService();
          const dupeName = dupeInfo.display_name;

          await openaiService.generateStreamingResponseFromCitations(
            question,
            searchResults.citations,
            {
              model: options.ai_model || 'gpt-4o',
              dupeName: dupeName,
              maxTokens: 1000,
              temperature: 0.3,
              // --- REFACTORED: Pass the full list of queried dupes ---
              allQueriedDupeNames
            },
            // Stream callback
            (chunk) => {
              try {
                const eventData = `data: ${JSON.stringify(chunk)}\n\n`;
                controller.enqueue(encoder.encode(eventData));
              } catch (error) {
                console.error('[Query KBs Stream] Error encoding chunk:', error);
              }
            },
            dupeNameMap
          );

          // Send done event
          const doneChunk = `data: ${JSON.stringify({ type: 'done' })}\n\n`;
          controller.enqueue(encoder.encode(doneChunk));
          controller.close();

        } catch (error) {
          console.error('[Query KBs Stream] Stream error:', error);
          const errorEvent = {
            type: 'error',
            error: error instanceof Error ? error.message : 'Unknown error occurred'
          };
          const errorChunk = `data: ${JSON.stringify(errorEvent)}\n\n`;
          controller.enqueue(encoder.encode(errorChunk));
          controller.close();
        }
      },

      cancel() {
        console.log('[Query KBs Stream] Stream cancelled by client');
      }
    });

    // Return streaming response with SSE headers
    return new NextResponse(stream, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no', // Disable nginx buffering
      }
    });

  } catch (error: unknown) {
    console.error('[Query KBs Stream] Request failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error occurred' },
      { status: 500, headers: corsHeaders }
    );
  }
} 