/**
 * Index Management Utilities
 * 
 * Purpose: Manage creation and maintenance of Pinecone indexes for hybrid search
 * - Create dense and sparse indexes
 * - Validate index configurations
 * - Environment-specific index management
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { PINECONE_CONFIG } from '@/lib/config/pinecone';

interface IndexCreationResult {
  success: boolean;
  indexName: string;
  type: 'dense' | 'sparse';
  error?: string;
}



class IndexManager {
  private client: Pinecone;

  constructor() {
    this.client = new Pinecone({
      apiKey: PINECONE_CONFIG.apiKey,
    });
  }

  /**
   * Create both dense and sparse indexes for development environment
   */
  async createDevelopmentIndexes(): Promise<{
    dense: IndexCreationResult;
    sparse: IndexCreationResult;
  }> {
    const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
    
    console.log('🏗️ Creating development indexes...');
    
    const [denseResult, sparseResult] = await Promise.all([
      this.createDenseIndex(denseIndexName),
      this.createSparseIndex(sparseIndexName)
    ]);

    return {
      dense: denseResult,
      sparse: sparseResult
    };
  }

  /**
   * Create both dense and sparse indexes for production environment
   */
  async createProductionIndexes(): Promise<{
    dense: IndexCreationResult;
    sparse: IndexCreationResult;
  }> {
    // Get production index names directly
    const denseIndexName = PINECONE_CONFIG.environments.production.dense;
    const sparseIndexName = PINECONE_CONFIG.environments.production.sparse;
    
    console.log('🚀 Creating production indexes...');
    
    const [denseResult, sparseResult] = await Promise.all([
      this.createDenseIndex(denseIndexName),
      this.createSparseIndex(sparseIndexName)
    ]);

    return {
      dense: denseResult,
      sparse: sparseResult
    };
  }

  /**
   * Create a dense index for vector storage
   */
  async createDenseIndex(indexName: string): Promise<IndexCreationResult> {
    try {
      console.log(`📊 Creating dense index: ${indexName}`);
      
      // Check if index already exists
      const exists = await this.indexExists(indexName);
      if (exists) {
        console.log(`✅ Dense index ${indexName} already exists`);
        return {
          success: true,
          indexName,
          type: 'dense'
        };
      }

      const startTime = Date.now();
      
      await this.client.createIndex({
        name: indexName,
        dimension: PINECONE_CONFIG.denseEmbedding.dimension,
        metric: PINECONE_CONFIG.index.metric,
        spec: {
          serverless: {
            cloud: PINECONE_CONFIG.index.cloud,
            region: PINECONE_CONFIG.index.region,
          },
        },
        // Enable metadata filtering for dupeId and kbId
        metadataConfig: {
          indexed: ['dupeId', 'kbId', 'fileName', 'fileType']
        },
        waitUntilReady: true,
      });

      const duration = Date.now() - startTime;
      console.log(`✅ Dense index ${indexName} created successfully in ${duration}ms`);
      
      return {
        success: true,
        indexName,
        type: 'dense'
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ Failed to create dense index ${indexName}:`, errorMessage);
      
      return {
        success: false,
        indexName,
        type: 'dense',
        error: errorMessage
      };
    }
  }

  /**
   * Create a sparse index for keyword-based storage
   */
  async createSparseIndex(indexName: string): Promise<IndexCreationResult> {
    try {
      console.log(`🔍 Creating sparse index: ${indexName}`);
      
      // Check if index already exists
      const exists = await this.indexExists(indexName);
      if (exists) {
        console.log(`✅ Sparse index ${indexName} already exists`);
        return {
          success: true,
          indexName,
          type: 'sparse'
        };
      }

      const startTime = Date.now();
      
      // Create sparse index for external sparse vectors (bring your own vectors)
      await this.client.createIndex({
        name: indexName,
        vectorType: 'sparse', // Key parameter for sparse indexes
        metric: 'dotproduct', // Required for sparse indexes
        spec: {
          serverless: {
            cloud: PINECONE_CONFIG.index.cloud,
            region: PINECONE_CONFIG.index.region,
          },
        },
        // Enable metadata filtering for dupeId and kbId
        metadataConfig: {
          indexed: ['dupeId', 'kbId', 'fileName', 'fileType']
        },
        waitUntilReady: true,
      });

      const duration = Date.now() - startTime;
      console.log(`✅ Sparse index ${indexName} created successfully in ${duration}ms`);
      
      return {
        success: true,
        indexName,
        type: 'sparse'
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ Failed to create sparse index ${indexName}:`, errorMessage);
      
      return {
        success: false,
        indexName,
        type: 'sparse',
        error: errorMessage
      };
    }
  }

  /**
   * Check if an index exists
   */
  async indexExists(indexName: string): Promise<boolean> {
    try {
      const description = await this.client.describeIndex(indexName);
      return description.status?.ready === true;
    } catch (error) {
      // If it's a 404, the index doesn't exist
      if (error instanceof Error && error.message.includes('404')) {
        return false;
      }
      // For other errors, re-throw
      throw error;
    }
  }

  /**
   * Get detailed information about an index
   */
  async getIndexInfo(indexName: string) {
    try {
      return await this.client.describeIndex(indexName);
    } catch (error) {
      console.error(`Failed to get index info for ${indexName}:`, error);
      return null;
    }
  }

  /**
   * List all existing indexes
   */
  async listIndexes() {
    try {
      const response = await this.client.listIndexes();
      return response.indexes || [];
    } catch (error) {
      console.error('Failed to list indexes:', error);
      return [];
    }
  }

  /**
   * Delete an index (useful for cleanup during development)
   */
  async deleteIndex(indexName: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.client.deleteIndex(indexName);
      console.log(`🗑️ Deleted index: ${indexName}`);
      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ Failed to delete index ${indexName}:`, errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Validate current environment setup
   */
  async validateEnvironmentSetup(): Promise<{
    dense: { exists: boolean; ready: boolean };
    sparse: { exists: boolean; ready: boolean };
  }> {
    const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
    
    const [denseInfo, sparseInfo] = await Promise.all([
      this.getIndexInfo(denseIndexName),
      this.getIndexInfo(sparseIndexName)
    ]);

    return {
      dense: {
        exists: denseInfo !== null,
        ready: denseInfo?.status?.ready === true
      },
      sparse: {
        exists: sparseInfo !== null,
        ready: sparseInfo?.status?.ready === true
      }
    };
  }
}

// Export singleton instance
export const indexManager = new IndexManager();

// Export helper functions
export async function ensureDevelopmentIndexes() {
  const result = await indexManager.createDevelopmentIndexes();
  
  const success = result.dense.success && result.sparse.success;
  if (!success) {
    const errors = [
      !result.dense.success && `Dense: ${result.dense.error}`,
      !result.sparse.success && `Sparse: ${result.sparse.error}`
    ].filter(Boolean);
    
    throw new Error(`Failed to create development indexes: ${errors.join(', ')}`);
  }
  
  console.log('🎉 Development indexes ready!');
  return result;
}

export async function ensureProductionIndexes() {
  const result = await indexManager.createProductionIndexes();
  
  const success = result.dense.success && result.sparse.success;
  if (!success) {
    const errors = [
      !result.dense.success && `Dense: ${result.dense.error}`,
      !result.sparse.success && `Sparse: ${result.sparse.error}`
    ].filter(Boolean);
    
    throw new Error(`Failed to create production indexes: ${errors.join(', ')}`);
  }
  
  console.log('🚀 Production indexes ready!');
  return result;
} 