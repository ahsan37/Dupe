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
import { PINECONE_CONFIG, VOYAGE_CONFIG } from '@/lib/config/pinecone';
import { chunkText, generateVectorId, validateTextForEmbedding, preprocessText, estimateEmbeddingCost } from '@/lib/utils/text-processing';
import type { VectorRecord, VectorMetadata, SearchResponse, Citation, QueryResponse, IngestionResult, OperationResult } from '@/lib/types/pinecone';

class PineconeService {
  private client = pinecone;
  // Cache for index existence checks
  private indexExistsCache = new Map<string, { exists: boolean; timestamp: number }>();
  private readonly INDEX_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

  // ============================================================================
  // EMBEDDING OPERATIONS
  // ============================================================================

  
  async generateDenseEmbeddings(texts: string[]): Promise<number[][]> {
    try {
      console.log(`Generating dense embeddings using ${PINECONE_CONFIG.denseEmbedding.model}`);
      
      const response = await fetch(`${VOYAGE_CONFIG.baseUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${VOYAGE_CONFIG.apiKey}`
        },
        body: JSON.stringify({
          input: texts,
          model: PINECONE_CONFIG.denseEmbedding.model,
          input_type: 'document'
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json() as { data: Array<{ embedding: number[] }> };
      return data.data.map(item => item.embedding);
    } catch (error) {
      console.error('Dense embedding generation failed:', error);
      throw new Error(`Dense embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }


  async generateSparseEmbeddings(texts: string[]): Promise<Array<{ indices: number[]; values: number[] }>> {
    console.log(`Generating sparse embeddings using ${PINECONE_CONFIG.sparseEmbedding.model}`);   
    try {
        const response = await this.client.inference.embed(
            PINECONE_CONFIG.sparseEmbedding.model,
            texts,
            { input_type: 'passage', truncate: 'END' }  
        );
        
        return response.data.map(e => {
            if (!('sparseIndices' in e)) throw new Error('Missing sparse fields');
            const indices = e.sparseIndices as number[];
            const values  = e.sparseValues  as number[];
        
            if (indices.length > 1000) {                  
            const top = indices
                .map((idx, i) => ({ idx, val: values[i] }))
                .sort((a, b) => b.val - a.val)
                .slice(0, 1000);
            return {
                indices: top.map(t => t.idx),
                values : top.map(t => t.val)
            };
            }
            return { indices, values };
        });
  
    } catch (error) {
      console.error('Sparse embedding generation failed:', error);
      throw new Error(`Sparse embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }


  async generateQueryEmbedding(query: string): Promise<number[]> {
    try {
      console.log(`Generating query embedding using ${PINECONE_CONFIG.denseEmbedding.model}`);
      
      const response = await fetch(`${VOYAGE_CONFIG.baseUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${VOYAGE_CONFIG.apiKey}`
        },
        body: JSON.stringify({
          input: [query],
          model: PINECONE_CONFIG.denseEmbedding.model,
          input_type: 'query' 
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json() as { data: Array<{ embedding: number[] }> };
      
      if (!data.data || data.data.length === 0) {
        throw new Error('No embedding data returned for query');
      }

      return data.data[0].embedding;
    } catch (error) {
      console.error('Query embedding generation failed:', error);
      throw new Error(`Query embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async generateSparseQueryEmbedding(query: string): Promise<{ indices: number[]; values: number[] }> {
    try {
      console.log(`Generating sparse query embedding using ${PINECONE_CONFIG.sparseEmbedding.model}`);
      
      const response = await this.client.inference.embed(
        PINECONE_CONFIG.sparseEmbedding.model,
        [query],
        { 
          input_type: 'query',
          truncate: 'END' 
        }
      );

      const embedding = response.data[0];
      if ('sparseIndices' in embedding && 'sparseValues' in embedding) {
        return { 
          indices: embedding.sparseIndices as number[], 
          values: embedding.sparseValues as number[] 
        };
      }
      throw new Error('Expected sparse embedding with sparseIndices and sparseValues');
    } catch (error) {
      console.error('Sparse query embedding generation failed:', error);
      throw new Error(`Sparse query embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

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

  async searchVectors(indexName: string, queryVector: number[], options?: { topK?: number; filter?: Record<string, unknown>; }): Promise<SearchResponse> {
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

  /**
   * Merge and deduplicate dense and sparse search results
   */
  private fuseRRF(dense: SearchResponse, sparse: SearchResponse, k = 10): SearchResponse {
    const add = (arr: SearchResponse['matches']) =>
      arr.reduce((m, v, i) => m.set(v.id, (m.get(v.id) ?? 0) + 1 / (k + i)), new Map<string, number>());
  
    const scores = new Map([...add(dense.matches), ...add(sparse.matches)]);
  
    const merged = [...scores.entries()]
      .map(([id, score]) => {
        const src = dense.matches.find(m => m.id === id) ?? sparse.matches.find(m => m.id === id)!;
        return { ...src, score };
      })
      .sort((a, b) => b.score - a.score);
  
    return {
      matches: merged,
      namespace: dense.namespace,
      usage: { readUnits: (dense.usage?.readUnits || 0) + (sparse.usage?.readUnits || 0) }
    };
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
      const validation = validateTextForEmbedding(text);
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
        this.generateDenseEmbeddings(chunkResult.chunks),
        this.generateSparseEmbeddings(chunkResult.chunks)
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
        const costEstimate = estimateEmbeddingCost(cleanText);
        
        console.log(`[Pinecone] Hybrid ingestion completed successfully:`, {
          chunksProcessed: denseVectors.length,
          tokensUsed: chunkResult.totalTokens,
          cost: costEstimate.total.cost,
          vectorIds: denseVectors.map(v => v.id),
          denseVectors: denseVectors.length,
          sparseVectors: sparseVectors.length
        });
        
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
   * Query across knowledge bases using hybrid search (dense + sparse)
   * Now supports cross-dupe queries!
   */
  async queryKnowledgeBases(
    dupeKBPairs: Array<{ dupeId: string; kbIds: string[] }>, 
    question: string, 
    options: {
      topK?: number;
      minScore?: number;
      hybridAlpha?: number; // Weight for dense vs sparse (0.5 = equal weight)
    } = {}
  ): Promise<QueryResponse> {
    
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      
      // console.log(`[Pinecone] Starting hybrid cross-dupe search:`, {
      //   dupeKBPairs: dupeKBPairs.map(p => ({ dupeId: p.dupeId, kbCount: p.kbIds.length })),
      //   totalDupes: dupeKBPairs.length,
      //   question: question.substring(0, 100) + '...',
      //   namespace: PINECONE_CONFIG.getNamespace(),
      //   denseIndex: denseIndexName,
      //   sparseIndex: sparseIndexName,
      //   hybridAlpha
      // });

      // Generate both dense and sparse query embeddings in parallel
      const [denseQueryVector, sparseQueryVector] = await Promise.all([
        this.generateQueryEmbedding(question),
        this.generateSparseQueryEmbedding(question)
      ]);

      // Build filter for cross-dupe, cross-KB query
      const searchOptions = {
        topK: options.topK || 30, // Get more results for better merging
        filter: PINECONE_CONFIG.buildCrossQueryFilter(dupeKBPairs)
      };

      const [denseResults, sparseResults] = await Promise.all([
        this.searchVectors(denseIndexName, denseQueryVector, searchOptions),
        this.searchSparseVectors(sparseIndexName, sparseQueryVector, searchOptions)
      ]);


      // Merge and deduplicate results
      const mergedResults = this.fuseRRF(denseResults, sparseResults)

      // Process search results and apply final filtering
      const citations: Citation[] = mergedResults.matches
        .slice(0, options.topK || 10) // Limit to requested topK after merging
        .filter(match => (match.score || 0) >= (options.minScore || 0.008)) // Optimized for RRF scores
        .map(match => {
          const meta = match.metadata as VectorMetadata;
          return {
            text: typeof meta.text === 'string' ? meta.text : '',
            score: typeof match.score === 'number' ? match.score : 0,
            source: {
              title: typeof meta.title === 'string' ? meta.title : undefined,
              fileName: typeof meta.fileName === 'string' ? meta.fileName : undefined,
              kbId: typeof meta.kbId === 'string' ? meta.kbId : '',
              chunkIndex: typeof meta.chunkIndex === 'number' ? meta.chunkIndex : undefined,
              dupeId: typeof meta.dupeId === 'string' ? meta.dupeId : undefined, // Add dupeId for efficient lookup
            },
            metadata: meta
          };
        });

      
  

      return {
        answer: '', // Will be filled by OpenAI service
        citations,
        tokensUsed: 0, // Will be populated by OpenAI service
        generationTime: 0
      };

    } catch (error) {
      console.error('[Pinecone] Hybrid search failed:', error);
      throw new Error(`Hybrid search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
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

  // ============================================================================
  // BACKWARD COMPATIBILITY METHODS (for existing API routes)
  // ============================================================================

  /**
   * @deprecated Use ingestText() with dupeId instead
   */
  async ingestTextToPineconeIndex(
    kbId: string,
    text: string,
    metadata: {
      title?: string;
      fileName?: string;
      fileType?: string;
    } = {}
  ): Promise<IngestionResult> {
    // For backward compatibility, extract dupeId from kbId or use a default
    // This is a temporary solution until all API routes are updated
    const dupeId = 'legacy'; // You'll need to pass actual dupeId from the route
    
    console.warn(`[Pinecone] Using deprecated ingestTextToPineconeIndex. Please update to use ingestText() with dupeId.`);
    return this.ingestText(dupeId, kbId, text, metadata);
  }

  /**
   * @deprecated Use queryKnowledgeBases() with dupeKBPairs instead
   */
  async queryPineconeIndexes(
    kbIds: string[],
    question: string,
    options: {
      topK?: number;
      minScore?: number;
    } = {}
  ): Promise<QueryResponse> {
    const dupeKBPairs = [{ dupeId: 'legacy', kbIds }];
    
    console.warn(`[Pinecone] Using deprecated queryPineconeIndexes. Please update to use queryKnowledgeBases() with dupeKBPairs.`);
    return this.queryKnowledgeBases(dupeKBPairs, question, options);
  }

  /**
   * @deprecated Use deleteVectorItem() or deleteKnowledgeBaseContent() instead
   */
  async deletePineconeIndexContent(kbId: string, vectorIds: string[]): Promise<OperationResult> {
    console.warn(`[Pinecone] Using deprecated deletePineconeIndexContent. Please update to use deleteVectorItem() for specific chunks or deleteKnowledgeBaseContent() for entire KB.`);
    return this.deleteVectorItem(vectorIds);
  }

  // Legacy methods for old index name generation (deprecated)
  // generateEmbeddings = this.generateDenseEmbeddings.bind(this);
  // pineconeIndexExists = this.indexExists.bind(this);
}

export const pineconeService = new PineconeService();

// Backward compatibility exports
export const pineconeClient = pineconeService;
export const pineconeVectorService = pineconeService; 