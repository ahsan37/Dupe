/**
 * Search Algorithm Utilities
 * 
 * Reusable algorithms for search result processing:
 * - Reciprocal Rank Fusion (RRF)
 * - Maximal Marginal Relevance (MMR)
 * - Round-robin distribution by groups
 */

import type { SearchResponse } from '@/lib/types/pinecone';

/**
 * Fuse dense and sparse search results using Reciprocal Rank Fusion
 */
export function fuseRRF(dense: SearchResponse, sparse: SearchResponse, k: number): SearchResponse {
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
 * Fuse dense and sparse search results using weighted Reciprocal Rank Fusion
 * Allows different weights for dense vs sparse results
 */
export function fuseWeightedRRF(
  dense: SearchResponse, 
  sparse: SearchResponse, 
  k: number,
  denseWeight: number = 1.0,
  sparseWeight: number = 1.0
): SearchResponse {
  const addWeighted = (arr: SearchResponse['matches'], weight: number) =>
    arr.reduce((m, v, i) => m.set(v.id, (m.get(v.id) ?? 0) + weight * (1 / (k + i))), new Map<string, number>());

  const scores = new Map([
    ...addWeighted(dense.matches, denseWeight), 
    ...addWeighted(sparse.matches, sparseWeight)
  ]);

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
 * Apply Maximal Marginal Relevance for diversity
 */

/**
 * Distribute items across groups using round-robin with optional per-group caps
 */

