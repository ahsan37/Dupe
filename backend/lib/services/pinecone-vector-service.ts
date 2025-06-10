/**
 * Pinecone Vector Service
 * 
 * Purpose: High-level business logic for Pinecone vector operations
 * - Ingest documents and text into Pinecone indexes
 * - Perform vector search and RAG queries
 * - Manage Pinecone indexes for knowledge bases
 * - Handle type mapping between our interfaces and Pinecone SDK
 */

import { pineconeClient } from './pinecone-client';
import { 
  chunkText, 
  generateVectorId, 
  validateTextForEmbedding, 
  preprocessText,
  estimateEmbeddingCost 
} from '@/lib/utils/text-processing';
import type { 
  VectorRecord, 
  VectorMetadata, 
  Citation, 
  QueryResponse, 
  IngestionResult, 
  OperationResult 
} from '@/lib/types/pinecone';

export class PineconeVectorService {

  /**
   * Create a new knowledge base (Pinecone index)
   */
  async createPineconeIndex(kbId: string): Promise<OperationResult> {
    const indexName = this.getIndexName(kbId);
    
    try {
      const exists = await pineconeClient.indexExists(indexName);
      if (exists) {
        return { 
          success: false, 
          error: `Knowledge base ${kbId} already exists` 
        };
      }

      const result = await pineconeClient.createIndex(indexName);
      
      if (result.success) {
        console.log(`Created knowledge base: ${kbId} (index: ${indexName})`);
      }
      
      return result;
    } catch (error) {
      console.error(`Failed to create knowledge base ${kbId}:`, error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }


  async ingestTextToPineconeIndex(
    kbId: string,
    text: string,
    metadata: {
      title?: string;
      fileName?: string;
      fileType?: string;
    } = {}
  ): Promise<IngestionResult> {
    try {
      const indexName = this.getIndexName(kbId);
      console.log(`[Pinecone] Starting text ingestion for KB ${kbId}:`, {
        textLength: text.length,
        title: metadata.title,
        fileName: metadata.fileName,
        fileType: metadata.fileType
      });
      
      const validation = validateTextForEmbedding(text);
      if (!validation.valid) {
        console.error(`[Pinecone] Text validation failed for KB ${kbId}:`, {
          errors: validation.errors,
          textLength: text.length
        });
        return {
          success: false,
          error: `Text validation failed: ${validation.errors.join(', ')}`
        };
      }

      validation.warnings.forEach(warning => {
        console.warn(`[Pinecone] Text ingestion warning for KB ${kbId}: ${warning}`);
      });

      const cleanText = preprocessText(text);
      const chunkResult = chunkText(cleanText);
      
      console.log(`[Pinecone] Text chunking results for KB ${kbId}:`, {
        totalChunks: chunkResult.chunks.length,
        oversizedChunks: chunkResult.oversizedChunks.length,
        totalTokens: chunkResult.totalTokens
      });

      if (chunkResult.oversizedChunks.length > 0) {
        console.warn(`[Pinecone] Found ${chunkResult.oversizedChunks.length} oversized chunks that may fail embedding for KB ${kbId}`);
      }

      const costEstimate = estimateEmbeddingCost(cleanText);
      console.log(`[Pinecone] Embedding cost estimate for KB ${kbId}:`, {
        tokens: costEstimate.tokens,
        cost: costEstimate.cost
      });

      console.log(`[Pinecone] Generating embeddings for ${chunkResult.chunks.length} chunks...`);
      const startTime = Date.now();
      const embeddings = await pineconeClient.generateEmbeddings(chunkResult.chunks);
      const embeddingDuration = Date.now() - startTime;
      console.log(`[Pinecone] Generated embeddings in ${embeddingDuration}ms`);

      const vectors: VectorRecord[] = chunkResult.chunks.map((chunk, index) => ({
        id: generateVectorId(),
        values: embeddings[index],
        metadata: {
          text: chunk,
          title: metadata.title,
          kbId: kbId,
          chunkIndex: index,
          totalChunks: chunkResult.chunks.length,
          fileName: metadata.fileName,
          fileType: metadata.fileType,
          createdAt: new Date().toISOString(),
        }
      }));

      console.log(`[Pinecone] Starting vector upsert for KB ${kbId}...`);
      const upsertResult = await pineconeClient.upsertVectors(
        indexName, 
        vectors,
        kbId 
      );

      if (upsertResult.success) {
        console.log(`[Pinecone] Successfully ingested text into KB ${kbId}:`, {
          chunksProcessed: vectors.length,
          tokensUsed: chunkResult.totalTokens,
          vectorIds: vectors.map(v => v.id)
        });
        return {
          success: true,
          data: {
            vectorIds: vectors.map(v => v.id),
            chunksProcessed: vectors.length,
            tokensUsed: chunkResult.totalTokens
          }
        };
      } else {
        console.error(`[Pinecone] Failed to upsert vectors for KB ${kbId}:`, {
          error: upsertResult.error,
          chunksAttempted: vectors.length
        });
        return {
          success: false,
          error: upsertResult.error || 'Failed to upsert vectors'
        };
      }

    } catch (error) {
      console.error(`[Pinecone] Text ingestion failed for KB ${kbId}:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        textLength: text.length,
        metadata
      });
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Query knowledge bases using RAG
   */
  async queryPineconeIndexes(
    kbIds: string[],
    question: string,
    options: {
      topK?: number;
      minScore?: number;
    } = {}
  ): Promise<QueryResponse> {
    const startTime = Date.now();
    
    try {
      console.log(`Generating query embedding for: "${question}"`);
      const queryVector = await pineconeClient.generateQueryEmbedding(question);
      const embeddingTime = Date.now() - startTime;
      console.log(`Query embedding generated in ${embeddingTime}ms`);

      // Parallel search across all knowledge bases
      const searchStartTime = Date.now();
      const searchPromises = kbIds.map(async (kbId) => {
        const indexName = this.getIndexName(kbId);
        
        try {
          // Skip existence check for performance - we already verified in route
          const searchResponse = await pineconeClient.searchVectors(
            indexName,
            queryVector,
            {
              topK: Math.ceil((options.topK || 5) / kbIds.length) + 2, // Get a few extra per KB
              namespace: kbId
            }
          );

          const citations = searchResponse.matches
            .filter(match => (match.score || 0) >= (options.minScore || 0.7))
            .map(match => ({
              text: (match.metadata as VectorMetadata)?.text || '',
              score: match.score || 0,
              source: {
                title: (match.metadata as VectorMetadata)?.title,
                fileName: (match.metadata as VectorMetadata)?.fileName,
                kbId: kbId,
                chunkIndex: (match.metadata as VectorMetadata)?.chunkIndex,
              },
              metadata: match.metadata as VectorMetadata
            }));

          console.log(`KB ${kbId}: Found ${citations.length} citations above score threshold`);
          return citations;
        } catch (error) {
          console.error(`Search failed for KB ${kbId}:`, error);
          return [];
        }
      });

      const allSearchResults = await Promise.all(searchPromises);
      const allCitations: Citation[] = allSearchResults.flat();
      const searchTime = Date.now() - searchStartTime;
      console.log(`Parallel searches completed in ${searchTime}ms`);

      // Get top citations by score, but limit to reasonable number for AI processing
      const maxCitations = Math.min(options.topK || 5, 8); // Cap at 8 for performance
      const topCitations = allCitations
        .sort((a, b) => b.score - a.score)
        .slice(0, maxCitations);

      console.log(`Selected top ${topCitations.length} citations from ${allCitations.length} total`);

      if (topCitations.length === 0) {
        return {
          answer: "I couldn't find any relevant information in the knowledge bases to answer your question.",
          citations: [],
          tokensUsed: 0,
          searchTime: Date.now() - startTime,
          generationTime: 0
        };
      }

      // Return just the citations - OpenAI processing happens in the service
      const totalTime = Date.now() - startTime;
      console.log(`Query completed in ${totalTime}ms (embedding: ${embeddingTime}ms, search: ${searchTime}ms)`);

      return {
        answer: '', // Will be filled by OpenAI service
        citations: topCitations,
        tokensUsed: 0, // Will be populated by OpenAI service
        searchTime: totalTime,
        generationTime: 0
      };

    } catch (error) {
      console.error('Query failed:', error);
      throw new Error(`Query failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Delete content from a knowledge base
   */
  async deletePineconeIndexContent(kbId: string, vectorIds: string[]): Promise<OperationResult> {
    try {
      const indexName = this.getIndexName(kbId);
      return await pineconeClient.deleteVectors(indexName, vectorIds, kbId);
    } catch (error) {
      console.error(`Failed to delete content from KB ${kbId}:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get knowledge base statistics
   */
  async getPineconeIndexStats(kbId: string): Promise<Record<string, unknown>> {
    try {
      const indexName = this.getIndexName(kbId);
      return await pineconeClient.getIndexStats(indexName, kbId);
    } catch (error) {
      console.error(`Failed to get stats for KB ${kbId}:`, error);
      throw error;
    }
  }

 
  async pineconeIndexExists(kbId: string): Promise<boolean> {
    const indexName = this.getIndexName(kbId);
    return await pineconeClient.indexExists(indexName);
  }

  async deletePineconeIndex(kbId: string): Promise<OperationResult> {
    const indexName = this.getIndexName(kbId);
    return await pineconeClient.deleteIndex(indexName);
  }

  // Helper methods

  private getIndexName(kbId: string): string {
    return `kb-${kbId}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  }

  private generateSimpleAnswer(question: string, citations: Citation[]): string {
    // Simple placeholder until LLM integration
    const contextText = citations
      .slice(0, 3) // Use top 3 citations
      .map((citation, index) => `[${index + 1}] ${citation.text}`)
      .join('\n\n');

    return `Based on the available information:\n\n${contextText}\n\nNote: This is a simple response. LLM integration needed for better answers.`;
  }
}

// Export singleton instance
export const pineconeVectorService = new PineconeVectorService(); 