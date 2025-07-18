/**
 * UMAP Service for Auto-Onboarding
 * 
 * Handles dimensionality reduction before clustering:
 * - Reduces 1024-dim Voyage embeddings to lower dimensions
 * - Uses 10-15 dimensions for clustering (preserves more structure)
 * - Provides separate 2D reduction for visualization
 * - Optimized for subsequent HDBSCAN clustering
 * - Configurable parameters for different data types
 */

import { UMAP } from 'umap-js';
import type { EmbeddingPoint, UMAPConfig, UMAPResult } from '@/lib/types/clustering';

export class UMAPService {
  
  /**
   * Reduce embeddings for clustering (10-15 dimensions)
   * Preserves more semantic structure for better clustering
   */
  async reduceForClustering(embeddings: EmbeddingPoint[], dataType: string = 'emails'): Promise<UMAPResult> {
    const config = this.getOptimalClusteringConfig(embeddings.length, dataType);
    return this.reduceEmbeddings(embeddings, config);
  }

  /**
   * Reduce embeddings for visualization (2 dimensions)
   * Optimized for charts and UI display
   */
  async reduceForVisualization(embeddings: EmbeddingPoint[], dataType: string = 'emails'): Promise<UMAPResult> {
    const config = this.getOptimalVisualizationConfig(embeddings.length, dataType);
    return this.reduceEmbeddings(embeddings, config);
  }

