/**
 * Query API Types
 * 
 * Purpose: Define TypeScript interfaces for query operations:
 * - Request/response types for query-kbs API
 * - Performance metadata tracking
 * - Error response structures
 */

export interface QueryKBsRequest {
  kb_ids: string[];
  question: string;
  /**
   * Optional prior conversation turns for multi‑turn conversations.
   * The server will append the current question as the latest user turn.
   */
  previous_response_id?: string;
}

export interface QueryKBsResponse {
  success: boolean;
  answer?: string;
  citations: Array<{
    text: string;
    score: number;
    source: {
      title?: string;
      fileName?: string;
      kbId: string;
      chunkIndex?: number;
    };
  }>;
  metadata: QueryMetadata;
  error?: string;
}

export interface QueryMetadata {
  query_time_ms: number;
  kb_count: number;
  accessible_kb_count: number;
  citations_found: number;
  search_score_range?: {
    min: number;
    max: number;
  };
  tokens_used?: number;
  generation_time_ms?: number;
  ai_model?: string;
  auth_time_ms?: number;
  access_check_time_ms?: number;
  search_time_ms?: number;
  ai_generation_time_ms?: number;
  hybrid_alpha?: number;
} 