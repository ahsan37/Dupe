export const PINECONE_CONFIG = {
  apiKey: process.env.PINECONE_API_KEY!,
  
  // Environment-based index configuration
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

  // Dense embedding configuration (using Voyage AI directly)
  denseEmbedding: {
    provider: 'voyage' as const,
    model: 'voyage-3-large',
    dimension: 1024, // voyage-3-large default dimension
    maxTokens: 32000, // 32K context length
    costPer1MTokens: 0.13 // Voyage pricing
  },

  // Sparse embedding configuration (using Pinecone)
  sparseEmbedding: {
    provider: 'pinecone' as const,
    model: 'pinecone-sparse-english-v0',
    maxTokens: 32000
  },

  // Reranking configuration
  reranking: {
    model: 'bge-reranker-v2-m3',
    topN: 40,
    enabled: true
  },

  // Index creation settings
  index: {
    metric: 'cosine' as const,
    cloud: 'aws' as const,
    region: 'us-east-1' as const,
  },

  // Text processing settings
  chunking: {
    maxChunkTokens: 280, // Target 256-300 tokens per chunk
    overlapPercent: 15, // 10-20% overlap 
    minChunkTokens: 50, // Minimum viable chunk size
    preserveStructure: true, // Keep emails, slack threads, H2 sections intact

  },

  // Search settings
  search: {
    topK: 20,
    includeMetadata: true,
    includeValues: false,
    minScore: 0.7
  },

  // Helper methods
  getIndexNames(): { dense: string; sparse: string } {
    const env = process.env.NODE_ENV === 'production' ? 'production' : 'development';
    return {
      dense: this.environments[env].dense,
      sparse: this.environments[env].sparse
    };
  },

  getNamespace(dupeId: string): string {
    return `dupe-${dupeId}`;
  },

  // Feature flags for gradual rollout
  features: {
    hybridSearchEnabled: process.env.HYBRID_SEARCH_ENABLED === 'true',
    namespaceStructure: process.env.NEW_NAMESPACE_STRUCTURE === 'true',
    legacyIndexSupport: process.env.LEGACY_INDEX_SUPPORT !== 'false' // Default true for backward compatibility
  }
} as const;

if (!PINECONE_CONFIG.apiKey) {
  throw new Error('PINECONE_API_KEY environment variable is required');
}

// Voyage AI configuration
export const VOYAGE_CONFIG = {
  apiKey: process.env.VOYAGE_API_KEY!,
  baseUrl: 'https://api.voyageai.com/v1'
} as const;

if (!VOYAGE_CONFIG.apiKey) {
  throw new Error('VOYAGE_API_KEY environment variable is required');
} 