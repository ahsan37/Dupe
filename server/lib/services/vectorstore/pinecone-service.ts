/**
 * Consolidated Pinecone Service
 * 
 * Purpose: Complete Pinecone integration for hybrid search
 * - Dense/sparse embeddings using Voyage AI + Pinecone models
 * - Single shared namespace for all vectors
 * - Cross-dupe and cross-KB querying capability
 * - Vector metadata includes dupeId for filtering
 * - Minimal API surface with maximum functionality
 * 
 * Hybrid Search Architecture:
 * - Dense Index: voyage-3-large embeddings for semantic search
 * - Sparse Index: pinecone-sparse-english-v0 for keyword/exact matching
 * - Same vector IDs used in both indexes for result linking
 * - Parallel operations for maximum performance
 * - Single namespace: 'global'
 * - Metadata includes dupeId, kbId, and content for filtering
 */

import { pinecone } from '@/lib/clients/pinecone';
import { PINECONE_CONFIG } from '@/lib/config/pinecone';
import { chunkText, generateVectorId, validateTextForEmbedding, preprocessText } from '@/lib/utils/text-processing';
import { embeddingService } from '@/lib/services/embeddings';
import type { VectorRecord, VectorMetadata, SearchResponse, IngestionResult, OperationResult } from '@/lib/types/pinecone';

class PineconeService {
  private client = pinecone;
  // Cache for index existence checks
  private indexExistsCache = new Map<string, { exists: boolean; timestamp: number }>();
  private readonly INDEX_CACHE_TTL = 10 * 60 * 1000; // 10 minutes



  // ============================================================================
  // INDEX OPERATIONS  
  // ============================================================================

  async indexExists(indexName: string): Promise<boolean> {
    try {
      const cached = this.indexExistsCache.get(indexName);
      if (cached && Date.now() - cached.timestamp < this.INDEX_CACHE_TTL) {
        return cached.exists;
      }

      const description = await this.client.describeIndex(indexName);
      const exists = description.status?.ready === true;
      
      if (exists) {
        this.indexExistsCache.set(indexName, {
          exists,
          timestamp: Date.now()
        });
      }
      
      return exists;
    } catch (error) {
      if (error instanceof Error && error.message.includes('404')) {
        return false;
      }
      throw error;
    }
  }

  // ============================================================================
  // VECTOR OPERATIONS
  // ============================================================================

