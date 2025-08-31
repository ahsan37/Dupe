import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { verifyPassword } from '@/lib/utils/sharing';
import { pineconeService } from '@/lib/services/vectorstore/pinecone-service';
import { OpenAIService } from '@/lib/services/openai-service';
import { corsHeaders } from '@/lib/api/cors';
import crypto from 'crypto';
import type { QueryResponse } from '@/lib/types/pinecone';

function buildCorsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Credentials': 'true'
  } as Record<string, string>;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse('ok', { headers: buildCorsHeaders(req) });
}

/**
 * POST /api/public-query-stream
 * 
 * Stream query response from shared knowledge bases using Server-Sent Events
 * No authentication required - uses share link verification instead
 */
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  const cors = buildCorsHeaders(req);

  try {
    const body = await req.json();
    const { username, slug, password, kb_ids, question, options = {}, previous_response_id } = body;

    if (!username || !slug) {
      return NextResponse.json(
        { error: 'Username and slug are required' },
        { status: 400, headers: cors }
      );
    }

    if (!kb_ids || !Array.isArray(kb_ids) || kb_ids.length === 0) {
      return NextResponse.json(
        { error: 'kb_ids array is required and must not be empty' },
        { status: 400, headers: cors }
      );
    }

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return NextResponse.json(
        { error: 'question string is required and must not be empty' },
        { status: 400, headers: cors }
      );
    }

    console.log(`[Public Query Stream] Starting: "${question}" for ${username}/${slug}`);

    const supabase = createSupabaseAdminClient();

    // 1️⃣ First get the share link by slug
    const { data: shareLinksData, error: shareLinksError } = await supabase
      .from('share_links')
      .select('id, password_hash, access_count, share_group_id')
      .eq('slug', slug)
      .is('revoked_at', null);

    if (shareLinksError || !shareLinksData || shareLinksData.length === 0) {
      return NextResponse.json(
        { error: 'Share link not found or expired' },
        { status: 404, headers: cors }
      );
    }

    // 2️⃣ Get the share groups for these links
    const shareGroupIds = shareLinksData.map(link => link.share_group_id);
    const { data: shareGroupsData, error: shareGroupsError } = await supabase
      .from('share_groups')
      .select('id, dupe_id, label, is_active, expires_at')
      .in('id', shareGroupIds)
      .eq('is_active', true);

    if (shareGroupsError || !shareGroupsData || shareGroupsData.length === 0) {
      return NextResponse.json(
        { error: 'Share link not found or expired' },
        { status: 404, headers: cors }
      );
    }

    // 3️⃣ Get the dupes for these share groups
    const dupeIds = shareGroupsData.map(sg => sg.dupe_id);
    const { data: dupesData, error: dupesError } = await supabase
      .from('dupes')
      .select('id, display_name, avatar_url')
      .in('id', dupeIds);

    if (dupesError || !dupesData || dupesData.length === 0) {
      return NextResponse.json(
        { error: 'Share link not found or expired' },
        { status: 404, headers: cors }
      );
    }

    // 4️⃣ Find matching combinations by username
    let matchingLinkData = null;
    let matchingShareGroup = null;
    let matchingDupe = null;

    for (const link of shareLinksData) {
      const shareGroup = shareGroupsData.find(sg => sg.id === link.share_group_id);
      if (!shareGroup) continue;

      const dupe = dupesData.find(d => d.id === shareGroup.dupe_id);
      if (!dupe) continue;

      const displayName = dupe.display_name || '';
      const firstWord = displayName.toLowerCase().split(' ')[0];
      
      if (firstWord === username.toLowerCase()) {
        matchingLinkData = link;
        matchingShareGroup = shareGroup;
        matchingDupe = dupe;
        break;
      }
    }

    if (!matchingLinkData || !matchingShareGroup || !matchingDupe) {
      return NextResponse.json(
        { error: 'Share link not found' },
        { status: 404, headers: cors }
      );
    }

    // 5️⃣ Check expiration
    if (matchingShareGroup.expires_at) {
      const expiry = new Date(matchingShareGroup.expires_at);
      if (expiry < new Date()) {
        return NextResponse.json(
          { error: 'Share link has expired' },
          { status: 410, headers: cors }
        );
      }
    }

    // 6️⃣ Verify password if required
    if (matchingLinkData.password_hash) {
      // Accept either password in body OR an existing HttpOnly cookie from resolver
      let authenticated = false;
      if (password) {
        const isPasswordValid = await verifyPassword(password, matchingLinkData.password_hash);
        authenticated = isPasswordValid;
      } else {
        const cookie = req.headers.get('cookie') || '';
        const token = cookie.split(';').map(s => s.trim()).find(s => s.startsWith('dupe_share_session='))?.split('=')[1];
        if (token) {
          try {
            const [bodyB64, sig] = token.split('.')
            if (bodyB64 && sig) {
              const expected = crypto.createHmac('sha256', process.env.PUBLIC_SHARE_SESSION_SECRET || process.env.SESSION_SECRET || 'dev-insecure-secret')
                .update(bodyB64)
                .digest('base64')
                .replace(/\+/g, '-')
                .replace(/\//g, '_')
                .replace(/=+$/g, '');
              if (sig === expected) {
                const payload = JSON.parse(Buffer.from(bodyB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
                if (payload?.lid === matchingLinkData.id && typeof payload.exp === 'number' && (Date.now() / 1000) < payload.exp) {
                  authenticated = true;
                }
              }
            }
          } catch {}
        }
      }

      if (!authenticated) {
        return NextResponse.json(
          { error: 'Password required for this share link' },
          { status: 401, headers: cors }
        );
      }
    }

    // 7️⃣ Verify the requested KBs are part of this share group
    const { data: shareGroupKBs, error: kbError } = await supabase
      .from('share_group_kbs')
      .select('knowledge_base_id')
      .eq('share_group_id', matchingShareGroup.id)
      .in('knowledge_base_id', kb_ids);

    if (kbError || !shareGroupKBs) {
      return NextResponse.json(
        { error: 'Failed to verify knowledge bases' },
        { status: 500, headers: cors }
      );
    }

    const allowedKbIds = shareGroupKBs.map(kb => kb.knowledge_base_id);
    const unauthorizedKbIds = kb_ids.filter(id => !allowedKbIds.includes(id));

    if (unauthorizedKbIds.length > 0) {
      return NextResponse.json(
        { error: `Access denied to knowledge bases: ${unauthorizedKbIds.join(', ')}` },
        { status: 403, headers: cors }
      );
    }


    const dupeKBPairs = [{
      dupeId: matchingShareGroup.dupe_id,
      kbIds: kb_ids
    }];


    const searchResults: QueryResponse = await pineconeService.queryKnowledgeBases(
      dupeKBPairs,
      question,
    );


    console.log(`[Public Query Stream] Search completed: ${searchResults.citations.length} citations found`);

    // 9️⃣ Create streaming response
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          // If no citations found, send completion and close
          if (searchResults.citations.length === 0) {
            const metadataEvent = {
              type: 'metadata',
              citations: [],
              metadata: {
                kb_count: kb_ids.length,
                citations_found: 0,
                search_time_ms: Date.now() - startTime
              }
            };
            const metadataChunk = `data: ${JSON.stringify(metadataEvent)}\n\n`;
            controller.enqueue(encoder.encode(metadataChunk));
            
            const noResultsEvent = {
              type: 'complete',
              content: "I couldn't find any relevant information in the shared knowledge bases to answer this question. Try rephrasing your question or the content may not contain relevant information."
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
          const dupeName = matchingDupe.display_name;

          // Create dupeNameMap for the single dupe
          const dupeNameMap = new Map<string, string>();
          dupeNameMap.set(matchingDupe.id, dupeName);
          let finalCitations = searchResults.citations;

          await openaiService.generateStreamingResponseFromCitations(
            question,
            searchResults.citations,
            dupeNameMap,
            {
              model: options.ai_model || 'gpt-4o',
              maxTokens: 1000,
              temperature: 0.3,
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
                      source: citation.source
                    })),
                    metadata: {
                      kb_count: kb_ids.length,
                      citations_found: finalCitations.length,
                      search_time_ms: Date.now() - startTime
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
                console.error('[Public Query Stream] Error encoding chunk:', error);
              }
            }
          );

          // Send done event
          const doneChunk = `data: ${JSON.stringify({ type: 'done' })}\n\n`;
          controller.enqueue(encoder.encode(doneChunk));
          controller.close();

        } catch (error) {
          console.error('[Public Query Stream] Stream error:', error);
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
        console.log('[Public Query Stream] Stream cancelled by client');
      }
    });

    // Return streaming response with SSE headers
    return new NextResponse(stream, {
      status: 200,
      headers: {
        ...cors,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      }
    });

  } catch (error: unknown) {
    console.error('[Public Query Stream] Request failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error occurred' },
      { status: 500, headers: cors }
    );
  }
} 