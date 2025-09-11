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
   * Create a streaming response with per-dupe processing
   * Each dupe builds upon the previous responses in order
   */
  createDupeStream(queryData: ProcessedQueryData): ReadableStream {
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
              error: 'No dupe results available for processing'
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

          // Track conversation history for building upon previous responses
          const conversationHistory: Array<{ dupeName: string; content: string }> = [];
          const processedDupes: Array<{
            dupeId: string;
            dupeName: string;
            response: string;
            success: boolean;
            error?: string;
          }> = [];

          // Process each dupe sequentially
          for (let i = 0; i < validDupes.length; i++) {
            const dupeResult = validDupes[i];
            const dupeName = dupeNameMap.get(dupeResult.dupeId) || dupeResult.dupeId;
            
            try {
              console.log(`[StreamingHandler] Processing dupe ${i + 1}/${validDupes.length}: ${dupeName}`);
              if (conversationHistory.length > 0) {
                console.log(`[StreamingHandler] ${dupeName} will consider ${conversationHistory.length} previous response(s) for topic relevance`);
              }
              
              // Stream this dupe's response
              let dupeResponse = '';
              
              await openaiService.generateStreamingResponseForDupe(
                question,
                dupeResult.citations,
                dupeResult.dupeId,
                dupeName,
                conversationHistory, // Pass conversation history
                {
                  model: 'gpt-4o',
                  maxTokens: 800, // Smaller per dupe since we're building incrementally
                  temperature: 0.4,
                  previousResponseId: previousResponseId
                },
                // Stream callback for this dupe
                (chunk: OpenAIStreamChunk) => {
                  try {
                    if (chunk.type === 'chunk' && chunk.content) {
                      dupeResponse += chunk.content;
                      // Stream chunk with dupe attribution and sequence info
                      sendChunk(controller, encoder, {
                        type: 'chunk',
                        content: chunk.content,
                        metadata: {
                          dupeId: dupeResult.dupeId,
                          dupeName: dupeName,
                          sequencePosition: i + 1,
                          totalDupes: validDupes.length,
                          ...chunk.metadata
                        }
                      });
                    } else if (chunk.type === 'complete') {
                      // Send completion for this dupe, include this dupe's citations
                      sendChunk(controller, encoder, {
                        type: 'dupe_complete',
                        content: dupeResponse,
                        citations: dupeResult.citations.map(c => ({
                          text: c.text,
                          source: c.source,
                          score: c.score || 0
                        })),
                        metadata: {
                          dupeId: dupeResult.dupeId,
                          dupeName: dupeName,
                          sequencePosition: i + 1,
                          totalDupes: validDupes.length,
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

              // Add this response to conversation history for next dupe
              if (dupeResponse.trim()) {
                conversationHistory.push({
                  dupeName: dupeName,
                  content: dupeResponse.trim()
                });
              }

              processedDupes.push({
                dupeId: dupeResult.dupeId,
                dupeName: dupeName,
                response: dupeResponse,
                success: true
              });

              console.log(`[StreamingHandler] Completed dupe ${i + 1}/${validDupes.length}: ${dupeName}`);

            } catch (error) {
              console.error(`[StreamingHandler] Dupe ${dupeResult.dupeId} processing failed:`, error);
              
              // Send error for this specific dupe
              sendChunk(controller, encoder, {
                type: 'dupe_error',
                error: `Failed to process ${dupeName}: ${error instanceof Error ? error.message : 'Unknown error'}`,
                metadata: {
                  dupeId: dupeResult.dupeId,
                  dupeName: dupeName,
                  sequencePosition: i + 1,
                  totalDupes: validDupes.length
                }
              });

              processedDupes.push({
                dupeId: dupeResult.dupeId,
                dupeName: dupeName,
                response: '',
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
              });
            }
          }

          // Send final completion with summary
          const successfulDupes = processedDupes.filter(d => d.success);
          const failedDupes = processedDupes.filter(d => !d.success);

          sendChunk(controller, encoder, {
            type: 'complete',
            metadata: {
              totalDupes: validDupes.length,
              successfulDupes: successfulDupes.length,
              failedDupes: failedDupes.length,
              processingTimeMs: Date.now() - startTime,
              processingMode: 'sequential',
              conversationHistoryLength: conversationHistory.length
            }
          });

        } catch (error) {
          console.error('[StreamingHandler] Stream processing failed:', error);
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