  /**
   * Reduce dimensionality of embeddings using UMAP
   */
  async reduceEmbeddings(embeddings: EmbeddingPoint[], config: UMAPConfig): Promise<UMAPResult> {
    console.log(`[umap-service.ts] Starting UMAP dimensionality reduction...`);

    if (embeddings.length === 0) {
      throw new Error('Cannot reduce embeddings: empty input array');
    }

    if (embeddings.length < config.nNeighbors) {
      config = { ...config, nNeighbors: Math.max(1, embeddings.length - 1) };
    }

    const startTime = Date.now();
    
    try {
      // Convert EmbeddingPoints to matrix format for UMAP
      const vectors = embeddings.map(point => point.vector);
      const originalDimensions = vectors[0].length;

      // Create and configure UMAP (using only supported parameters)
      const umap = new UMAP({
        nNeighbors: config.nNeighbors,
        minDist: config.minDist,
        nComponents: config.nComponents
      });

      // Fit and transform the data
      const reducedVectors = await umap.fitAsync(vectors);
      
      const duration = Date.now() - startTime;
      console.log(`[umap-service.ts] UMAP reduction completed in ${duration}ms`);
      
      if (reducedVectors.length !== embeddings.length) {
        throw new Error(`UMAP output size mismatch: expected ${embeddings.length}, got ${reducedVectors.length}`);
      }

      if (reducedVectors[0].length !== config.nComponents) {
        throw new Error(`UMAP dimension mismatch: expected ${config.nComponents}, got ${reducedVectors[0].length}`);
      }

      return {
        reducedEmbeddings: reducedVectors,
        config,
        originalDimensions,
        reducedDimensions: config.nComponents,
        processedAt: new Date().toISOString()
      };

    } catch (error) {
      console.error('[umap-service.ts] UMAP reduction failed:', error);
      throw new Error(`UMAP reduction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get optimal UMAP configuration for clustering (10-15 dimensions)
   * Preserves more semantic structure than 2D for better clustering
   */
  getOptimalClusteringConfig(dataSize: number, dataType: string): UMAPConfig {
    console.log(`[umap-service.ts] Calculating optimal UMAP clustering config for ${dataSize} ${dataType} points...`);

    // Base configuration optimized for clustering
    const baseConfig: UMAPConfig = {
      nNeighbors: 15,
      minDist: 0.0,  // Tighter for clustering (preserve local structure)
      nComponents: 12, // Good balance for most datasets
      metric: 'cosine', // Good for text embeddings
      randomState: 42
    };
    
    let config = { ...baseConfig };

    // Adjust nComponents based on data size
    if (dataSize < 50) {
      config = { ...config, nComponents: 8 }; // Smaller for tiny datasets
    } else if (dataSize < 200) {
      config = { ...config, nComponents: 10 }; // Medium-small
    } else if (dataSize > 1000) {
      config = { ...config, nComponents: 15 }; // Larger for big datasets
    }

    // Adjust nNeighbors based on data size
    if (dataSize < 50) {
      config = {
        ...config,
        nNeighbors: Math.max(2, Math.floor(dataSize / 3)),
        minDist: 0.0 // Very tight for clustering
      };
    } else if (dataSize > 1000) {
      config = {
        ...config,
        nNeighbors: 30,
        minDist: 0.0 // Keep tight for clustering
      };
    }

    // Data type adjustments (minimal for clustering)
    switch (dataType.toLowerCase()) {
      case 'emails':
      case 'gmail':
        // Email threads: preserve semantic structure
        config = { ...config, minDist: 0.0, metric: 'cosine' };
        break;
        
      case 'documents':
      case 'files':
        // Documents: may need slight spacing
        config = { ...config, minDist: 0.01, metric: 'cosine' };
        break;
        
      default:
        // Keep base configuration
        break;
    }

    // Ensure nNeighbors doesn't exceed data size
    config = { 
      ...config, 
      nNeighbors: Math.min(config.nNeighbors, Math.max(2, dataSize - 1))
    };

    console.log(`[umap-service.ts] Using ${config.nComponents}D clustering config for ${dataSize} ${dataType} points`);

    return config;
  }

  /**
   * Get optimal UMAP configuration for visualization (2 dimensions)
   * Optimized for readability and visual separation
   */
  getOptimalVisualizationConfig(dataSize: number, dataType: string): UMAPConfig {
    console.log(`[umap-service.ts] Calculating optimal UMAP visualization config for ${dataSize} ${dataType} points...`);

    // Base configuration optimized for visualization
    const baseConfig: UMAPConfig = {
      nNeighbors: 15,
      minDist: 0.1,  // Some spacing for readability
      nComponents: 2, // Always 2D for visualization
      metric: 'cosine',
      randomState: 42
    };
    
    let config = { ...baseConfig };

    // Adjust for data size (similar to clustering but with different minDist)
    if (dataSize < 50) {
      config = {
        ...config,
        nNeighbors: Math.max(2, Math.floor(dataSize / 3)),
        minDist: 0.05 // Tighter for small datasets
      };
    } else if (dataSize > 1000) {
      config = {
        ...config,
        nNeighbors: 30,
        minDist: 0.25 // More space for large datasets
      };
    }

    // Data type adjustments for visualization
    switch (dataType.toLowerCase()) {
      case 'emails':
      case 'gmail':
        config = { ...config, minDist: 0.05, metric: 'cosine' };
        break;
        
      case 'documents':
      case 'files':
        config = { ...config, minDist: 0.15, metric: 'cosine' };
        break;
        
      case 'conversations':
      case 'slack':
        config = { ...config, minDist: 0.1, metric: 'cosine' };
        break;
        
      default:
        break;
    }

    // Ensure nNeighbors doesn't exceed data size
    config = { 
      ...config, 
      nNeighbors: Math.min(config.nNeighbors, Math.max(2, dataSize - 1))
    };

    console.log(`[umap-service.ts] Using 2D visualization config for ${dataSize} ${dataType} points`);

    return config;
  }

  /**
   * Get optimal UMAP configuration for given data characteristics
   * @deprecated Use getOptimalClusteringConfig or getOptimalVisualizationConfig instead
   */
  getOptimalConfig(dataSize: number, dataType: string): UMAPConfig {
    console.warn('getOptimalConfig is deprecated. Use getOptimalClusteringConfig or getOptimalVisualizationConfig instead.');
    return this.getOptimalClusteringConfig(dataSize, dataType);
  }

  /**
   * Validate UMAP configuration
   */
  validateConfig(config: UMAPConfig, dataSize: number): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (config.nNeighbors >= dataSize) {
      errors.push(`nNeighbors (${config.nNeighbors}) must be less than data size (${dataSize})`);
    }

    if (config.nNeighbors < 2) {
      errors.push(`nNeighbors must be at least 2, got ${config.nNeighbors}`);
    }

    if (config.minDist < 0 || config.minDist > 1) {
      errors.push(`minDist must be between 0 and 1, got ${config.minDist}`);
    }

    if (config.nComponents < 1) {
      errors.push(`nComponents must be at least 1, got ${config.nComponents}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
} 