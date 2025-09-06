/**
 * Search Algorithm Utilities
 * 
 * Reusable algorithms for search result processing:
 * - Reciprocal Rank Fusion (RRF)
 * - Maximal Marginal Relevance (MMR)
 * - Round-robin distribution by groups
 */

import type { SearchResponse, VectorMetadata } from '@/lib/types/pinecone';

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
 * Apply Maximal Marginal Relevance for diversity
 */
export function applyMMR(
  items: Array<{ id: string; score: number; values?: number[]; metadata: VectorMetadata }>,
  opts: { lambda: number; finalK: number }
) {
  if (!items.length) return items;
  
  const vectors = items.map(it => it.values || []);
  const picked: number[] = [];
  const remaining = new Set(items.map((_, i) => i));

  const norms = vectors.map(v => Math.sqrt(v.reduce((s, x) => s + x*x, 0)) || 1e-9);
  const cos = (a: number, b: number) => {
    const va = vectors[a], vb = vectors[b];
    let dot = 0; 
    for (let i = 0; i < va.length && i < vb.length; i++) {
      dot += va[i] * vb[i];
    }
    return dot / (norms[a] * norms[b]);
  };

  while (picked.length < Math.min(opts.finalK, items.length)) {
    let bestI = -1, bestScore = -Infinity;
    
    for (const i of remaining) {
      const relevance = items[i].score;
      let diversityPenalty = 0;
      
      for (const j of picked) {
        diversityPenalty = Math.max(diversityPenalty, cos(i, j));
      }
      
      const mmr = opts.lambda * relevance - (1 - opts.lambda) * diversityPenalty;
      
      if (mmr > bestScore) { 
        bestScore = mmr; 
        bestI = i; 
      }
    }
    
    if (bestI === -1) break;
    
    picked.push(bestI);
    remaining.delete(bestI);
  }
  
  return picked.map(i => items[i]);
}

/**
 * Distribute items across groups using round-robin with optional per-group caps
 */
export function roundRobinByDupe<T extends { metadata: VectorMetadata }>(
  items: T[],
  limit: number,
  opts?: { perDupeCap?: number }
): T[] {
  if (!items.length || limit <= 0) return [];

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

  const cap = opts?.perDupeCap ?? Number.POSITIVE_INFINITY;
  const picked: T[] = [];
  const idxByDupe = new Map(order.map(d => [d, 0]));
  const usedByDupe = new Map(order.map(d => [d, 0]));

  while (picked.length < limit) {
    let progressed = false;
    
    for (const dupeId of order) {
      if (picked.length >= limit) break;
      
      const used = usedByDupe.get(dupeId)!;
      if (used >= cap) continue;
      
      const arr = groups.get(dupeId)!;
      const i = idxByDupe.get(dupeId)!;
      if (i >= arr.length) continue;
      
      picked.push(arr[i]);
      idxByDupe.set(dupeId, i + 1);
      usedByDupe.set(dupeId, used + 1);
      progressed = true;
    }
    
    if (!progressed) break;
  }
  
  return picked;
}
