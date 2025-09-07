/**
 * Pinecone Query Service
 *
 * Responsibility: Orchestrate hybrid querying across dupes/KBs.
 * - Uses pineconeService for embeddings and low-level searches
 * - Contains fusion, diversity, and lexical gating logic
 */

import { PINECONE_CONFIG } from '@/lib/config/pinecone';
import { getQueryConfig } from '@/lib/config/query-config';
import { pineconeService } from '@/lib/services/vectorstore/pinecone-service';
import { embeddingService } from '@/lib/services/embeddings';
import { fuseWeightedRRF } from '@/lib/utils/search-algorithms';
import { rewriteQueryForSparse } from '@/lib/utils/query-text-processing';
import type { VectorMetadata, Citation, QueryResponse } from '@/lib/types/pinecone';

class PineconeQueryService {
  
  /**
   * Perform hybrid search for a single dupe's knowledge bases
   */
  private async searchSingleDupe(
    dupeId: string,
    kbIds: string[],
    question: string,
    denseQueryVector: number[],
    sparseQueryVector: { indices: number[]; values: number[] },
  ): Promise<{ dupeId: string; citations: Citation[] }> {
    const cfg = getQueryConfig(false);
    
    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      
      // Create filter for this specific dupe's KBs
      const filter = PINECONE_CONFIG.buildCrossQueryFilter([{ dupeId, kbIds }]);

      console.log(`[PineconeQuery] Searching dupe ${dupeId} - Dense: ${denseIndexName}, Sparse: ${sparseIndexName}, KBs: ${kbIds.length}, Filter:`, JSON.stringify(filter, null, 2));

      const [denseResults, sparseResults] = await Promise.all([
        pineconeService.searchDenseVectors(denseIndexName, denseQueryVector, { topK: cfg.denseTopK, filter }),
        pineconeService.searchSparseVectors(sparseIndexName, sparseQueryVector, { topK: cfg.sparseTopK, filter })
      ]);

      console.log(`[PineconeQuery] Search results for dupe ${dupeId} - Dense: ${denseResults.matches.length} results, Sparse: ${sparseResults.matches.length} results`);

      const denseTopScore = denseResults.matches[0]?.score ?? 0;
      const denseGate = cfg.denseMinScore; // 0.6
      const sparseTopScore = sparseResults.matches[0]?.score ?? 0;
      const sparseGate = 5.0; // Raised from 2.0 for better quality

      // Filter results by quality gates BEFORE fusion
      const qualityDenseResults = {
        ...denseResults,
        matches: denseResults.matches.filter(m => (m.score || 0) >= denseGate)
      };

      const qualitySparseResults = {
        ...sparseResults,
        matches: sparseResults.matches.filter(m => (m.score || 0) >= sparseGate)
      };

      console.log(`[PineconeQuery] Quality filtering for dupe ${dupeId} - Dense: ${qualityDenseResults.matches.length}/${denseResults.matches.length} passed (≥${denseGate}), Sparse: ${qualitySparseResults.matches.length}/${sparseResults.matches.length} passed (≥${sparseGate})`);

      if (qualityDenseResults.matches.length === 0 && qualitySparseResults.matches.length === 0) {
        console.log(`[PineconeQuery] No quality results found for ${dupeId} - dense: ${denseTopScore.toFixed(3)} < ${denseGate}, sparse: ${sparseTopScore.toFixed(3)} < ${sparseGate}`);
        return { dupeId, citations: [] };
      }

      const fused = fuseWeightedRRF(
        qualityDenseResults, 
        qualitySparseResults, 
        cfg.rrfK,
        1.3,  // Dense weight: 30% higher than sparse
        1.0   // Sparse weight: baseline
      );
      const fusedTop = fused.matches.slice(0, cfg.keepAfterFusion);

      console.log(`[PineconeQuery] RRF fusion for dupe ${dupeId} - Combined ${fused.matches.length} results, keeping top ${fusedTop.length}`);

      const finalCandidates = fusedTop;

      const topResults = finalCandidates.slice(0, cfg.mmr.finalK);

      console.log(`[PineconeQuery] Final results for dupe ${dupeId} - Selected ${topResults.length} citations from ${finalCandidates.length} candidates`);

      const citations: Citation[] = topResults.map(m => {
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

      return { dupeId, citations };
      
    } catch (error) {
      console.error(`[PineconeQuery] Single dupe search failed for ${dupeId}:`, error);
      return { dupeId, citations: [] };
    }
  }

  

  async queryKnowledgeBases(
    dupeKBPairs: Array<{ dupeId: string; kbIds: string[] }>,
    question: string
  ): Promise<QueryResponse> {
    try {
      // Generate embeddings once for all searches
      const rewrittenForSparse = rewriteQueryForSparse(question);
      const [denseQueryVector, sparseQueryVector] = await Promise.all([
        embeddingService.generateQueryEmbedding(question),
        embeddingService.generateSparseQueryEmbedding(rewrittenForSparse),
      ]);

      // Search each dupe's KBs separately and concurrently
      const dupeSearchPromises = dupeKBPairs.map(({ dupeId, kbIds }) =>
        this.searchSingleDupe(
          dupeId,
          kbIds,
          question,
          denseQueryVector,
          sparseQueryVector,
        )
      );

      const dupeResults = await Promise.all(dupeSearchPromises);
      
      // Concatenate for backward compatibility, but also provide per-dupe breakdown
      const allCitations: Citation[] = [];
      for (const dupeResult of dupeResults) {
        allCitations.push(...dupeResult.citations);
      }

      console.log(`[PineconeQuery] Per-dupe search completed:`, {
        totalDupes: dupeResults.length,
        citationsPerDupe: dupeResults.map(r => ({ dupeId: r.dupeId, count: r.citations.length })),
        totalCitations: allCitations.length
      });

      return { 
        answer: '', 
        citations: allCitations,           // Concatenated for backward compatibility
        dupeResults: dupeResults,          // Per-dupe results for parallel LLM processing
        tokensUsed: 0, 
        generationTime: 0 
      };
    } catch (error) {
      console.error('[PineconeQuery] Per-dupe hybrid search failed:', error);
      throw new Error(`Per-dupe hybrid search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

}

export const pineconeQuery = new PineconeQueryService();


