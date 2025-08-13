import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { checkKnowledgeBaseAccess, getUserDupeInfo } from '@/lib/data/supabase';
import type { KnowledgeBaseData } from '@/lib/types';
import { pineconeService } from '@/lib/services/vectorstore/pinecone-service';
import { OpenAIService } from '@/lib/services/openai-service';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import type { QueryResponse } from '@/lib/types/pinecone';
import type { QueryKBsRequest } from '@/lib/types/query';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/query-kbs-stream
 **/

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
    const { kb_ids, question, previous_response_id } = body;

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

    let dupeInfo: { id: string; display_name: string;};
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

    accessible.forEach(kb => {
      if (kb.is_own) {
        kb.dupe_id = dupeInfo.id;
        kb.owner_display_name = dupeInfo.display_name;
      }
    });
   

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


    const searchResults: QueryResponse = await pineconeService.queryKnowledgeBases(
      dupeKBPairs,
      question
    );

    console.log(`[Query KBs Stream] Cross-dupe search completed: ${searchResults.citations.length} citations found`);

    console.log('[Query KBs Stream] Dupe name mapping for LLM:', Object.fromEntries(dupeNameMap));

    // Create streaming response
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          // Send initial metadata with citations from search results
          const initialMetadataEvent = {
            type: 'metadata',
            citations: searchResults.citations.map(citation => ({
              text: citation.text,
              source: citation.source,
              score: citation.score
            })),
            metadata: {
              kb_count: kb_ids.length,
              accessible_kb_count: accessible.length,
              dupes_queried: dupeKBPairs.length,
              citations_found: searchResults.citations.length,
              search_time_ms: Date.now() - startTime
            }
          };
          const initialMetadataChunk = `data: ${JSON.stringify(initialMetadataEvent)}\n\n`;
          controller.enqueue(encoder.encode(initialMetadataChunk));

          // Generate AI response with streaming
          const openaiService = new OpenAIService();
          let finalCitations = searchResults.citations;

          await openaiService.generateStreamingResponseFromCitations(
            question,
            searchResults.citations,
            dupeNameMap,
            {
              model: 'gpt-4o',
              allQueriedDupeNames: Array.from(dupeNameMap.values()),
              maxTokens: 1000,
              temperature: 0.4,
              previousResponseId: previous_response_id
            },
            // Stream callback
            (chunk) => {
              try {
                // If this is a complete chunk with corrected citations, send metadata with corrected citations
                if (chunk.type === 'complete' && chunk.correctedCitations) {
                  finalCitations = chunk.correctedCitations;
                  
                  // Send metadata event with corrected citations
                  const metadataEvent = {
                    type: 'metadata',
                    citations: finalCitations.map(citation => ({
                      text: citation.text,
                      source: citation.source,
                      score: citation.score
                    })),
                    metadata: {
                      kb_count: kb_ids.length,
                      accessible_kb_count: accessible.length,
                      dupes_queried: dupeKBPairs.length,
                      citations_found: finalCitations.length,
                      search_time_ms: Date.now() - startTime,
                      response_id: chunk.metadata?.response_id

                    }
                  };
                  const metadataChunk = `data: ${JSON.stringify(metadataEvent)}\n\n`;
                  controller.enqueue(encoder.encode(metadataChunk));
                  
                  // Send completion without correctedCitations
                  const chunkWithoutCitations = { ...chunk };
                  delete chunkWithoutCitations.correctedCitations;
                  const eventData = `data: ${JSON.stringify(chunkWithoutCitations)}\n\n`;
                  controller.enqueue(encoder.encode(eventData));
                } else {
                  const eventData = `data: ${JSON.stringify(chunk)}\n\n`;
                  controller.enqueue(encoder.encode(eventData));
                }
              } catch (error) {
                console.error('[Query KBs Stream] Error encoding chunk:', error);
              }
            }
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