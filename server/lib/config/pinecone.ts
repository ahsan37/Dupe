export const PINECONE_CONFIG = {
  apiKey: process.env.PINECONE_API_KEY!,
  
  environments: {
    development: {
      dense: 'dupe-dense-dev',
      sparse: 'dupe-sparse-dev'
    },
    production: {
      dense: 'dupe-dense-prod', 
      sparse: 'dupe-sparse-prod'
    }
  },

  namespace: 'global',
  denseEmbedding: {
    provider: 'voyage' as const,
    model: 'voyage-3-large',
    dimension: 1024, 
    maxTokens: 32000, 
  },

  sparseEmbedding: {
    provider: 'pinecone' as const,
    model: 'pinecone-sparse-english-v0',
    maxTokens: 32000
  },

  reranking: {
    model: 'bge-reranker-v2-m3',
    topN: 40,
    enabled: true
  },

  index: {
    metric: 'cosine' as const,
    cloud: 'aws' as const,
    region: 'us-east-1' as const,
  },

  chunking: {
    maxChunkTokens: 280, // Target 256-300 tokens per chunk
    overlapPercent: 15, // 10-20% overlap 
    minChunkTokens: 50, // Minimum viable chunk size
    preserveStructure: true, // Keep emails, slack threads, H2 sections intact
  },

  search: {
    topK: 30,
    includeMetadata: true,
    includeValues: true,
  },

  // Tunable knobs for multi-dupe queries
  multiDupe: {
    // Lower the dense gate threshold by this delta when querying multiple dupes
    denseGateDelta: parseFloat(process.env.MULTIDUPE_DENSE_GATE_DELTA || '0.05'),
    // Lower the soft dense inclusion threshold by this delta relative to the dense gate
    softDenseDelta: parseFloat(process.env.MULTIDUPE_SOFT_DENSE_DELTA || '0.02'),
    // Sparse inclusion threshold (model-specific scale)
    softSparse: parseFloat(process.env.MULTIDUPE_SOFT_SPARSE || '0.4'),
    // Limit per dupe when round-robin balancing
    perDupeCap: parseInt(process.env.MULTIDUPE_PER_DUPE_CAP || '3', 10),
    // Final number of items after MMR for multi-dupe
    mmrFinalK: parseInt(process.env.MULTIDUPE_MMR_FINAL_K || '10', 10),
    // Minimum token length used for lexical guard in multi-dupe mode
    lexicalMinTokenLength: parseInt(process.env.MULTIDUPE_LEXICAL_MIN_TOKEN_LENGTH || '4', 10),
  },

  getIndexNames(): { dense: string; sparse: string } {
    const env = 'development';
        // const env = process.env.NODE_ENV === 'production' ? 'production' : 'development';

    return {
      dense: this.environments[env].dense,
      sparse: this.environments[env].sparse
    };
  },

  getNamespace(): string {
    return this.namespace;
  },

  // Build filters for cross-dupe, cross-KB queries
  buildCrossQueryFilter(dupeKBPairs: Array<{ dupeId: string; kbIds: string[] }>): Record<string, unknown> {
    if (dupeKBPairs.length === 0) return {};
    if (dupeKBPairs.length === 1) {
      const pair = dupeKBPairs[0];
      return {
        dupeId: pair.dupeId,
        ...(pair.kbIds.length > 0 && { kbId: { $in: pair.kbIds } })
      };
    }

    // Multiple dupe+KB combinations - build OR filter
    const orConditions = dupeKBPairs.map(pair => ({
      dupeId: pair.dupeId,
      ...(pair.kbIds.length > 0 && { kbId: { $in: pair.kbIds } })
    }));

    return { $or: orConditions };
  }
} as const;

if (!PINECONE_CONFIG.apiKey) {
  throw new Error('PINECONE_API_KEY environment variable is required');
}

export const VOYAGE_CONFIG = {
  apiKey: process.env.VOYAGE_API_KEY!,
  baseUrl: 'https://api.voyageai.com/v1'
} as const;

if (!VOYAGE_CONFIG.apiKey) {
  throw new Error('VOYAGE_API_KEY environment variable is required');
} 