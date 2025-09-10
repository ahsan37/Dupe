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
   * Create a streaming response with parallel per-dupe processing
   */
  createParallelDupeStream(queryData: ProcessedQueryData): ReadableStream {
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

    const sendChunk = this.sendChunk.bind(this);
    const openaiService = this.openaiService;

    return new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          // Send initial metadata
          const initialMetadata: StreamMetadata = {
            kb_count: kbIds.length,
            accessible_kb_count: accessibleKBs.length,
            dupes_queried: dupeKBPairs.length,
            citations_found: searchResults.citations.length,
            search_time_ms: Date.now() - startTime
          };

          sendChunk(controller, encoder, {
            type: 'metadata',
            citations: searchResults.citations.map(c => ({
              text: c.text,
              source: c.source,
              score: c.score || 0
            })),
            metadata: initialMetadata
          });

          // Check if we have per-dupe results
          if (!searchResults.dupeResults || searchResults.dupeResults.length === 0) {
            sendChunk(controller, encoder, {
              type: 'error',
              error: 'No dupe results available for parallel processing'
            });
            controller.close();
            return;
          }

          // Filter dupes with citations
          const validDupes = searchResults.dupeResults.filter(dupe => dupe.citations.length > 0);
          
          if (validDupes.length === 0) {
            sendChunk(controller, encoder, {
              type: 'complete',
              content: 'No relevant results found in any knowledge bases.',
              fullText: 'No relevant results found in any knowledge bases.'
            });
            controller.close();
            return;
          }

          // Process each dupe in parallel
          const dupeProcessingPromises = validDupes.map(async (dupeResult) => {
            const dupeName = dupeNameMap.get(dupeResult.dupeId) || dupeResult.dupeId;
            
            try {
              // Stream each dupe's response
              let dupeResponse = '';
              
              await openaiService.generateStreamingResponseForSingleDupe(
                question,
                dupeResult.citations,
                dupeResult.dupeId,
                dupeName,
                {
                  model: 'gpt-4o',
                  maxTokens: 800, // Smaller per dupe
                  temperature: 0.4,
                  previousResponseId: previousResponseId
                },
                // Stream callback for this dupe
                (chunk: OpenAIStreamChunk) => {
                  try {
                    if (chunk.type === 'chunk' && chunk.content) {
                      dupeResponse += chunk.content;
                      // Stream chunk with dupe attribution
                      sendChunk(controller, encoder, {
                        type: 'chunk',
                        content: chunk.content,
                        metadata: {
                          dupeId: dupeResult.dupeId,
                          dupeName: dupeName,
                          ...chunk.metadata
                        }
                      });
                    } else if (chunk.type === 'complete') {
                      // Send completion for this dupe
                      sendChunk(controller, encoder, {
                        type: 'dupe_complete',
                        content: dupeResponse,
                        metadata: {
                          dupeId: dupeResult.dupeId,
                          dupeName: dupeName,
                          citationsCount: dupeResult.citations.length,
                          ...chunk.metadata
                        }
                      });
                    }
                  } catch (streamError) {
                    console.error(`[StreamingHandler] Dupe ${dupeResult.dupeId} stream error:`, streamError);
                  }
                }
              );

              return {
                dupeId: dupeResult.dupeId,
                dupeName: dupeName,
                response: dupeResponse,
                success: true
              };

            } catch (error) {
              console.error(`[StreamingHandler] Dupe ${dupeResult.dupeId} processing failed:`, error);
              
              // Send error for this specific dupe
              sendChunk(controller, encoder, {
                type: 'dupe_error',
                error: `Failed to process ${dupeName}: ${error instanceof Error ? error.message : 'Unknown error'}`,
                metadata: {
                  dupeId: dupeResult.dupeId,
                  dupeName: dupeName
                }
              });

              return {
                dupeId: dupeResult.dupeId,
                dupeName: dupeName,
                error: error instanceof Error ? error.message : 'Unknown error',
                success: false
              };
            }
          });

          // Wait for all dupes to complete
          const dupeResults = await Promise.allSettled(dupeProcessingPromises);
          
          // Send final completion
          const successfulDupes = dupeResults.filter(r => r.status === 'fulfilled' && r.value.success);
          const failedDupes = dupeResults.filter(r => r.status === 'rejected' || (r.status === 'fulfilled' && !r.value.success));

          sendChunk(controller, encoder, {
            type: 'complete',
            metadata: {
              totalDupes: validDupes.length,
              successfulDupes: successfulDupes.length,
              failedDupes: failedDupes.length,
              processingTimeMs: Date.now() - startTime
            }
          });

        } catch (error) {
          console.error('[StreamingHandler] Parallel processing failed:', error);
          sendChunk(controller, encoder, {
            type: 'error',
            error: error instanceof Error ? error.message : 'Unknown error occurred'
          });
        } finally {
          controller.close();
        }
      }
    });
  }

  
  
  
  
  
  /**
   * Create a streaming response for query results
   */
  // createQueryStream(queryData: ProcessedQueryData): ReadableStream {
  //   const {
  //     question,
  //     searchResults,
  //     dupeNameMap,
  //     dupeKBPairs,
  //     accessibleKBs,
  //     kbIds,
  //     previousResponseId,
  //     startTime
  //   } = queryData;

  //   // Store reference to class methods
  //   const sendChunk = this.sendChunk.bind(this);
  //   const openaiService = this.openaiService;

  //   return new ReadableStream({
  //     async start(controller) {
  //       const encoder = new TextEncoder();

  //       try {
  //         // Send initial metadata with citations
  //         const initialMetadata: StreamMetadata = {
  //           kb_count: kbIds.length,
  //           accessible_kb_count: accessibleKBs.length,
  //           dupes_queried: dupeKBPairs.length,
  //           citations_found: searchResults.citations.length,
  //           search_time_ms: Date.now() - startTime
  //         };

  //         sendChunk(controller, encoder, {
  //           type: 'metadata',
  //           citations: searchResults.citations.map(citation => ({
  //             text: citation.text,
  //             source: citation.source,
  //             score: citation.score || 0
  //           })),
  //           metadata: initialMetadata
  //         });

  //         // Generate AI response with streaming
  //         let finalCitations = searchResults.citations;

  //         await openaiService.generateStreamingResponseFromCitations(
  //           question,
  //           searchResults.citations,
  //           dupeNameMap,
  //           {
  //             model: 'gpt-4o',
  //             allQueriedDupeNames: Array.from(dupeNameMap.values()),
  //             maxTokens: 1000,
  //             temperature: 0.4,
  //             previousResponseId: previousResponseId
  //           },
  //           // Stream callback
  //           (chunk: OpenAIStreamChunk) => {
  //             try {
  //               if (chunk.type === 'complete' && chunk.correctedCitations) {
  //                 finalCitations = chunk.correctedCitations;
                  
  //                 // Send metadata event with corrected citations
  //                 const updatedMetadata: StreamMetadata = {
  //                   ...initialMetadata,
  //                   citations_found: finalCitations.length,
  //                   response_id: chunk.metadata?.response_id
  //                 };

  //                 sendChunk(controller, encoder, {
  //                   type: 'metadata',
  //                   citations: finalCitations.map(citation => ({
  //                     text: citation.text,
  //                     source: citation.source,
  //                     score: citation.score || 0
  //                   })),
  //                   metadata: updatedMetadata
  //                 });
                  
  //                 // Send completion without correctedCitations
  //                 sendChunk(controller, encoder, {
  //                   type: chunk.type,
  //                   content: chunk.content,
  //                   error: chunk.error
  //                 });
  //               } else {
  //                 sendChunk(controller, encoder, {
  //                   type: chunk.type,
  //                   content: chunk.content,
  //                   error: chunk.error
  //                 });
  //               }
  //             } catch (error) {
  //               console.error('[Streaming Handler] Error encoding chunk:', error);
  //             }
  //           }
  //         );

  //         // Send done event
  //         sendChunk(controller, encoder, { type: 'done' });
  //         controller.close();

  //       } catch (error) {
  //         console.error('[Streaming Handler] Stream error:', error);
          
  //         sendChunk(controller, encoder, {
  //           type: 'error',
  //           error: error instanceof Error ? error.message : 'Unknown error occurred'
  //         });
  //         controller.close();
  //       }
  //     },

  //     cancel() {
  //       console.log('[Streaming Handler] Stream cancelled by client');
  //     }
  //   });
  // }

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
