// Types for clustering operations in auto-onboarding
export interface EmbeddingPoint {
  id: string;
  vector: number[];
  metadata: {
    content: string;
    source: string;
    sourceType: 'gmail' | 'notion' | 'gdrive' | 'slack' | 'other';
    userId: string;
    dupeId: string;
    timestamp?: string;
    additionalData?: Record<string, string | number | boolean | Date>;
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

export interface ClusterResult {
  clusterId: number;
  points: EmbeddingPoint[];
  centroid: number[];
  size: number;
  coherenceScore: number;
  topicKeywords: string[];
  suggestedName: string;
  confidence: number;
}

export interface HDBSCANResult {
  clusters: ClusterResult[];
  noisyPoints: EmbeddingPoint[];
  config: HDBSCANConfig;
  totalPoints: number;
  clusteredPoints: number;
  silhouetteScore: number;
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