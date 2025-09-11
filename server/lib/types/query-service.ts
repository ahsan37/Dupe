/**
 * Query Service Types
 * 
 * Enhanced types for the query service layer beyond basic API types
 */

import type { QueryKBsRequest } from './query';
import type { KnowledgeBaseData } from './knowledge-base';
import type { QueryResponse } from './pinecone';

// User type for validation
interface AuthenticatedUser {
  id: string;
  email?: string;
}

/**
 * Processed query data after validation and access control
 */
export interface ProcessedQueryData {
  userId: string;
  kbIds: string[];
  question: string;
  previousResponseId?: string;
  accessibleKBs: KnowledgeBaseData[];
  dupeKBPairs: Array<{ dupeId: string; kbIds: string[] }>;
  dupeNameMap: Map<string, string>;
  searchResults: QueryResponse;
  startTime: number;
}

/**
 * Query processing options
 */
export interface QueryProcessingOptions {
  previousResponseId?: string;
  startTime?: number;
}

/**
 * Query validation result
 */
export interface QueryValidationResult {
  isValid: boolean;
  user?: AuthenticatedUser;
  body?: QueryKBsRequest;
  errors?: string[];
}

/**
 * Stream metadata for responses
 */
export interface StreamMetadata {
  kb_count: number;
  accessible_kb_count: number;
  dupes_queried: number;
  citations_found: number;
  search_time_ms: number;
  response_id?: string;
  // Sequential processing fields
  sequencePosition?: number;
  totalDupes?: number;
  successfulDupes?: number;
  failedDupes?: number;
  processingTimeMs?: number;
  processingMode?: 'sequential';
  conversationHistoryLength?: number;
}

/**
 * Stream chunk types
 */
export interface StreamChunk {
  type: 'metadata' | 'chunk' | 'complete' | 'done' | 'error' | 'dupe_complete' | 'dupe_error';
  citations?: Array<{
    text: string;
    source: {
      title?: string;
      dupeId?: string;
    };
    score: number;
  }>;
  metadata?: Partial<StreamMetadata> & {
    dupeId?: string;
    dupeName?: string;
    citationsCount?: number;
    totalDupes?: number;
    successfulDupes?: number;
    failedDupes?: number;
    processingTimeMs?: number;
  };
  content?: string;
  fullText?: string;
  error?: string;
  correctedCitations?: Array<{
    text: string;
    source: {
      title?: string;
      dupeId?: string;
    };
    score: number;
  }>;
}

/**
 * Query processing result for service
 */
export interface QueryServiceResult {
  success: boolean;
  data?: ProcessedQueryData;
  error?: string;
}
