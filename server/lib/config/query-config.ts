/**
 * Query Configuration
 * 
 * Centralized configuration for query operations
 */

import { PINECONE_CONFIG } from './pinecone';

export interface QueryConfig {
  denseTopK: number;
  sparseTopK: number;
  keepAfterFusion: number;
  mmr: {
    lambda: number;
    finalK: number;
  };
  rerank: {
    enabled: boolean;
    maxCandidates: number;
    finalK: number;
  };
  rrfK: number;
  denseMinScore: number;
}

/**
 * Get query configuration based on whether it's a multi-dupe query
 */
export function getQueryConfig(isMultiDupe: boolean): QueryConfig {
  return {
    denseTopK: 50,
    sparseTopK: 50,
    keepAfterFusion: 80,
    //mmrFinalK is the final number of items after MMR (maximal marginal relevance) for multi-dupe queries
    mmr: { 
      lambda: 0.7, 
      finalK: isMultiDupe ? (PINECONE_CONFIG.multiDupe.mmrFinalK || 12) : 8 
    },
    rerank: { 
      enabled: false, 
      maxCandidates: 40, 
      finalK: 6 
    },
    rrfK: 60,
    denseMinScore: 0.6,
  };
}
