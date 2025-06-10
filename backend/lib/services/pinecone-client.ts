/**
 * Pinecone Client
 * 
 * Purpose: Main interface between your app and Pinecone API
 * - Initialize Pinecone connection
 * - Generate embeddings using hosted models
 * - Manage vector indexes
 * - Perform vector search operations
 * - Handle errors consistently
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { PINECONE_CONFIG } from '@/lib/config/pinecone';
import type { 
  VectorRecord, 
  VectorMetadata,
  SearchResponse, 
  IndexInfo, 
  OperationResult 
} from '@/lib/types/pinecone';

class PineconeClient {
  private client: Pinecone;
  private isInitialized = false;
  // Cache for index existence checks
  private indexExistsCache = new Map<string, { exists: boolean; timestamp: number }>();
  private readonly INDEX_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

  constructor() {
    this.client = new Pinecone({
      apiKey: PINECONE_CONFIG.apiKey,
    });
  }

  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    try {
      console.log(`Generating embeddings for ${texts.length} texts using ${PINECONE_CONFIG.embeddingModel.name}`);
      
      const response = await this.client.inference.embed(
        PINECONE_CONFIG.embeddingModel.name,
        texts,
        { 
          inputType: 'passage',
          truncate: 'END' 
        }
      );

      return response.data.map(embedding => {
        if ('values' in embedding) {
          return embedding.values;
        }
        throw new Error('Expected dense embedding but received sparse embedding');
      });
    } catch (error) {
      console.error('Embedding generation failed:', error);
      throw new Error(`Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async generateQueryEmbedding(query: string): Promise<number[]> {
    try {
      console.log(`Generating query embedding using ${PINECONE_CONFIG.embeddingModel.name}`);
      const startTime = Date.now();
      
      const response = await this.client.inference.embed(
        PINECONE_CONFIG.embeddingModel.name,
        [query],
        { 
          inputType: 'query',
          truncate: 'END' 
        }
      );

      if (!response.data || response.data.length === 0) {
        throw new Error('No embedding data returned for query');
      }

      const embedding = response.data[0];
      if ('values' in embedding) {
        const duration = Date.now() - startTime;
        console.log(`Query embedding generated in ${duration}ms`);
        return embedding.values;
      }
      throw new Error('Expected dense embedding but received sparse embedding');
    } catch (error) {
      console.error('Query embedding generation failed:', error);
      throw new Error(`Query embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async createIndex(indexName: string): Promise<OperationResult> {
    try {
      console.log(`[Pinecone] Creating index ${indexName} with config:`, {
        dimension: PINECONE_CONFIG.embeddingModel.dimension,
        metric: PINECONE_CONFIG.index.metric,
        cloud: PINECONE_CONFIG.index.cloud,
        region: PINECONE_CONFIG.index.region
      });

      const startTime = Date.now();
      await this.client.createIndex({
        name: indexName,
        dimension: PINECONE_CONFIG.embeddingModel.dimension,
        metric: PINECONE_CONFIG.index.metric,
        spec: {
          serverless: {
            cloud: PINECONE_CONFIG.index.cloud,
            region: PINECONE_CONFIG.index.region,
          },
        },
        waitUntilReady: true,
      });

      const duration = Date.now() - startTime;
      console.log(`[Pinecone] Successfully created index ${indexName} in ${duration}ms`);
      return { success: true };
    } catch (error) {
      console.error(`[Pinecone] Failed to create index ${indexName}:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  async indexExists(indexName: string): Promise<boolean> {
    try {
      // Check cache first
      const cached = this.indexExistsCache.get(indexName);
      if (cached && Date.now() - cached.timestamp < this.INDEX_CACHE_TTL) {
        console.log(`Using cached index existence result for ${indexName}: ${cached.exists}`);
        return cached.exists;
      }

      console.log(`Checking index existence for ${indexName}...`);
      const startTime = Date.now();
      
      const description = await this.client.describeIndex(indexName);
      const exists = description.status?.ready === true;
      const duration = Date.now() - startTime;
      
      // Only cache positive results
      if (exists) {
        this.indexExistsCache.set(indexName, {
          exists,
          timestamp: Date.now()
        });
      }
      
      console.log(`Index ${indexName} existence check completed in ${duration}ms: ${exists}`);
      return exists;
    } catch (error) {
      // Don't cache negative results on errors
      console.error(`Error checking index existence for ${indexName}:`, error);
      // If it's a 404, the index definitely doesn't exist
      if (error instanceof Error && error.message.includes('404')) {
        return false;
      }
      // For other errors, we can't be sure, so throw to let caller handle it
      throw error;
    }
  }

  
  async getIndexInfo(indexName: string): Promise<IndexInfo | null> {
    try {
      const description = await this.client.describeIndex(indexName);
      return {
        name: description.name,
        dimension: description.dimension ?? 0,
        metric: description.metric,
        status: description.status?.ready ? 'Ready' : 'Initializing',
        spec: description.spec as IndexInfo['spec']
      };
    } catch (error) {
      console.error(`Failed to get index info for ${indexName}:`, error);
      return null;
    }
  }


  async deleteIndex(indexName: string): Promise<OperationResult> {
    try {
      await this.client.deleteIndex(indexName);
      console.log(`Deleted index: ${indexName}`);
      return { success: true };
    } catch (error) {
      console.error(`Failed to delete index ${indexName}:`, error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }


  async upsertVectors(
    indexName: string, 
    vectors: VectorRecord[], 
    namespace?: string
  ): Promise<OperationResult> {
    try {
      console.log(`[Pinecone] Starting vector upsert to ${indexName}${namespace ? ` (namespace: ${namespace})` : ''}:`, {
        vectorCount: vectors.length,
        firstVectorId: vectors[0]?.id,
        lastVectorId: vectors[vectors.length - 1]?.id
      });

      const startTime = Date.now();
      const index = this.client.index(indexName);
      const targetIndex = namespace ? index.namespace(namespace) : index;

      await targetIndex.upsert(vectors as Parameters<typeof targetIndex.upsert>[0]);
      
      const duration = Date.now() - startTime;
      console.log(`[Pinecone] Successfully upserted ${vectors.length} vectors to ${indexName}${namespace ? ` (namespace: ${namespace})` : ''} in ${duration}ms`);
      return { 
        success: true, 
        data: { vectorCount: vectors.length } 
      };
    } catch (error) {
      console.error(`[Pinecone] Failed to upsert vectors to ${indexName}:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        vectorCount: vectors.length,
        namespace
      });
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }


  async searchVectors(
    indexName: string,
    queryVector: number[],
    options?: {
      topK?: number;
      namespace?: string;
      filter?: Record<string, unknown>;
    }
  ): Promise<SearchResponse> {
    try {
      const index = this.client.index(indexName);
      const targetIndex = options?.namespace ? index.namespace(options.namespace) : index;

      const response = await targetIndex.query({
        vector: queryVector,
        topK: options?.topK || PINECONE_CONFIG.search.topK,
        includeMetadata: PINECONE_CONFIG.search.includeMetadata,
        includeValues: PINECONE_CONFIG.search.includeValues,
        filter: options?.filter,
      });

      return {
        matches: response.matches.map(match => ({
          id: match.id,
          score: match.score || 0,
          metadata: match.metadata as VectorMetadata,
          values: match.values,
        })),
        namespace: options?.namespace,
        usage: response.usage ? { readUnits: response.usage.readUnits ?? 0 } : undefined,
      };
    } catch (error) {
      console.error(`Search failed in ${indexName}:`, error);
      throw new Error(`Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  
  async getIndexStats(indexName: string, namespace?: string): Promise<Record<string, unknown>> {
    try {
      const index = this.client.index(indexName);
      const targetIndex = namespace ? index.namespace(namespace) : index;
      
      return await targetIndex.describeIndexStats();
    } catch (error) {
      console.error(`Failed to get stats for ${indexName}:`, error);
      throw new Error(`Stats retrieval failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

 
  async deleteVectors(
    indexName: string, 
    vectorIds: string[], 
    namespace?: string
  ): Promise<OperationResult> {
    try {
      const index = this.client.index(indexName);
      const targetIndex = namespace ? index.namespace(namespace) : index;

      await targetIndex.deleteMany(vectorIds);
      
      console.log(`Deleted ${vectorIds.length} vectors from ${indexName}`);
      return { success: true };
    } catch (error) {
      console.error(`Failed to delete vectors from ${indexName}:`, error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  
  async testConnection(): Promise<boolean> {
    try {
      await this.client.listIndexes();
      this.isInitialized = true;
      console.log('Pinecone connection successful');
      return true;
    } catch (error) {
      console.error('Pinecone connection failed:', error);
      return false;
    }
  }
}

export const pineconeClient = new PineconeClient(); 