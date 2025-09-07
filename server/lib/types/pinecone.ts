/**
 * Pinecone Type Definitions
 * 
 * Purpose: Define all TypeScript interfaces and types for:
 * - Vector records and metadata
 * - API responses
 * - Search results
 * - Configuration objects
 */

// Core vector record structure
export interface VectorRecord {
  id: string;
  values: number[];
  metadata: VectorMetadata;
}

// Metadata structure for our use case
export interface VectorMetadata {
  dupeId: string; // ID of the dupe that owns this content
  kbId: string;
  text: string;
  title?: string;
  fileName?: string;
  chunkIndex?: number;
  totalChunks?: number;
  fileType?: string;
  createdAt?: string;
  [key: string]: unknown;
}

// Search result from Pinecone
export interface SearchMatch {
  id: string;
  score: number;
  metadata: VectorMetadata;
  values?: number[];
}

// Search response structure
export interface SearchResponse {
  matches: SearchMatch[];
  namespace?: string;
  usage?: {
    readUnits: number;
  };
}

// Citation for RAG responses
export interface Citation {
  text: string;                    // Content for both OpenAI and frontend display
  source: {
    title?: string;                // For frontend citation display
    dupeId?: string;               // For OpenAI person attribution
  };
  score?: number;                  // Similarity score from vector search
}

// Per-dupe search result
export interface DupeSearchResult {
  dupeId: string;
  citations: Citation[];
}

// RAG query response
export interface QueryResponse {
  answer: string;
  citations: Citation[];
  dupeResults?: DupeSearchResult[];  // Optional: per-dupe breakdown
  tokensUsed: number;
  generationTime: number;
}

// Index management
export interface IndexInfo {
  name: string;
  dimension: number;
  metric: string;
  status: 'Initializing' | 'Ready' | 'Failed';
  spec: {
    serverless: {
      cloud: string;
      region: string;
    };
  };
}

// Embedding model configuration
export interface EmbeddingModel {
  name: string;
  dimension: number;
  maxTokens: number;
  costPer1MTokens: number;
  recommended: boolean;
}

// Text processing result
export interface ChunkingResult {
  chunks: string[];
  totalTokens: number;
  oversizedChunks: Array<{
    index: number;
    estimatedTokens: number;
    preview: string;
  }>;
}

// API operation results
export interface OperationResult {
  success: boolean;
  error?: string;
  data?: unknown;
}

export interface IngestionResult extends OperationResult {
  data?: {
    vectorIds: string[];
    chunksProcessed: number;
    tokensUsed: number;
  };
}

// Knowledge base mapping (for your existing system)
export interface KnowledgeBaseMapping {
  id: string;
  name: string;
  pineconeIndexName: string;
  embeddingModel: string;
  createdAt: string;
  updatedAt: string;
} 


