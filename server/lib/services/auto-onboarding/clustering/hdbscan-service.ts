/**
 * HDBSCAN Service for Auto-Onboarding
 * 
 * This service handles HDBSCAN clustering by communicating with the Python microservice.
 * It provides a clean interface for the auto-onboarding pipeline while leveraging
 * the production-grade Python HDBSCAN implementation.
 */

import { clusteringClient, type ClusteringServiceStatus } from './clustering-client';
import type { 
  EmbeddingPoint, 
  HDBSCANConfig, 
  HDBSCANResult 
} from '@/lib/types/clustering';

export class HDBSCANService {
  
  /**
   * Perform HDBSCAN clustering on UMAP-reduced embeddings
   * 
   * @param embeddings - Array of embedding points with reduced dimensions
   * @param config - HDBSCAN configuration parameters
   * @returns Promise<HDBSCANResult> - Clustering results with unified point structure
   */
  async cluster(
    embeddings: EmbeddingPoint[], 
    config: Partial<HDBSCANConfig> = {}
  ): Promise<HDBSCANResult> {
    console.log(`[hdbscan-service.ts] Starting HDBSCAN clustering for ${embeddings.length} points...`);
    
    try {
      if (!embeddings || embeddings.length === 0) {
        throw new Error('No embeddings provided for clustering');
      }
      
      // Set default configuration optimized for email clustering
      const clusteringConfig: HDBSCANConfig = {
        min_cluster_size: config.min_cluster_size || 2,
        min_samples: config.min_samples || 1,
        cluster_selection_epsilon: config.cluster_selection_epsilon || 0.0,
        metric: config.metric || 'euclidean',
        clusterSelectionMethod: config.clusterSelectionMethod || 'eom'
      };

      console.log('[hdbscan-service.ts] Final HDBSCAN config:', clusteringConfig);
      
      const isHealthy = await clusteringClient.healthCheck();
      if (!isHealthy) {
        throw new Error('HDBSCAN clustering service is not available');
      }
      
      // Perform clustering via Python microservice
      const { points: clusteredPoints, summary } = await clusteringClient.cluster(embeddings, clusteringConfig);
            
      // Build result object
      const result: HDBSCANResult = {
        points: clusteredPoints,
        config: clusteringConfig,
        processedAt: new Date().toISOString(),
        totalPoints: summary.n_total_points,
        clusteredPoints: summary.n_total_points - summary.n_noise_points,
        noisePoints: summary.n_noise_points,
        clusterCount: summary.n_clusters
      };
      
      console.log(`[hdbscan-service.ts] Clustering complete: ${summary.n_clusters} clusters, ${summary.n_noise_points} noise points`);
      
      return result;
      
    } catch (error) {
      console.error('[hdbscan-service.ts] HDBSCAN clustering failed:', error);
      throw new Error(`HDBSCAN clustering failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  
  /**
   * Get optimal HDBSCAN configuration for different data types
   */
  getOptimalConfig(
    dataType: 'emails' | 'documents' | 'general' = 'emails',
    dataSize: number = 100
  ): HDBSCANConfig {
    // Use truly minimal constraints - let HDBSCAN find natural clusters
    const config = {
      min_cluster_size: 2, // Absolute minimum (1-point clusters are noise by definition)
              min_samples: 1,     // Minimum sensitivity to allow small dense regions
        cluster_selection_epsilon: 0.0,  // No additional merging constraints
      metric: 'euclidean' as const,   // UMAP output is optimized for Euclidean distance
      clusterSelectionMethod: 'eom' as const  // Excess of Mass - standard method
    };
    
    console.log(`[hdbscan-service.ts] Using minimal constraints for ${dataType} (${dataSize} points) - let HDBSCAN find natural clusters`);
    
    return config;
  }
  
  /**
   * Check if the clustering service is available
   */
  async isServiceAvailable(): Promise<boolean> {
    try {
      return await clusteringClient.healthCheck();
    } catch (error) {
      console.error('Failed to check clustering service health:', error);
      return false;
    }
  }
  
  /**
   * Get clustering service status and capabilities
   */
  async getServiceStatus(): Promise<ClusteringServiceStatus> {
    try {
      return await clusteringClient.getStatus();
    } catch (error) {
      console.error('Failed to get clustering service status:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const hdbscanService = new HDBSCANService(); 