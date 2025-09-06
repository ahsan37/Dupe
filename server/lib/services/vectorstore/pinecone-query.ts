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
import { fuseRRF, applyMMR, roundRobinByDupe } from '@/lib/utils/search-algorithms';
import { extractRareTokensFromQuery, textContainsAnyToken, rewriteQueryForSparse } from '@/lib/utils/query-text-processing';
import type { VectorMetadata, Citation, QueryResponse } from '@/lib/types/pinecone';

class PineconeQueryService {
  async queryKnowledgeBases(
    dupeKBPairs: Array<{ dupeId: string; kbIds: string[] }>,
    question: string
  ): Promise<QueryResponse> {
    const isMultiDupe = dupeKBPairs.length > 1;
    const cfg = getQueryConfig(isMultiDupe);

    try {
      const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
      const rewrittenForSparse = rewriteQueryForSparse(question);
      const [denseQueryVector, sparseQueryVector] = await Promise.all([
        embeddingService.generateQueryEmbedding(question),
        embeddingService.generateSparseQueryEmbedding(rewrittenForSparse),
      ]);

      const filter = PINECONE_CONFIG.buildCrossQueryFilter(dupeKBPairs);

      const [denseResults, sparseResults] = await Promise.all([
        pineconeService.searchDenseVectors(denseIndexName, denseQueryVector, { topK: cfg.denseTopK, filter }),
        pineconeService.searchSparseVectors(sparseIndexName, sparseQueryVector, { topK: cfg.sparseTopK, filter })
      ]);

      const denseTopScore = denseResults.matches[0]?.score ?? 0;
      const denseGate = isMultiDupe
        ? Math.max(0, cfg.denseMinScore - (PINECONE_CONFIG.multiDupe.denseGateDelta || 0.05))
        : cfg.denseMinScore;
      const sparseTopScore = sparseResults.matches[0]?.score ?? 0;

      const fused = fuseRRF(denseResults, sparseResults, cfg.rrfK);
      const fusedTop = fused.matches.slice(0, cfg.keepAfterFusion);

      const rareTokens = extractRareTokensFromQuery(question);
      const lexicalFiltered = fusedTop.filter(m => {
        const meta = m.metadata as VectorMetadata;
        const text = typeof meta.text === 'string' ? meta.text : '';
        const title = typeof meta.title === 'string' ? meta.title : '';
        return textContainsAnyToken(text, rareTokens) || textContainsAnyToken(title, rareTokens);
      });

      const denseScoreById = new Map<string, number>(denseResults.matches.map(m => [m.id, m.score || 0]));
      const sparseScoreById = new Map<string, number>(sparseResults.matches.map(m => [m.id, m.score || 0]));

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
          const lexical = textContainsAnyToken(text, rareTokens) || textContainsAnyToken(title, rareTokens);
          const dScore = denseScoreById.get(m.id) || 0;
          const sScore = sparseScoreById.get(m.id) || 0;
          if (lexical || dScore >= softDense || sScore >= softSparse) {
            softPicksByDupe.set(dupeId, m);
          }
        }
      }

      const unionMap = new Map<string, typeof fusedTop[number]>();
      for (const it of lexicalFiltered) unionMap.set(it.id, it);
      for (const it of softPicksByDupe.values()) unionMap.set(it.id, it);
      const unionCandidates = Array.from(unionMap.values());

      if (unionCandidates.length === 0) {
        if (denseTopScore < denseGate && sparseTopScore < (PINECONE_CONFIG.multiDupe.softSparse ?? 0.4)) {
          return { answer: '', citations: [], tokensUsed: 0, generationTime: 0 };
        }
        unionCandidates.push(...fusedTop.slice(0, cfg.keepAfterFusion));
      }

      const balanced = isMultiDupe
        ? roundRobinByDupe(unionCandidates, cfg.keepAfterFusion, { perDupeCap: PINECONE_CONFIG.multiDupe.perDupeCap || 3 })
        : unionCandidates;

      const mmrSelected = applyMMR(balanced, {
        lambda: cfg.mmr.lambda,
        finalK: cfg.mmr.finalK,
      });

      const finalContext = mmrSelected;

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
      console.error('[PineconeQuery] Hybrid search failed:', error);
      throw new Error(`Hybrid search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

}

export const pineconeQuery = new PineconeQueryService();


