import { Pinecone } from '@pinecone-database/pinecone';

export const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY!,
});

// Default embedding model configuration
export const DEFAULT_EMBEDDING_MODEL = 'multilingual-e5-large';
export const DEFAULT_EMBEDDING_DIMENSION = 1024;

