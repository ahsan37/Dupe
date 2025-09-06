/**
 * Embedding Service
 * 
 * Handles all embedding generation operations:
 * - Dense embeddings via Voyage AI
 * - Sparse embeddings via Pinecone
 * - Query vs document embedding optimization
 * - Batch processing and error handling
 */

import { pinecone } from '@/lib/clients/pinecone';
import { PINECONE_CONFIG, VOYAGE_CONFIG } from '@/lib/config/pinecone';

export class EmbeddingService {
  private client = pinecone;

  // ============================================================================
  // DENSE EMBEDDINGS (Voyage AI)
  // ============================================================================

  /**
   * Generate dense embeddings for documents using Voyage AI
   */
  async generateDenseEmbeddings(texts: string[]): Promise<number[][]> {
    try {
      console.log(`Generating dense embeddings using ${PINECONE_CONFIG.denseEmbedding.model}`);
      
      const response = await fetch(`${VOYAGE_CONFIG.baseUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${VOYAGE_CONFIG.apiKey}`
        },
        body: JSON.stringify({
          input: texts,
          model: PINECONE_CONFIG.denseEmbedding.model,
          input_type: 'document'
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json() as { data: Array<{ embedding: number[] }> };
      return data.data.map(item => item.embedding);
    } catch (error) {
      console.error('Dense embedding generation failed:', error);
      throw new Error(`Dense embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate dense embedding for a single query using Voyage AI
   */
  async generateQueryEmbedding(query: string): Promise<number[]> {
    try {
      console.log(`Generating query embedding using ${PINECONE_CONFIG.denseEmbedding.model}`);
      
      const response = await fetch(`${VOYAGE_CONFIG.baseUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${VOYAGE_CONFIG.apiKey}`
        },
        body: JSON.stringify({
          input: [query],
          model: PINECONE_CONFIG.denseEmbedding.model,
          input_type: 'query' 
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json() as { data: Array<{ embedding: number[] }> };
      
      if (!data.data || data.data.length === 0) {
        throw new Error('No embedding data returned for query');
      }

      return data.data[0].embedding;
    } catch (error) {
      console.error('Query embedding generation failed:', error);
      throw new Error(`Query embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ============================================================================
  // SPARSE EMBEDDINGS (Pinecone)
  // ============================================================================

  /**
   * Generate sparse embeddings for documents using Pinecone
   */
  async generateSparseEmbeddings(texts: string[]): Promise<Array<{ indices: number[]; values: number[] }>> {
    console.log(`Generating sparse embeddings using ${PINECONE_CONFIG.sparseEmbedding.model}`);   
    try {
        const response = await this.client.inference.embed(
            PINECONE_CONFIG.sparseEmbedding.model,
            texts,
            { input_type: 'passage', truncate: 'END' }  
        );
        
        return response.data.map(e => {
            if (!('sparseIndices' in e)) throw new Error('Missing sparse fields');
            const indices = e.sparseIndices as number[];
            const values  = e.sparseValues  as number[];
        
            if (indices.length > 1000) {                  
            const top = indices
                .map((idx, i) => ({ idx, val: values[i] }))
                .sort((a, b) => b.val - a.val)
                .slice(0, 1000);
            return {
                indices: top.map(t => t.idx),
                values : top.map(t => t.val)
            };
            }
            return { indices, values };
        });
  
    } catch (error) {
      console.error('Sparse embedding generation failed:', error);
      throw new Error(`Sparse embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate sparse embedding for a single query using Pinecone
   */
  async generateSparseQueryEmbedding(query: string): Promise<{ indices: number[]; values: number[] }> {
    try {
      console.log(`Generating sparse query embedding using ${PINECONE_CONFIG.sparseEmbedding.model}`);
      
      const response = await this.client.inference.embed(
        PINECONE_CONFIG.sparseEmbedding.model,
        [query],
        { 
          input_type: 'query',
          truncate: 'END' 
        }
      );

      const embedding = response.data[0];
      if ('sparseIndices' in embedding && 'sparseValues' in embedding) {
        return { 
          indices: embedding.sparseIndices as number[], 
          values: embedding.sparseValues as number[] 
        };
      }
      throw new Error('Expected sparse embedding with sparseIndices and sparseValues');
    } catch (error) {
      console.error('Sparse query embedding generation failed:', error);
      throw new Error(`Sparse query embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Generate both dense and sparse embeddings in parallel for efficiency
   */
  async generateHybridEmbeddings(texts: string[]): Promise<{
    dense: number[][];
    sparse: Array<{ indices: number[]; values: number[] }>;
  }> {
    const [dense, sparse] = await Promise.all([
      this.generateDenseEmbeddings(texts),
      this.generateSparseEmbeddings(texts)
    ]);

    return { dense, sparse };
  }

  /**
   * Generate both dense and sparse query embeddings in parallel
   */
  async generateHybridQueryEmbeddings(query: string): Promise<{
    dense: number[];
    sparse: { indices: number[]; values: number[] };
  }> {
    const [dense, sparse] = await Promise.all([
      this.generateQueryEmbedding(query),
      this.generateSparseQueryEmbedding(query)
    ]);

    return { dense, sparse };
  }
}

export const embeddingService = new EmbeddingService();
