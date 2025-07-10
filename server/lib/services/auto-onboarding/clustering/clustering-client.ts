/**
 * Client for communicating with the Python HDBSCAN clustering microservice
 * 
 * This client handles:
 * - HTTP communication with the Python service
 * - Request/response transformation
 * - Error handling and retries
 * - Service health checks
 */

import axios, { AxiosInstance } from 'axios';
import type { EmbeddingPoint, ClusteredPoint, HDBSCANConfig } from '@/lib/types/clustering';

export interface ClusteringServiceConfig {
  baseUrl: string;
  timeout: number;
  maxRetries: number;
}

export interface ClusteringRequest {
  embeddings: number[][];
  point_ids: string[];
  metadata: Array<{
    content: string;
    source: string;
    userId: string;
    dupeId: string;
  }>;
  config: HDBSCANConfig;
}

export interface PointMetadata {
  content: string;
  source: string;
  userId: string;
  dupeId: string;
}

// Response from Python service
export interface PythonClusteringResponse {
  points: Array<{
    id: string;
    clusterId: number;
    probability: number;
    metadata: PointMetadata;
    coordinates: number[];
  }>;
  cluster_summary: {
    n_clusters: number;
    n_noise_points: number;
    n_total_points: number;
    cluster_sizes: Record<string, number>;
    noise_ratio: number;
  };
  algorithm_info: {
    algorithm: string;
    parameters: HDBSCANConfig;
    input_dimensions: number;
    library_version: string;
  };
}

export interface ClusteringServiceStatus {
  clusterer_ready: boolean;
  last_result_available: boolean;
  supported_metrics: string[];
  version: string;
}

export class ClusteringClient {
  private client: AxiosInstance;
  private config: ClusteringServiceConfig;

  constructor(config: Partial<ClusteringServiceConfig> = {}) {
    this.config = {
      baseUrl: config.baseUrl || process.env.CLUSTERING_SERVICE_URL || 'http://localhost:8001',
      timeout: config.timeout || 30000, // 30 seconds
      maxRetries: config.maxRetries || 3
    };

    this.client = axios.create({
      baseURL: this.config.baseUrl,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request/response interceptors for logging
    this.client.interceptors.request.use(
      (config) => {
        console.log(`[ClusteringClient] ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        console.error('[ClusteringClient] Request error:', error);
        return Promise.reject(error);
      }
    );

    this.client.interceptors.response.use(
      (response) => {
        console.log(`[ClusteringClient] Response ${response.status} from ${response.config.url}`);
        return response;
      },
      (error) => {
        console.error('[ClusteringClient] Response error:', error.response?.status, error.message);
        return Promise.reject(error);
      }
    );
  }

  /**
   * Perform HDBSCAN clustering on reduced embeddings
   */
  async cluster(
    embeddings: EmbeddingPoint[],
    config: HDBSCANConfig
  ): Promise<{ points: ClusteredPoint[], summary: PythonClusteringResponse['cluster_summary'] }> {
    try {
      console.log(`[ClusteringClient] Clustering ${embeddings.length} points...`);

      const embeddingsById = new Map(embeddings.map(p => [p.id, p]));

      // Transform embeddings to request format
      const request: ClusteringRequest = {
        embeddings: embeddings.map(point => point.vector),
        point_ids: embeddings.map(point => point.id),
        metadata: embeddings.map(point => point.metadata),
        config: config
      };

      const response = await this.retryRequest(async () => {
        return await this.client.post<PythonClusteringResponse>('/hdbscan/cluster', request);
      });

      // Transform response to our format
      const clusteredPoints: ClusteredPoint[] = response.data.points.map(point => ({
        point: embeddingsById.get(point.id)!,
        clusterId: point.clusterId,
        confidence: point.probability,
        reducedCoordinates: point.coordinates
      }));

      console.log(`[ClusteringClient] Clustering complete: ${response.data.cluster_summary.n_clusters} clusters, ${response.data.cluster_summary.n_noise_points} noise points`);

      return {
        points: clusteredPoints,
        summary: response.data.cluster_summary
      };

    } catch (error) {
      console.error('[ClusteringClient] Clustering failed:', error);
      throw new Error(`Clustering service failed: ${error}`);
    }
  }

  /**
   * Check if the clustering service is healthy
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/health');
      return response.status === 200 && response.data.status === 'healthy';
    } catch (error) {
      console.error('[ClusteringClient] Health check failed:', error);
      return false;
    }
  }

  /**
   * Get clustering service status
   */
  async getStatus(): Promise<ClusteringServiceStatus> {
    try {
      const response = await this.client.get<ClusteringServiceStatus>('/hdbscan/status');
      return response.data;
    } catch (error) {
      console.error('[ClusteringClient] Status check failed:', error);
      throw new Error(`Status check failed: ${error}`);
    }
  }

  /**
   * Retry a request with exponential backoff
   */
  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    attempt: number = 1
  ): Promise<T> {
    try {
      return await requestFn();
    } catch (error) {
      if (attempt >= this.config.maxRetries) {
        throw error;
      }

      const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
      console.log(`[ClusteringClient] Retry ${attempt}/${this.config.maxRetries} after ${delay}ms`);
      
      await new Promise(resolve => setTimeout(resolve, delay));
      return this.retryRequest(requestFn, attempt + 1);
    }
  }
}

// Export singleton instance
export const clusteringClient = new ClusteringClient(); 