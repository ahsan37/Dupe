/**
 * Query Service
 * 
 * Handles all query processing business logic:
 * - Authentication and validation
 * - Access control and permission checking
 * - Data transformation (KB grouping by dupe)
 * - Search orchestration
 */

import { NextRequest } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { checkKnowledgeBaseAccess } from '@/lib/data/supabase';
import { pineconeQuery } from '@/lib/services/vectorstore/pinecone-query';
import type { 
  QueryServiceResult, 
  ProcessedQueryData, 
  QueryProcessingOptions,
  QueryValidationResult
} from '@/lib/types/query-service';
import type { QueryKBsRequest } from '@/lib/types/query';
import type { KnowledgeBaseData } from '@/lib/types/knowledge-base';

export class QueryService {
  
  /**
   * Process a complete knowledge base query
   */
  async processKnowledgeBaseQuery(
    req: NextRequest,
    options: QueryProcessingOptions = {}
  ): Promise<QueryServiceResult> {
    const startTime = options.startTime || Date.now();
    
    try {
      const authToken = extractAuthToken(req);
      if (!authToken) {
        return {
          success: false,
          error: 'Authorization header required'
        };
      }

      const validation = await this.validateRequest(req);
      if (!validation.isValid || !validation.user || !validation.body) {
        return {
          success: false,
          error: validation.errors?.join(', ') || 'Invalid request'
        };
      }

      const { user, body } = validation;
      const { kb_ids, question, previous_response_id } = body;

      console.log(`[Query Service] Processing query: "${question}" across ${kb_ids.length} KBs for user ${user.id}`);

      const { accessible, inaccessible } = await this.checkAccess(kb_ids, authToken);
      
      if (accessible.length === 0) {
        return {
          success: false,
          error: 'No accessible knowledge bases found'
        };
      }

      if (inaccessible.length > 0) {
        return {
          success: false,
          error: `Access denied to knowledge bases: ${inaccessible.join(', ')}`
        };
      }

      const { dupeKBPairs, dupeNameMap } = this.buildDupeMapping(accessible);

      console.log(`[Query Service] Cross-dupe query setup:`, {
        totalKBs: accessible.length,
        dupesInvolved: dupeKBPairs.length,
        dupeBreakdown: dupeKBPairs.map(p => ({ dupeId: p.dupeId, kbCount: p.kbIds.length }))
      });

      const searchResults = await pineconeQuery.queryKnowledgeBases(
        dupeKBPairs,
        question
      );

      console.log(`[Query Service] Search completed: ${searchResults.citations.length} citations found`);

      const processedData: ProcessedQueryData = {
        userId: user.id,
        kbIds: kb_ids,
        question,
        previousResponseId: previous_response_id,
        accessibleKBs: accessible,
        dupeKBPairs,
        dupeNameMap,
        searchResults,
        startTime
      };

      return {
        success: true,
        data: processedData
      };

    } catch (error) {
      console.error('[Query Service] Processing failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }



  
  /**
   * Validate request and authenticate user
   */
  private async validateRequest(req: NextRequest): Promise<QueryValidationResult> {
    try {
      const authToken = extractAuthToken(req);
      if (!authToken) {
        return {
          isValid: false,
          errors: ['Authorization header required']
        };
      }

      const { user } = await authenticateUserAndGetClient(authToken);
      if (!user) {
        return {
          isValid: false,
          errors: ['User not authenticated']
        };
      }

      const body: QueryKBsRequest = await req.json();
      const { kb_ids, question } = body;

      const errors: string[] = [];

      if (!kb_ids || !Array.isArray(kb_ids) || kb_ids.length === 0) {
        errors.push('kb_ids array is required and must not be empty');
      }

      if (!question || typeof question !== 'string' || question.trim().length === 0) {
        errors.push('question string is required and must not be empty');
      }

      if (errors.length > 0) {
        return {
          isValid: false,
          errors
        };
      }

      return {
        isValid: true,
        user,
        body
      };

    } catch (error) {
      console.error('[Query Service] Request validation failed:', error);
      return {
        isValid: false,
        errors: ['Failed to validate request']
      };
    }
  }


  /**
   * Check knowledge base access for user
   */
  private async checkAccess(kbIds: string[], authToken: string) {
    const { supabaseClient } = await authenticateUserAndGetClient(authToken);
    return await checkKnowledgeBaseAccess(kbIds, supabaseClient);
  }


  /**
   * Build dupe-KB mappings for cross-dupe querying
   */
  private buildDupeMapping(accessible: KnowledgeBaseData[]) {
    const dupeNameMap = new Map<string, string>();
    accessible.forEach(kb => {
      if (kb.dupe_id && kb.owner_display_name) {
        dupeNameMap.set(kb.dupe_id, kb.owner_display_name);
      }
    });

    console.log('[Query Service] Created Dupe Name Map:', Object.fromEntries(dupeNameMap));

    // Group KBs by dupe
    const dupeKBMap = new Map<string, string[]>();
    
    accessible.forEach((kb: KnowledgeBaseData) => {
      const dupeId = kb.dupe_id;
      if (!dupeKBMap.has(dupeId)) {
        dupeKBMap.set(dupeId, []);
      }
      dupeKBMap.get(dupeId)!.push(kb.id);
    });

    const dupeKBPairs = Array.from(dupeKBMap.entries()).map(([dupeId, kbIds]) => ({
      dupeId,
      kbIds
    }));

    return { dupeKBPairs, dupeNameMap };
  }
}

export const queryService = new QueryService();
