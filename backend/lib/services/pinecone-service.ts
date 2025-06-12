/**
 * Consolidated Pinecone Service
 * 
 * Purpose: Complete Pinecone integration for hybrid search
 * - Dense/sparse embeddings using Voyage AI + Pinecone models
 * - Shared indexes with user namespaces
 * - Text ingestion with advanced chunking
 * - Vector search and RAG operations
 * - Minimal API surface with maximum functionality
 * 
 * Hybrid Search Architecture:
 * - Dense Index: voyage-3-large embeddings for semantic search
 * - Sparse Index: pinecone-sparse-english-v0 for keyword/exact matching
 * - Same vector IDs used in both indexes for result linking
 * - Parallel operations for maximum performance
 * - Namespace per user: dupe-{dupeId}
 * - Metadata includes both dupeId and kbId for filtering
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { PINECONE_CONFIG, VOYAGE_CONFIG } from '@/lib/config/pinecone';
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
  SearchResponse, 
  Citation, 
  QueryResponse, 
  IngestionResult, 
  OperationResult 
} from '@/lib/types/pinecone';

class PineconeService {
  private client: Pinecone;
  // Cache for index existence checks
  private indexExistsCache = new Map<string, { exists: boolean; timestamp: number }>();
  private readonly INDEX_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

  constructor() {
    this.client = new Pinecone({
      apiKey: PINECONE_CONFIG.apiKey,
    });
  }

  // ============================================================================
  // EMBEDDING OPERATIONS
  // ============================================================================

  /**
   * Generate dense embeddings using Voyage AI directly
   */
  async generateDenseEmbeddings(texts: string[]): Promise<number[][]> {
    try {
      console.log(`Generating dense embeddings for ${texts.length} texts using ${PINECONE_CONFIG.denseEmbedding.model}`);
      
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

  /**
   * Generate sparse embeddings using Pinecone's model
   */
  async generateSparseEmbeddings(texts: string[]): Promise<Array<{ indices: number[]; values: number[] }>> {
    try {
    // 1️⃣ snake-case param
        const response = await this.client.inference.embed(
            PINECONE_CONFIG.sparseEmbedding.model,
            texts,
            { input_type: 'passage', truncate: 'END' }   // <-- input_type
        );
        
        // 2️⃣ cap ≥1000 nnz
        return response.data.map(e => {
            if (!('sparseIndices' in e)) throw new Error('Missing sparse fields');
            const indices = e.sparseIndices as number[];
            const values  = e.sparseValues  as number[];
        
            if (indices.length > 1000) {                 // Pinecone limit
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

  /**
   * Generate query embedding using Voyage AI directly
   */
  async generateQueryEmbedding(query: string): Promise<number[]> {
    try {
      console.log(`Generating query embedding using ${PINECONE_CONFIG.denseEmbedding.model}`);
      const startTime = Date.now();
      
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

      const duration = Date.now() - startTime;
      console.log(`Query embedding generated in ${duration}ms`);
      return data.data[0].embedding;
    } catch (error) {
      console.error('Query embedding generation failed:', error);
      throw new Error(`Query embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ============================================================================
  // INDEX OPERATIONS  
  // ============================================================================

  /**
   * Check if an index exists (with caching)
   */
  async indexExists(indexName: string): Promise<boolean> {
    try {
      // Check cache first
      const cached = this.indexExistsCache.get(indexName);
      if (cached && Date.now() - cached.timestamp < this.INDEX_CACHE_TTL) {
        return cached.exists;
      }

      const description = await this.client.describeIndex(indexName);
      const exists = description.status?.ready === true;
      
      // Only cache positive results
      if (exists) {
        this.indexExistsCache.set(indexName, {
          exists,
          timestamp: Date.now()
        });
      }
      
      return exists;
    } catch (error) {
      // If it's a 404, the index definitely doesn't exist
      if (error instanceof Error && error.message.includes('404')) {
        return false;
      }
      throw error;
    }
  }



  // ============================================================================
  // VECTOR OPERATIONS
  // ============================================================================

  /**
   * Upsert vectors to an index with required namespace
   */
  async upsertVectors(
    indexName: string, 
    vectors: VectorRecord[], 
    namespace: string
  ): Promise<OperationResult> {
    try {
      console.log(`[Pinecone] Starting vector upsert to ${indexName} (namespace: ${namespace}):`, {
        vectorCount: vectors.length,
        firstVectorId: vectors[0]?.id,
        lastVectorId: vectors[vectors.length - 1]?.id
      });

      const startTime = Date.now();
      const index = this.client.index(indexName);
      const targetIndex = index.namespace(namespace);

      await targetIndex.upsert(vectors as Parameters<typeof targetIndex.upsert>[0]);
      
      const duration = Date.now() - startTime;
      console.log(`[Pinecone] Successfully upserted ${vectors.length} vectors in ${duration}ms`);
      return { 
        success: true, 
        data: { vectorCount: vectors.length } 
      };
    } catch (error) {
      console.error(`[Pinecone] Failed to upsert vectors:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        vectorCount: vectors.length,
        namespace
      });
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Search vectors in an index with required namespace
   */
  async searchVectors(
    indexName: string,
    queryVector: number[],
    namespace: string,
    options?: {
      topK?: number;
      filter?: Record<string, unknown>;
    }
  ): Promise<SearchResponse> {
    try {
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
   * Generate sparse query embedding and search sparse index
   */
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

  /**
   * Search sparse vectors in an index with required namespace
   */
  async searchSparseVectors(
    indexName: string,
    queryVector: { indices: number[]; values: number[] },
    namespace: string,
    options?: {
      topK?: number;
      filter?: Record<string, unknown>;
    }
  ): Promise<SearchResponse> {
    try {
      const index = this.client.index(indexName);
      const targetIndex = index.namespace(namespace);

      // TypeScript workaround: Pinecone SDK types require vector parameter even for sparse-only queries
      // According to Pinecone docs, sparse-only queries should work without vector parameter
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
  private fuseRRF(
    dense: SearchResponse,
    sparse: SearchResponse,
    k = 60               // RRF hyper-parameter
  ): SearchResponse {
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
  

  /**
   * Delete vectors from an index with required namespace
   */
  async deleteVectors(
    indexName: string, 
    vectorIds: string[], 
    namespace: string
  ): Promise<OperationResult> {
    try {
      const index = this.client.index(indexName);
      const targetIndex = index.namespace(namespace);

      await targetIndex.deleteMany(vectorIds);
      
      console.log(`Deleted ${vectorIds.length} vectors from ${indexName}`);
      return { success: true };
    } catch (error) {
      console.error(`Failed to delete vectors from ${indexName}:`, error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // ============================================================================
  // HIGH-LEVEL BUSINESS OPERATIONS
  // ============================================================================

  /**
   * Ingest text into the shared indexes with user namespace
   */
  async ingestText(
    dupeId: string, // User's dupe namespace
    kbId: string,   // Knowledge base ID
    text: string,
    metadata: {
      title?: string;
      fileName?: string;
      fileType?: string;
    } = {}
  ): Promise<IngestionResult> {
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      const namespace = `dupe-${dupeId}`; 
      
      console.log(`[Pinecone] Starting hybrid text ingestion:`, {
        dupeId,
        kbId,
        textLength: text.length,
        namespace,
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
      const baseMetadata = {
        title: metadata.title,
        kbId: kbId,
        dupeId: dupeId,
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
          totalChunks: chunkResult.chunks.length,
        }
      }));

      // Create sparse vectors with same IDs for linking
      const sparseVectors = chunkResult.chunks.map((chunk, index) => ({
        id: denseVectors[index].id, // Use same ID for linking dense and sparse
        sparseValues: {
          indices: sparseEmbeddings[index].indices,
          values: sparseEmbeddings[index].values
        },
        metadata: {
          ...baseMetadata,
          text: chunk,
          chunkIndex: index,
          totalChunks: chunkResult.chunks.length,
        }
      }));

      // Upsert to both indexes in parallel
      console.log(`[Pinecone] Upserting to both dense and sparse indexes in parallel...`);
      const upsertStartTime = Date.now();
      
      const [denseResult, sparseResult] = await Promise.all([
        this.upsertVectors(denseIndexName, denseVectors, namespace),
        this.upsertVectors(sparseIndexName, sparseVectors as unknown as VectorRecord[], namespace)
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
   */
  async queryKnowledgeBases(
    dupeId: string,
    kbIds: string[],
    question: string,
    options: {
      topK?: number;
      minScore?: number;
      hybridAlpha?: number; // Weight for dense vs sparse (0.5 = equal weight)
    } = {}
  ): Promise<QueryResponse> {
    const startTime = Date.now();
    
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      const namespace = `dupe-${dupeId}`;
      const hybridAlpha = options.hybridAlpha ?? 0.5;
      
      console.log(`[Pinecone] Starting hybrid search:`, {
        dupeId,
        kbIds,
        question: question.substring(0, 100) + '...',
        namespace,
        denseIndex: denseIndexName,
        sparseIndex: sparseIndexName,
        hybridAlpha
      });

      // Generate both dense and sparse query embeddings in parallel
      const embeddingStartTime = Date.now();
      const [denseQueryVector, sparseQueryVector] = await Promise.all([
        this.generateQueryEmbedding(question),
        this.generateSparseQueryEmbedding(question)
      ]);
      const embeddingTime = Date.now() - embeddingStartTime;

      // Search both indexes in parallel
      const searchStartTime = Date.now();
      const searchOptions = {
        topK: options.topK || 40, // Get more results for better merging
        filter: kbIds.length > 0 ? { kbId: { $in: kbIds } } : undefined
      };

      const [denseResults, sparseResults] = await Promise.all([
        this.searchVectors(denseIndexName, denseQueryVector, namespace, searchOptions),
        this.searchSparseVectors(sparseIndexName, sparseQueryVector, namespace, searchOptions)
      ]);

      const searchTime = Date.now() - searchStartTime;

      // Merge and deduplicate results
      const mergeStartTime = Date.now();
      const mergedResults = this.fuseRRF(denseResults, sparseResults)
      const mergeTime = Date.now() - mergeStartTime;

      // Process search results and apply final filtering
      const citations: Citation[] = mergedResults.matches
        .slice(0, options.topK || 10) // Limit to requested topK after merging
        .filter(match => (match.score || 0) >= (options.minScore || 0.008)) // Optimized for RRF scores
        .map(match => ({
          text: (match.metadata as VectorMetadata)?.text || '',
          score: match.score || 0,
          source: {
            title: (match.metadata as VectorMetadata)?.title,
            fileName: (match.metadata as VectorMetadata)?.fileName,
            kbId: (match.metadata as VectorMetadata)?.kbId,
            chunkIndex: (match.metadata as VectorMetadata)?.chunkIndex,
          },
          metadata: match.metadata as VectorMetadata
        }));

      const totalTime = Date.now() - startTime;
      
      console.log(`[Pinecone] Hybrid search completed:`, {
        totalTime: `${totalTime}ms`,
        embeddingTime: `${embeddingTime}ms`,
        searchTime: `${searchTime}ms`,
        mergeTime: `${mergeTime}ms`,
        denseResults: denseResults.matches.length,
        sparseResults: sparseResults.matches.length,
        mergedResults: mergedResults.matches.length,
        finalCitations: citations.length,
        hybridAlpha
      });

      return {
        answer: '', // Will be filled by OpenAI service
        citations,
        tokensUsed: 0, // Will be populated by OpenAI service
        searchTime: totalTime,
        generationTime: 0
      };

    } catch (error) {
      console.error('[Pinecone] Hybrid search failed:', error);
      throw new Error(`Hybrid search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Delete content from knowledge bases (both dense and sparse indexes)
   */
  async deleteKnowledgeBaseContent(
    dupeId: string,
    kbId: string,
    vectorIds: string[]
  ): Promise<OperationResult> {
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      const namespace = `dupe-${dupeId}`;

      // Delete from both indexes in parallel (using same vector IDs)
      const [denseResult, sparseResult] = await Promise.all([
        this.deleteVectors(denseIndexName, vectorIds, namespace),
        this.deleteVectors(sparseIndexName, vectorIds, namespace)
      ]);

      if (denseResult.success && sparseResult.success) {
        return { success: true };
      } else {
        const errors = [
          !denseResult.success && `Dense: ${denseResult.error}`,
          !sparseResult.success && `Sparse: ${sparseResult.error}`
        ].filter(Boolean);
        
        return {
          success: false,
          error: `Hybrid deletion failed: ${errors.join(', ')}`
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
   * @deprecated Use queryKnowledgeBases() with dupeId instead
   */
  async queryPineconeIndexes(
    kbIds: string[],
    question: string,
    options: {
      topK?: number;
      minScore?: number;
    } = {}
  ): Promise<QueryResponse> {
    // For backward compatibility
    const dupeId = 'legacy'; // You'll need to pass actual dupeId from the route
    
    console.warn(`[Pinecone] Using deprecated queryPineconeIndexes. Please update to use queryKnowledgeBases() with dupeId.`);
    return this.queryKnowledgeBases(dupeId, kbIds, question, options);
  }

  /**
   * @deprecated Use deleteKnowledgeBaseContent() with dupeId instead
   */
  async deletePineconeIndexContent(kbId: string, vectorIds: string[]): Promise<OperationResult> {
    const dupeId = 'legacy'; // You'll need to pass actual dupeId from the route
    
    console.warn(`[Pinecone] Using deprecated deletePineconeIndexContent. Please update to use deleteKnowledgeBaseContent() with dupeId.`);
    return this.deleteKnowledgeBaseContent(dupeId, kbId, vectorIds);
  }

  // Legacy methods for old index name generation (deprecated)
  generateEmbeddings = this.generateDenseEmbeddings.bind(this);
  pineconeIndexExists = this.indexExists.bind(this);
}

export const pineconeService = new PineconeService();

// Backward compatibility exports
export const pineconeClient = pineconeService;
export const pineconeVectorService = pineconeService; 