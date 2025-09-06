/**
 * Streaming Response Handler
 * 
 * Handles all streaming response logic for query endpoints:
 * - Creates SSE streams
 * - Manages OpenAI streaming integration
 * - Formats stream chunks
 * - Handles errors and cleanup
 */

import { OpenAIService } from '@/lib/services/openai-service';
import type { ProcessedQueryData, StreamMetadata, StreamChunk } from '@/lib/types/query-service';

interface OpenAIStreamChunk {
  type: 'chunk' | 'complete' | 'error';
  content?: string;
  error?: string;
  metadata?: {
    tokens_used: number;
    generation_time_ms: number;
    ai_model: string;
    response_id?: string;
  };
  correctedCitations?: Array<{
    text: string;
    source: { title?: string; dupeId?: string };
    score?: number;
  }>;
}


export class StreamingResponseHandler {
  private openaiService: OpenAIService;

  constructor() {
    this.openaiService = new OpenAIService();
  }

  /**
   * Create a streaming response for query results
   */
  createQueryStream(queryData: ProcessedQueryData): ReadableStream {
    const {
      question,
      searchResults,
      dupeNameMap,
      dupeKBPairs,
      accessibleKBs,
      kbIds,
      previousResponseId,
      startTime
    } = queryData;

    // Store reference to class methods
    const sendChunk = this.sendChunk.bind(this);
    const openaiService = this.openaiService;

    return new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          // Send initial metadata with citations
          const initialMetadata: StreamMetadata = {
            kb_count: kbIds.length,
            accessible_kb_count: accessibleKBs.length,
            dupes_queried: dupeKBPairs.length,
            citations_found: searchResults.citations.length,
            search_time_ms: Date.now() - startTime
          };

          sendChunk(controller, encoder, {
            type: 'metadata',
            citations: searchResults.citations.map(citation => ({
              text: citation.text,
              source: citation.source,
              score: citation.score || 0
            })),
            metadata: initialMetadata
          });

          // Generate AI response with streaming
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
              previousResponseId: previousResponseId
            },
            // Stream callback
            (chunk: OpenAIStreamChunk) => {
              try {
                if (chunk.type === 'complete' && chunk.correctedCitations) {
                  finalCitations = chunk.correctedCitations;
                  
                  // Send metadata event with corrected citations
                  const updatedMetadata: StreamMetadata = {
                    ...initialMetadata,
                    citations_found: finalCitations.length,
                    response_id: chunk.metadata?.response_id
                  };

                  sendChunk(controller, encoder, {
                    type: 'metadata',
                    citations: finalCitations.map(citation => ({
                      text: citation.text,
                      source: citation.source,
                      score: citation.score || 0
                    })),
                    metadata: updatedMetadata
                  });
                  
                  // Send completion without correctedCitations
                  sendChunk(controller, encoder, {
                    type: chunk.type,
                    content: chunk.content,
                    error: chunk.error
                  });
                } else {
                  sendChunk(controller, encoder, {
                    type: chunk.type,
                    content: chunk.content,
                    error: chunk.error
                  });
                }
              } catch (error) {
                console.error('[Streaming Handler] Error encoding chunk:', error);
              }
            }
          );

          // Send done event
          sendChunk(controller, encoder, { type: 'done' });
          controller.close();

        } catch (error) {
          console.error('[Streaming Handler] Stream error:', error);
          
          sendChunk(controller, encoder, {
            type: 'error',
            error: error instanceof Error ? error.message : 'Unknown error occurred'
          });
          controller.close();
        }
      },

      cancel() {
        console.log('[Streaming Handler] Stream cancelled by client');
      }
    });
  }

  /**
   * Send a chunk to the stream controller
   */
  private sendChunk(
    controller: ReadableStreamDefaultController,
    encoder: TextEncoder,
    chunk: StreamChunk
  ) {
    const eventData = `data: ${JSON.stringify(chunk)}\n\n`;
    controller.enqueue(encoder.encode(eventData));
  }

  /**
   * Get standard streaming headers
   */
  static getStreamingHeaders() {
    return {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    };
  }
}

// Export singleton instance
export const streamingResponseHandler = new StreamingResponseHandler();
