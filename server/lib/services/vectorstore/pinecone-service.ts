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
import { chunkText, generateVectorId, validateTextForEmbedding, preprocessText } from '@/lib/utils/text-processing';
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

  /**
   * Merge and deduplicate dense and sparse search results
   */
  
  private fuseRRF(dense: SearchResponse, sparse: SearchResponse, k: number): SearchResponse {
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
  // async queryKnowledgeBases(
  //   dupeKBPairs: Array<{ dupeId: string; kbIds: string[] }>,
  //   question: string
  // ): Promise<QueryResponse> {
  //   const isMultiDupe = dupeKBPairs.length > 1;
  
  //   // --- 1) Retrieval knobs (bigger k for recall, smaller later) ---
  //   const cfg = {
  //     // per-retriever first-stage recall
  //     denseTopK: 50,
  //     sparseTopK: 50,
  //     // how many total we keep post-fusion before MMR
  //     keepAfterFusion: 80,
  //     // diversity selector
  //     mmr: { lambda: 0.7, finalK: isMultiDupe ? 10 : 8 },
  //     // rerank stage (optional but recommended)
  //     rerank: { enabled: true, maxCandidates: 40, finalK: 6 }, // set enabled=false to skip
  //     // RRF
  //     rrfK: 60,
  //   };
    
  //   try {
  //     const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();

  //   // --- 2) Query rewrite & sparse shaping (helps sparse hit exact terms) ---
  //     const rewritten = await this.rewriteQueryForSparse(question);
  //     const [denseQueryVector, sparseQueryVector] = await Promise.all([
  //       this.generateQueryEmbedding(question),
  //       this.generateSparseQueryEmbedding(rewritten)
  //     ]);

  //     const sparseQueryVector = this.boostSparseEntities(sparseQueryVectorRaw); // NEW: boost rare tokens/IDs

  //   // --- 3) Server-side filter to reduce search space ---
  //   const filter = PINECONE_CONFIG.buildCrossQueryFilter(dupeKBPairs); 

  //   // --- 4) Dual retrieval in parallel (dense + sparse) ---
  //   const [denseResults, sparseResults] = await Promise.all([
  //     this.searchDenseVectors(denseIndexName, denseQueryVector, { topK: cfg.denseTopK, filter }),
  //     this.searchSparseVectors(sparseIndexName, sparseQueryVector, { topK: cfg.sparseTopK, filter })
  //   ]);

  //   // --- 5) RRF fusion (rank-robust, ignores score calibration) ---
  //   const fused = this.fuseRRF(denseResults, sparseResults, cfg.rrfK);


  //   // Keep a larger working set for MMR/rerank; DO NOT threshold by score here
  //   const fusedTop = fused.matches.slice(0, cfg.keepAfterFusion);


  //     // Merge and deduplicate results using adaptive RRF parameter  
  //     const mergedResults = this.fuseRRF(denseResults, sparseResults, searchConfig.rrfK)

  //     // Process search results and apply final filtering
  //     const topPreview = mergedResults.matches.slice(0, 5).map(m => ({ score: m.score, dupeId: (m.metadata as VectorMetadata).dupeId, kbId: (m.metadata as VectorMetadata).kbId }));
  //     console.log('[Pinecone] Fused results preview (top 5):', topPreview, 'minScore:', searchConfig.minScore);
  //     const aboveThreshold = mergedResults.matches
  //       .filter(match => (match.score || 0) >= searchConfig.minScore);
  //     console.log('[Pinecone] Matches above threshold:', aboveThreshold.length, 'of', mergedResults.matches.length);

  //     // Dupe-aware diversification for multi-dupe queries
  //     let diversified: typeof aboveThreshold = aboveThreshold;
  //     if (isMultiDupe && aboveThreshold.length > 0) {
  //       const byDupe = new Map<string, typeof aboveThreshold>();
  //       for (const m of aboveThreshold) {
  //         const dupeId = (m.metadata as VectorMetadata).dupeId;
  //         if (!byDupe.has(dupeId)) byDupe.set(dupeId, []);
  //         byDupe.get(dupeId)!.push(m);
  //       }

  //       const queues = [...byDupe.entries()].map(([dupeId, arr]) => ({ dupeId, arr, idx: 0 }));
  //       const selected: typeof aboveThreshold = [];
  //       // Round-robin pick across dupes to encourage coverage
  //       while (selected.length < searchConfig.topK && queues.some(q => q.idx < q.arr.length)) {
  //         for (const q of queues) {
  //           if (selected.length >= searchConfig.topK) break;
  //           if (q.idx < q.arr.length) {
  //             selected.push(q.arr[q.idx]);
  //             q.idx += 1;
  //           }
  //         }
  //       }
  //       diversified = selected;

  //       const perDupeCounts = Object.fromEntries(
  //         queues.map(q => [q.dupeId, Math.min(q.idx, q.arr.length)])
  //       );
  //       console.log('[Pinecone] Dupe-diversified selection counts:', perDupeCounts);
  //     }

  //     let citations: Citation[] = diversified
  //       .slice(0, searchConfig.topK)
  //       .map(match => {
  //         const meta = match.metadata as VectorMetadata;
  //         return {
  //           text: typeof meta.text === 'string' ? meta.text : '',
  //           source: {
  //             title: typeof meta.title === 'string' ? meta.title : undefined,
  //             dupeId: typeof meta.dupeId === 'string' ? meta.dupeId : undefined
  //           },
  //           score: match.score || 0
  //         };
  //       });

  //     // Safety fallback: if multi-dupe yields nothing at current threshold, relax slightly
  //     if (isMultiDupe && citations.length === 0 && mergedResults.matches.length > 0) {
  //       console.warn('[Pinecone] No matches passed threshold for multi-dupe query; returning top fused results without threshold');
  //       citations = mergedResults.matches
  //         .slice(0, Math.min(5, searchConfig.topK))
  //         .map(match => {
  //           const meta = match.metadata as VectorMetadata;
  //           return {
  //             text: typeof meta.text === 'string' ? meta.text : '',
  //             source: {
  //               title: typeof meta.title === 'string' ? meta.title : undefined,
  //               dupeId: typeof meta.dupeId === 'string' ? meta.dupeId : undefined
  //             },
  //             score: match.score || 0
  //           };
  //         });
  //     }

  

  //     return {
  //       answer: '', 
  //       citations,
  //       tokensUsed: 0, 
  //       generationTime: 0
  //     };

  //   } catch (error) {
  //     console.error('[Pinecone] Hybrid search failed:', error);
  //     throw new Error(`Hybrid search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  //   }
  // }

  /**
 * Query across knowledge bases using hybrid search (dense + sparse)
 * Now supports cross-dupe queries!
 */
async queryKnowledgeBases(
  dupeKBPairs: Array<{ dupeId: string; kbIds: string[] }>,
  question: string
): Promise<QueryResponse> {
  const isMultiDupe = dupeKBPairs.length > 1;

  // --- 1) Retrieval knobs (bigger k for recall, smaller later) ---
  const cfg = {
    // per-retriever first-stage recall
    denseTopK: 50,
    sparseTopK: 50,
    // how many total we keep post-fusion before MMR
    keepAfterFusion: 80,
    // diversity selector
    mmr: { lambda: 0.7, finalK: isMultiDupe ? (PINECONE_CONFIG.multiDupe.mmrFinalK || 10) : 8 },
    // rerank stage (optional; disabled for now)
    rerank: { enabled: false, maxCandidates: 40, finalK: 6 },
    // RRF
    rrfK: 60,
    // gating
    denseMinScore: 0.4,
  };

  try {
    const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();

    // Build a sparse-oriented rewrite to reduce off-topic drift (e.g., drop celebrity names unrelated to KB)
    const rewrittenForSparse = await this.rewriteQueryForSparse(question);
    const [denseQueryVector, sparseQueryVector]= await Promise.all([
      this.generateQueryEmbedding(question),
      this.generateSparseQueryEmbedding(rewrittenForSparse) 
    ]);

    // --- 3) Server-side filter to reduce search space ---
    const filter = PINECONE_CONFIG.buildCrossQueryFilter(dupeKBPairs); // e.g., { dupeId: { $in: [...] }, kbId: { $in: [...] } }

    // --- 4) Dual retrieval in parallel (dense + sparse) ---
    const [denseResults, sparseResults] = await Promise.all([
      this.searchDenseVectors(denseIndexName, denseQueryVector, { topK: cfg.denseTopK, filter }),
      this.searchSparseVectors(sparseIndexName, sparseQueryVector, { topK: cfg.sparseTopK, filter })
    ]);

    // --- 4.1) Compute gates but do not early return; we will combine with sparse + lexical evidence later
    const denseTopScore = denseResults.matches[0]?.score ?? 0;
    const denseGate = isMultiDupe 
      ? Math.max(0, cfg.denseMinScore - (PINECONE_CONFIG.multiDupe.denseGateDelta || 0.05))
      : cfg.denseMinScore;
    const sparseTopScore = sparseResults.matches[0]?.score ?? 0;
    console.log('[Pinecone] Gate metrics', {
      denseTopScore: Number(denseTopScore.toFixed(4)),
      denseGate,
      sparseTopScore: Number(sparseTopScore.toFixed(4))
    });

    // Observability: Log top matches from each retriever before fusion
    try {
      const previewLimit = 10;
      const mapPreview = (arr: typeof denseResults.matches) => arr.slice(0, previewLimit).map(m => {
        const meta = m.metadata as VectorMetadata;
        const text = typeof meta.text === 'string' ? meta.text : '';
        return {
          id: m.id,
          score: Number((m.score || 0).toFixed(4)),
          dupeId: meta.dupeId,
          kbId: meta.kbId,
          title: meta.title,
          textPreview: text.length > 120 ? `${text.slice(0, 120)}…` : text,
          textLength: text.length,
        };
      });
      console.log('[Pinecone] Dense top matches (pre-fusion)', mapPreview(denseResults.matches));
      console.log('[Pinecone] Sparse top matches (pre-fusion)', mapPreview(sparseResults.matches));
    } catch (logErr) {
      console.warn('[Pinecone] Failed to log pre-fusion matches:', logErr);
    }

    // --- 5) RRF fusion (rank-robust, ignores score calibration) ---
    const fused = this.fuseRRF(denseResults, sparseResults, cfg.rrfK);

    // Keep a larger working set for MMR/rerank; DO NOT threshold by score here
    const fusedTop = fused.matches.slice(0, cfg.keepAfterFusion);

    // --- 5.1) Lexical guard with rare tokens from the query ---
    const rareTokens = this.extractRareTokensFromQuery(question);
    try {
      console.log('[Pinecone] Rare tokens extracted from query for lexical guard', rareTokens);
    } catch {}

    const lexicalFiltered = fusedTop.filter(m => {
      const meta = m.metadata as VectorMetadata;
      const text = typeof meta.text === 'string' ? meta.text : '';
      const title = typeof meta.title === 'string' ? meta.title : '';
      return this.textContainsAnyToken(text, rareTokens) || this.textContainsAnyToken(title, rareTokens);
    });

    // If nothing lexically relevant, we will still allow soft per-dupe inclusion below
    // rather than returning immediately.

    // Build lookup maps for soft per-dupe inclusion
    const denseScoreById = new Map<string, number>(denseResults.matches.map(m => [m.id, m.score || 0]));
    const sparseScoreById = new Map<string, number>(sparseResults.matches.map(m => [m.id, m.score || 0]));

    // --- 5.2) Multi-dupe soft inclusion: ensure each dupe can contribute if somewhat relevant
    // Criteria for soft inclusion (any one): lexical match OR dense >= softDense OR sparse >= softSparse
    const softDense = isMultiDupe 
      ? Math.max(0, denseGate - (PINECONE_CONFIG.multiDupe.softDenseDelta || 0.02)) 
      : cfg.denseMinScore;
    const softSparse = (PINECONE_CONFIG.multiDupe.softSparse ?? 0.4);

    const softPicksByDupe = new Map<string, typeof fusedTop[number]>();
    if (isMultiDupe) {
      for (const m of fusedTop) {
        const meta = m.metadata as VectorMetadata;
        const dupeId = meta.dupeId || 'unknown';
        if (softPicksByDupe.has(dupeId)) continue;
        const text = typeof meta.text === 'string' ? meta.text : '';
        const title = typeof meta.title === 'string' ? meta.title : '';
        const lexical = this.textContainsAnyToken(text, rareTokens) || this.textContainsAnyToken(title, rareTokens);
        const dScore = denseScoreById.get(m.id) || 0;
        const sScore = sparseScoreById.get(m.id) || 0;
        if (lexical || dScore >= softDense || sScore >= softSparse) {
          softPicksByDupe.set(dupeId, m);
        }
      }
    }

    // Union lexicalFiltered with soft per-dupe picks (unique by id)
    const unionMap = new Map<string, typeof fusedTop[number]>();
    for (const it of lexicalFiltered) unionMap.set(it.id, it);
    for (const it of softPicksByDupe.values()) unionMap.set(it.id, it);
    const unionCandidates = Array.from(unionMap.values());

    if (unionCandidates.length === 0) {
      // Allow final rejection only when both dense and sparse are weak
      if (denseTopScore < denseGate && sparseTopScore < (PINECONE_CONFIG.multiDupe.softSparse ?? 0.4)) {
        console.log('[Pinecone] All candidates filtered and both dense/sparse weak. Returning no citations.');
        return { answer: '', citations: [], tokensUsed: 0, generationTime: 0 };
      }
      // Otherwise, proceed with the widest available fused set as a last resort
      console.log('[Pinecone] No lexical/soft picks but at least one retriever shows signal; proceeding with fusedTop fallback.');
      unionCandidates.push(...fusedTop.slice(0, cfg.keepAfterFusion));
    }

    // Observability: Log fused RRF top matches before round-robin/MMR
    try {
      const previewLimit = 15;
      const fusedPreview = fusedTop.slice(0, previewLimit).map(m => {
        const meta = m.metadata as VectorMetadata;
        const text = typeof meta.text === 'string' ? meta.text : '';
        return {
          id: m.id,
          rrfScore: Number((m.score || 0).toFixed(4)),
          dupeId: meta.dupeId,
          kbId: meta.kbId,
          title: meta.title,
          textPreview: text.length > 140 ? `${text.slice(0, 140)}…` : text,
          textLength: text.length,
        };
      });
      console.log('[Pinecone] Fused RRF top matches (pre-round-robin/MMR)', fusedPreview);
    } catch (logErr) {
      console.warn('[Pinecone] Failed to log fused matches:', logErr);
    }

    // --- 6) Dupe-aware balancing (yours) BEFORE MMR to avoid starvation ---
    const balanced = isMultiDupe
      ? this.roundRobinByDupe(unionCandidates, cfg.keepAfterFusion, { perDupeCap: PINECONE_CONFIG.multiDupe.perDupeCap || 3 })
      : unionCandidates;

    // --- 7) MMR diversity (kills near-duplicates while staying relevant) ---
    const mmrSelected = this.applyMMR(balanced, {
      lambda: cfg.mmr.lambda,
      finalK: cfg.mmr.finalK
    }); // NEW

    // --- 8) Rerank stage disabled: use MMR selection as final context ---
    let finalContext = mmrSelected;
    if (cfg.rerank.enabled) {
      const candidatesForRerank = balanced.slice(0, cfg.rerank.maxCandidates);
      const finalRanked = await this.rerank(question, candidatesForRerank);
      const mmrSet = new Set(mmrSelected.map(x => x.id));
      const preferred = finalRanked.filter(x => mmrSet.has(x.id));
      const supplemented = finalRanked.filter(x => !mmrSet.has(x.id));
      finalContext = [...preferred, ...supplemented].slice(0, cfg.rerank.finalK);
    }

    // Log the final selection with scores and previews for observability
    try {
      const previewList = finalContext.map(m => {
        const meta = m.metadata as VectorMetadata;
        const text = typeof meta.text === 'string' ? meta.text : '';
        return {
          id: m.id,
          score: Number((m.score || 0).toFixed(4)),
          dupeId: meta.dupeId,
          kbId: meta.kbId,
          title: meta.title,
          textPreview: text.length > 160 ? `${text.slice(0, 160)}…` : text,
          textLength: text.length,
        };
      });
      console.log('[Pinecone] Final selected chunks (post-MMR)', previewList);
    } catch (logErr) {
      console.warn('[Pinecone] Failed to log final selected chunks:', logErr);
    }

    const citations: Citation[] = finalContext.map(m => {
      const meta = m.metadata as VectorMetadata;
      return {
        text: typeof meta.text === 'string' ? meta.text : '',
        source: {
          title: typeof meta.title === 'string' ? meta.title : undefined,
          dupeId: typeof meta.dupeId === 'string' ? meta.dupeId : undefined
        },
        score: m.score || 0
      };
    });

    return { answer: '', citations, tokensUsed: 0, generationTime: 0 };

  } catch (error) {
    console.error('[Pinecone] Hybrid search failed:', error);
    throw new Error(`Hybrid search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// ============================================================================ 
private applyMMR(
  items: Array<{ id: string; score: number; values?: number[]; metadata: VectorMetadata }>,
  opts: { lambda: number; finalK: number }
) {
  // require vectors; ensure includeValues=true in Pinecone queries
  const vectors = items.map(it => it.values || []);
  const picked: number[] = [];
  const remaining = new Set(items.map((_, i) => i));

  // precompute norms for cosine
  const norms = vectors.map(v => Math.sqrt(v.reduce((s, x) => s + x*x, 0)) || 1e-9);
  const cos = (a: number, b: number) => {
    const va = vectors[a], vb = vectors[b];
    let dot = 0; for (let i=0;i<va.length && i<vb.length;i++) dot += va[i]*vb[i];
    return dot / (norms[a]*norms[b]);
  };

  while (picked.length < Math.min(opts.finalK, items.length)) {
    let bestI = -1, bestScore = -Infinity;

    for (const i of remaining) {
      const relevance = items[i].score; // use fused rank-derived score as base relevance
      let diversityPenalty = 0;
      for (const j of picked) diversityPenalty = Math.max(diversityPenalty, cos(i, j)); // max similarity to selected
      const mmr = opts.lambda * relevance - (1 - opts.lambda) * diversityPenalty;
      if (mmr > bestScore) { bestScore = mmr; bestI = i; }
    }
    if (bestI === -1) break;
    picked.push(bestI);
    remaining.delete(bestI);
  }
  return picked.map(i => items[i]);
}


// Simple lexical helpers for gating
private extractRareTokensFromQuery(q: string): string[] {
  const stopwords = new Set([
    'the','a','an','and','or','but','of','in','on','at','to','for','from','with','by','as','is','are','was','were','be','been','being','it','this','that','these','those','i','you','he','she','we','they','them','his','her','their','our','your','who','what','when','where','why','how','which'
  ]);
  const tokens = q
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .filter(t => t.length >= 4 && !stopwords.has(t));
  // dedupe and cap
  return Array.from(new Set(tokens)).slice(0, 8);
}

private textContainsAnyToken(text: string, tokens: string[]): boolean {
  if (!text || tokens.length === 0) return false;
  for (const t of tokens) {
    const pattern = new RegExp(`\\b${this.escapeRegExp(t)}\\b`, 'i');
    if (pattern.test(text)) return true;
  }
  return false;
}

private escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Light query rewrite for sparse retriever: drop obvious off-domain celebrity/news tokens,
// normalize common typos (e.g., "savor" -> "saver"), and remove filler words.
private async rewriteQueryForSparse(q: string): Promise<string> {
  const lower = q.toLowerCase();
  const typoNormalized = lower.replace(/\bsavor\b/gi, 'saver');

  const celebrityBlacklist = new Set([
    'obama','barack','elon','musk','chris','pratt','taylor','swift','beyonce','kim','kardashian','trump','biden'
  ]);
  const filler = new Set([
    'the','a','an','and','or','but','of','in','on','at','to','for','from','with','by','as','is','are','was','were','be','been','being','it','this','that','these','those','who','what','when','where','why','how','which','about','tell','me','please','info','information','regarding'
  ]);

  const tokens = typoNormalized.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const kept: string[] = [];
  for (const t of tokens) {
    if (celebrityBlacklist.has(t)) continue;
    if (filler.has(t)) continue;
    kept.push(t);
  }
  // If rewrite is too aggressive, fall back to original normalization
  const rewritten = kept.join(' ').trim();
  if (rewritten.split(/\s+/).filter(Boolean).length < 2) {
    return typoNormalized.trim();
  }
  return rewritten;
}

private roundRobinByDupe<T extends { metadata: VectorMetadata }>(
  items: T[],
  limit: number,
  opts?: { perDupeCap?: number }
): T[] {
  if (!items.length || limit <= 0) return [];

  // 1) Preserve original order; group by dupeId in first-seen order
  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const item of items) {
    const dupeId = item.metadata?.dupeId || 'unknown';
    if (!groups.has(dupeId)) {
      groups.set(dupeId, []);
      order.push(dupeId);
    }
    groups.get(dupeId)!.push(item);
  }

  // 2) Optional cap per dupe (default: unlimited)
  const cap = opts?.perDupeCap ?? Number.POSITIVE_INFINITY;
  const picked: T[] = [];
  const idxByDupe = new Map(order.map(d => [d, 0]));
  const usedByDupe = new Map(order.map(d => [d, 0]));

  // 3) Round-robin until we hit the limit or exhaust all queues
  while (picked.length < limit) {
    let progressed = false;

    for (const d of order) {
      if (picked.length >= limit) break;

      const used = usedByDupe.get(d)!;
      if (used >= cap) continue;

      const arr = groups.get(d)!;
      const i = idxByDupe.get(d)!;
      if (i >= arr.length) continue;

      picked.push(arr[i]);
      idxByDupe.set(d, i + 1);
      usedByDupe.set(d, used + 1);
      progressed = true;
    }

    if (!progressed) break; // nothing more to take
  }

  return picked;
}



private async rerank(
  query: string,
  items: Array<{ id: string; metadata: VectorMetadata; score: number }>
) {
  // call your reranker here; fallback: keep original order
  // expected to return the same array re-ordered by relevance
  try {
    // Example pseudo:
    // const ranked = await voyage.rerank({ query, documents: items.map(i => i.metadata.text) });
    // return ranked.indices.map(idx => items[idx]);
    return items;
  } catch {
    return items;
  }
}

// ============================================================================ 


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




  // ============================================================================
  // BACKWARD COMPATIBILITY METHODS (for existing API routes)
  // ============================================================================

//   /**
//    * @deprecated Use ingestText() with dupeId instead
//    */
//   async ingestTextToPineconeIndex(
//     kbId: string,
//     text: string,
//     metadata: {
//       title?: string;
//       fileName?: string;
//       fileType?: string;
//     } = {}
//   ): Promise<IngestionResult> {
//     // For backward compatibility, extract dupeId from kbId or use a default
//     // This is a temporary solution until all API routes are updated
//     const dupeId = 'legacy'; // You'll need to pass actual dupeId from the route
    
//     console.warn(`[Pinecone] Using deprecated ingestTextToPineconeIndex. Please update to use ingestText() with dupeId.`);
//     return this.ingestText(dupeId, kbId, text, metadata);
//   }

// }



//   /**
//    * @deprecated Use queryKnowledgeBases() with dupeKBPairs instead
//    */
//   async queryPineconeIndexes(
//     kbIds: string[],
//     question: string
//   ): Promise<QueryResponse> {
//     const dupeKBPairs = [{ dupeId: 'legacy', kbIds }];
    
//     console.warn(`[Pinecone] Using deprecated queryPineconeIndexes. Please update to use queryKnowledgeBases() with dupeKBPairs.`);
//     return this.queryKnowledgeBases(dupeKBPairs, question);
//   }

//   /**
//    * @deprecated Use deleteVectorItem() or deleteKnowledgeBaseContent() instead
//    */
//   async deletePineconeIndexContent(kbId: string, vectorIds: string[]): Promise<OperationResult> {
//     console.warn(`[Pinecone] Using deprecated deletePineconeIndexContent. Please update to use deleteVectorItem() for specific chunks or deleteKnowledgeBaseContent() for entire KB.`);
//     return this.deleteVectorItem(vectorIds);
//   }

//   // Legacy methods for old index name generation (deprecated)
//   // generateEmbeddings = this.generateDenseEmbeddings.bind(this);
//   // pineconeIndexExists = this.indexExists.bind(this);
// }


// Backward compatibility exports
// export const pineconeClient = pineconeService;
// export const pineconeVectorService = pineconeService; 