// Types for clustering operations in auto-onboarding
export interface EmbeddingPoint {
  id: string;
  vector: number[];
  metadata: {
    originalId?: string; // Optional field to trace back to source
    content: string;    
    source: string;     
    userId: string;     
    dupeId: string;    
  };
}

export interface UMAPConfig {
  nNeighbors: number;
  minDist: number;
  nComponents: number;
  metric: 'euclidean' | 'cosine' | 'manhattan';
  randomState?: number;
}

export interface UMAPResult {
  reducedEmbeddings: number[][];
  config: UMAPConfig;
  originalDimensions: number;
  reducedDimensions: number;
  processedAt: string;
}

export interface HDBSCANConfig {
  minClusterSize: number;
  minSamples: number;
  clusterSelectionEpsilon: number;
  metric: 'euclidean' | 'cosine' | 'manhattan';
  clusterSelectionMethod: 'eom' | 'leaf';
}

/**
 * Individual point with its cluster assignment
 * clusterId: -1 for noise, 0+ for actual clusters
 */
export interface ClusteredPoint {
  point: EmbeddingPoint;
  clusterId: number; // -1 for noise, 0+ for actual clusters
  reducedCoordinates: number[];
  outlierScore?: number;
  confidence?: number;
}

/**
 * Summary information about a cluster (excludes noise points)
 */
export interface ClusterSummary {
  clusterId: number;
  size: number;
  centroid: number[];
  coherenceScore: number;
  topicKeywords: string[];
  suggestedName: string;
  confidence: number;
  pointIds: string[]; // References to points in this cluster
}

export interface HDBSCANResult {
  points: ClusteredPoint[]; // All points with their cluster assignments (-1 for noise)
  clusterSummaries?: ClusterSummary[]; // Summary info for each cluster (excludes noise)
  config: HDBSCANConfig;
  totalPoints: number;
  clusteredPoints: number; // Points with clusterId >= 0
  noisePoints: number; // Points with clusterId = -1
  silhouetteScore?: number;
  processedAt: string;
}

export interface ClusteringPipeline {
  embeddingPoints: EmbeddingPoint[];
  umapResult: UMAPResult;
  hdbscanResult: HDBSCANResult;
  processingStats: {
    totalDuration: number;
    embeddingDuration: number;
    umapDuration: number;
    hdbscanDuration: number;
    analysisJudgment: number;
  };
} 