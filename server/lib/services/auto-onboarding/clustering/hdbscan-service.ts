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
    console.log(`🔍 Starting HDBSCAN clustering for ${embeddings.length} points...`);
    
    try {
      // Validate inputs
      if (!embeddings || embeddings.length === 0) {
        throw new Error('No embeddings provided for clustering');
      }
      
      // Set default configuration optimized for email clustering
      const clusteringConfig: HDBSCANConfig = {
        minClusterSize: config.minClusterSize || 5,
        minSamples: config.minSamples || 3,
        clusterSelectionEpsilon: config.clusterSelectionEpsilon || 0.0,
        metric: config.metric || 'euclidean',
        clusterSelectionMethod: config.clusterSelectionMethod || 'eom'
      };
      
      console.log('HDBSCAN configuration:', clusteringConfig);
      
      // Check if clustering service is available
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
        noisePoints: summary.n_noise_points
      };
      
      console.log(`✅ HDBSCAN clustering complete:`);
      console.log(`   • ${summary.n_clusters} clusters found`);
      console.log(`   • ${summary.n_noise_points} noise points`);
      console.log(`   • ${summary.noise_ratio.toFixed(2)}% noise ratio`);
      
      return result;
      
    } catch (error) {
      console.error('❌ HDBSCAN clustering failed:', error);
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
    const configs = {
      emails: {
        minClusterSize: Math.max(3, Math.floor(dataSize * 0.05)), // 5% of data or min 3
        minSamples: Math.max(2, Math.floor(dataSize * 0.02)), // 2% of data or min 2
        clusterSelectionEpsilon: 0.0,
        metric: 'euclidean' as const, // UMAP output is optimized for Euclidean distance
        clusterSelectionMethod: 'eom' as const
      },
      documents: {
        minClusterSize: Math.max(5, Math.floor(dataSize * 0.1)), // 10% of data or min 5
        minSamples: Math.max(3, Math.floor(dataSize * 0.05)), // 5% of data or min 3
        clusterSelectionEpsilon: 0.1,
        metric: 'euclidean' as const, // UMAP output is optimized for Euclidean distance
        clusterSelectionMethod: 'eom' as const
      },
      general: {
        minClusterSize: Math.max(3, Math.floor(dataSize * 0.05)), // 5% of data or min 3
        minSamples: Math.max(2, Math.floor(dataSize * 0.02)),   // 2% of data or min 2
        clusterSelectionEpsilon: 0.0,
        metric: 'euclidean' as const, // Correct metric for UMAP output
        clusterSelectionMethod: 'eom' as const
      }
    };
    
    const config = configs[dataType];
    console.log(`📊 Optimal HDBSCAN config for ${dataType} (${dataSize} points):`, config);
    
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