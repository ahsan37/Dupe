export const PINECONE_CONFIG = {
  apiKey: process.env.PINECONE_API_KEY!,
  
  defaultEmbeddingModel: 'multilingual-e5-large',
  
  embeddingModel: {
    name: 'multilingual-e5-large',
    dimension: 1024,
    maxTokens: 507,
    costPer1MTokens: 0.02
  },
  
  index: {
    metric: 'cosine' as const,
    cloud: 'aws' as const,
    region: 'us-east-1' as const, 
  },
  
  chunking: {
    maxChunkSize: 1800,
    overlap: 200,
    minChunkSize: 100
  },
  
  search: {
    topK: 5,
    includeMetadata: true,
    includeValues: false
  }
} as const;

if (!PINECONE_CONFIG.apiKey) {
  throw new Error('PINECONE_API_KEY environment variable is required');
} 