  async upsertVectors(indexName: string, vectors: VectorRecord[]): Promise<OperationResult> {
    try {
      const namespace = PINECONE_CONFIG.getNamespace();
      console.log(`[Pinecone] Starting vector upsert to ${indexName} (namespace: ${namespace}):`, {
        vectorCount: vectors.length,
        firstVectorId: vectors[0]?.id,
        lastVectorId: vectors[vectors.length - 1]?.id
      });

      const index = this.client.index(indexName);
      const targetIndex = index.namespace(namespace);

      await targetIndex.upsert(vectors as Parameters<typeof targetIndex.upsert>[0]);
      
      console.log(`[Pinecone] Successfully upserted ${vectors.length} vectors`);
      return { 
        success: true, 
        data: { vectorCount: vectors.length } 
      };
    } catch (error) {
      console.error(`[Pinecone] Failed to upsert vectors:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        vectorCount: vectors.length,
        namespace: PINECONE_CONFIG.getNamespace()
      });
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  async searchDenseVectors(indexName: string, queryVector: number[], options?: { topK?: number; filter?: Record<string, unknown>; }): Promise<SearchResponse> {
    try {
      const namespace = PINECONE_CONFIG.getNamespace();
      const index = this.client.index(indexName);
      const targetIndex = index.namespace(namespace);

      const response = await targetIndex.query({
        vector: queryVector,
        topK: options?.topK || PINECONE_CONFIG.search.topK,
        includeMetadata: PINECONE_CONFIG.search.includeMetadata,
        includeValues: PINECONE_CONFIG.search.includeValues,
        filter: options?.filter,
      });

      return {
        matches: response.matches.map(match => ({
          id: match.id,
          score: match.score || 0,
          metadata: match.metadata as VectorMetadata,
          values: match.values,
        })),
        namespace: namespace,
        usage: response.usage ? { readUnits: response.usage.readUnits ?? 0 } : undefined,
      };
    } catch (error) {
      console.error(`Search failed in ${indexName}:`, error);
      throw new Error(`Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Search sparse vectors in an index
   */
  async searchSparseVectors(indexName: string, queryVector: { indices: number[]; values: number[] }, options?: { topK?: number; filter?: Record<string, unknown>; }): Promise<SearchResponse> {
    try {
      const namespace = PINECONE_CONFIG.getNamespace();
      const index = this.client.index(indexName);
      const targetIndex = index.namespace(namespace);

      const queryParams = {
        sparseVector: {
          indices: queryVector.indices,
          values: queryVector.values
        },
        topK: options?.topK || PINECONE_CONFIG.search.topK,
        includeMetadata: PINECONE_CONFIG.search.includeMetadata,
        includeValues: PINECONE_CONFIG.search.includeValues,
        filter: options?.filter,
      };
      
      const response = await targetIndex.query(queryParams as Parameters<typeof targetIndex.query>[0]);

      return {
        matches: response.matches.map(match => ({
          id: match.id,
          score: match.score || 0,
          metadata: match.metadata as VectorMetadata,
          values: match.values,
        })),
        namespace: namespace,
        usage: response.usage ? { readUnits: response.usage.readUnits ?? 0 } : undefined,
      };
    } catch (error) {
      console.error(`Sparse search failed in ${indexName}:`, error);
      throw new Error(`Sparse search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }




  // ============================================================================
  // HIGH-LEVEL BUSINESS OPERATIONS
  // ============================================================================

  /**
   * Ingest text into the shared indexes with user namespace
   */
  async ingestText(
    dupeId: string, 
    kbId: string,   
    text: string,
    metadata: {
      title?: string;
      fileName?: string;
      fileType?: string;
    } = {}
  ): Promise<IngestionResult> {
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      
      console.log(`[Pinecone] Starting hybrid text ingestion:`, {
        dupeId,
        kbId,
        textLength: text.length,
        namespace: PINECONE_CONFIG.getNamespace(),
        title: metadata.title,
        denseIndex: denseIndexName,
        sparseIndex: sparseIndexName
      });
      
      // Validate text
      const validation = await validateTextForEmbedding(text);
      if (!validation.valid) {
        return {
          success: false,
          error: `Text validation failed: ${validation.errors.join(', ')}`
        };
      }

      // Process and chunk text
      const cleanText = preprocessText(text);
      const chunkResult = await chunkText(cleanText, metadata.fileType);
      
      console.log(`[Pinecone] Text chunking completed:`, {
        chunks: chunkResult.chunks.length,
        totalTokens: chunkResult.totalTokens,
        oversizedChunks: chunkResult.oversizedChunks.length
      });

      if (chunkResult.oversizedChunks.length > 0) {
        console.warn(`[Pinecone] Found ${chunkResult.oversizedChunks.length} oversized chunks`);
      }

      // Generate both dense and sparse embeddings in parallel
      console.log(`[Pinecone] Generating both dense and sparse embeddings for ${chunkResult.chunks.length} chunks...`);
      const startTime = Date.now();
      
      const [denseEmbeddings, sparseEmbeddings] = await Promise.all([
        embeddingService.generateDenseEmbeddings(chunkResult.chunks),
        embeddingService.generateSparseEmbeddings(chunkResult.chunks)
      ]);
      
      const embeddingDuration = Date.now() - startTime;
      console.log(`[Pinecone] Generated both dense and sparse embeddings in ${embeddingDuration}ms`);

      // Validate required IDs
      if (!dupeId || !kbId) {
        return {
          success: false,
          error: 'Both dupeId and kbId are required for vector ingestion'
        };
      }

      // Create vector records for both indexes (using same IDs for linking)
      const baseMetadata: VectorMetadata = {
        dupeId,
        kbId,
        text: '', // will be overwritten per chunk
        title: metadata.title,
        fileName: metadata.fileName,
        fileType: metadata.fileType,
        createdAt: new Date().toISOString(),
      };

      const denseVectors: VectorRecord[] = chunkResult.chunks.map((chunk, index) => ({
        id: generateVectorId(),
        values: denseEmbeddings[index],
        metadata: {
          ...baseMetadata,
          text: chunk,
          chunkIndex: index,
          totalChunks: chunkResult.chunks.length
        }
      }));

      // Create sparse vectors with same IDs for linking
      const sparseVectors = chunkResult.chunks.map((chunk, index) => ({
        id: denseVectors[index].id, 
        sparseValues: { 
          indices: sparseEmbeddings[index].indices,
          values: sparseEmbeddings[index].values
        },
        metadata: {
          ...baseMetadata,
          text: chunk,
          chunkIndex: index,
          totalChunks: chunkResult.chunks.length
        }
      }));

      console.log(`[Pinecone] Upserting to both dense and sparse indexes in parallel...`);
      const upsertStartTime = Date.now();
      
      const [denseResult, sparseResult] = await Promise.all([
        this.upsertVectors(denseIndexName, denseVectors),
        this.upsertVectors(sparseIndexName, sparseVectors as unknown as VectorRecord[])
      ]);
      
      const upsertDuration = Date.now() - upsertStartTime;
      console.log(`[Pinecone] Completed parallel upserts in ${upsertDuration}ms`);

      if (denseResult.success && sparseResult.success) {
        
        return {
          success: true,
          data: {
            vectorIds: denseVectors.map(v => v.id),
            chunksProcessed: denseVectors.length,
            tokensUsed: chunkResult.totalTokens
          }
        };
      } else {
        const errors = [
          !denseResult.success && `Dense: ${denseResult.error}`,
          !sparseResult.success && `Sparse: ${sparseResult.error}`
        ].filter(Boolean);
        
        return {
          success: false,
          error: `Hybrid upsert failed: ${errors.join(', ')}`
        };
      }

    } catch (error) {
      console.error(`[Pinecone] Ingestion failed:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        dupeId,
        kbId,
        textLength: text.length
      });
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }



  /**
   * Delete vector items (chunks) by ID from both dense and sparse indexes
   * This is what users call when they want to delete specific content chunks
   */
  async deleteVectorItem(vectorIds: string[]): Promise<OperationResult> {
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      const namespace = PINECONE_CONFIG.getNamespace();

      console.log(`[Pinecone] Deleting ${vectorIds.length} vector items from both indexes`);

      // Delete from both indexes in parallel
      const deleteFromIndex = async (indexName: string) => {
        try {
          const index = this.client.index(indexName);
          const targetIndex = index.namespace(namespace);
          await targetIndex.deleteMany(vectorIds);
          return { success: true };
        } catch (error) {
          return { 
            success: false, 
            error: error instanceof Error ? error.message : 'Unknown error' 
          };
        }
      };

      const [denseResult, sparseResult] = await Promise.all([
        deleteFromIndex(denseIndexName),
        deleteFromIndex(sparseIndexName)
      ]);

      if (denseResult.success && sparseResult.success) {
        console.log(`[Pinecone] Successfully deleted ${vectorIds.length} vector items`);
        return { success: true };
      } else {
        const errors = [
          !denseResult.success && `Dense: ${denseResult.error}`,
          !sparseResult.success && `Sparse: ${sparseResult.error}`
        ].filter(Boolean);
        
        return {
          success: false,
          error: `Vector item deletion failed: ${errors.join(', ')}`
        };
      }
    } catch (error) {
      console.error(`Failed to delete vector items:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Delete ALL content from a specific knowledge base (both dense and sparse indexes)
   * Uses metadata filtering to delete all vectors with matching dupeId and kbId
   */
  async deleteKnowledgeBaseContent(dupeId: string, kbId: string): Promise<OperationResult> {
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();

      console.log(`[Pinecone] Deleting ALL content from KB ${kbId} for dupe ${dupeId}`);

      // Delete all vectors matching the dupeId and kbId filter
      const filter = { dupeId, kbId };
      
      const [denseResult, sparseResult] = await Promise.all([
        this.deleteByFilter(denseIndexName, filter),
        this.deleteByFilter(sparseIndexName, filter)
      ]);

      if (denseResult.success && sparseResult.success) {
        console.log(`[Pinecone] Successfully deleted all content from KB ${kbId}`);
        return { success: true };
      } else {
        const errors = [
          !denseResult.success && `Dense: ${denseResult.error}`,
          !sparseResult.success && `Sparse: ${sparseResult.error}`
        ].filter(Boolean);
        
        return {
          success: false,
          error: `KB content deletion failed: ${errors.join(', ')}`
        };
      }
    } catch (error) {
      console.error(`Failed to delete content from KB ${kbId}:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Delete vectors by metadata filter (helper method)
   */
  private async deleteByFilter(indexName: string, filter: Record<string, unknown>): Promise<OperationResult> {
    try {
      const namespace = PINECONE_CONFIG.getNamespace();
      const index = this.client.index(indexName);
      const targetIndex = index.namespace(namespace);

      await targetIndex.deleteMany({ filter });
      
      return { success: true };
    } catch (error) {
      console.error(`Failed to delete by filter in ${indexName}:`, error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Test connection to Pinecone
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.client.listIndexes();
      console.log('Pinecone connection successful');
      return true;
    } catch (error) {
      console.error('Pinecone connection failed:', error);
      return false;
    }
  }

}

export const pineconeService = new PineconeService();

