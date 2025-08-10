/**
 * Enhanced reporting types for clustering orchestrator
 * Captures detailed information about each stage of the clustering pipeline
 */

import type { ClusterMergeResult, ClusterMergeAnalysis } from './ai-clustering';
import { HDBSCANConfig } from './clustering';

export interface ClusteringReport {
  reportId: string;
  userId: string;
  source: 'gmail' | 'test-data';
  startTime: string;
  endTime?: string;
  totalProcessingTime?: number;
  
  // Pipeline stages
  stages: {
    dataLoading: DataLoadingStage;
    embedding: EmbeddingStage;
    dimensionalityReduction: DimensionalityReductionStage;
    clustering: ClusteringStage;
    aiAnalysis: AiAnalysisStage;
    merging: MergingStage;
    formatting: FormattingStage;
  };
  
  // Final results
  finalResults?: {
    totalItems: number;
    totalClusters: number;
    noisePoints: number;
    accuracy: number;
    processingTime: number;
  };
  
  // Configuration used
  configuration: {
    hdbscan: HDBSCANConfig;
    umap: {
      n_neighbors: number;
      n_components: number;
      min_dist: number;
      metric: string;
    };
    analysis: {
      enableAINaming: boolean;
      enableNoisreclassification: boolean;
      enableClusterMerging: boolean;
      maxClustersToName: number | undefined;
    };
  };
  
  // Errors and warnings
  errors: Array<{
    stage: string;
    error: string;
    timestamp: string;
  }>;
  
  warnings: Array<{
    stage: string;
    warning: string;
    timestamp: string;
  }>;
}

export interface DataLoadingStage {
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  
  itemsLoaded?: number;
  dataSource: string;
  
  decisions: Array<{
    type: 'data_filtering' | 'content_extraction' | 'validation';
    description: string;
    impact: string;
    timestamp: string;
  }>;
  
  error?: string;
}

export interface EmbeddingStage {
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  
  embeddingsGenerated?: number;
  embeddingModel?: string;
  vectorDimensions?: number;
  
  decisions: Array<{
    type: 'content_preprocessing' | 'chunking_strategy' | 'embedding_model_selection';
    description: string;
    impact: string;
    timestamp: string;
  }>;
  
  error?: string;
}

export interface DimensionalityReductionStage {
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  
  originalDimensions?: number;
  reducedDimensions?: number;
  umapConfig?: {
    n_neighbors?: number;
    min_dist?: number;
    n_components?: number;
    metric?: string;
  };
  
  decisions: Array<{
    type: 'parameter_optimization' | 'dimension_selection' | 'metric_choice';
    description: string;
    impact: string;
    timestamp: string;
  }>;
  
  error?: string;
}

export interface ClusteringStage {
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  
  clustersFound?: number;
  noisePointsInitial?: number;
  hdbscanConfig?: HDBSCANConfig;
  serviceHealth?: boolean;
  
  decisions: Array<{
    type: 'parameter_tuning' | 'cluster_validation' | 'noise_handling';
    description: string;
    impact: string;
    timestamp: string;
  }>;
  
  error?: string;
}

export interface AiAnalysisStage {
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  
  clustersAnalyzed?: number;
  clustersNamed?: number;
  noisePointsReclassified?: number;
  
  clusterNamingDecisions: Array<{
    clusterId: number;
    originalSize: number;
    generatedName: string;
    generatedSummary: string;
    confidence: number;
    reasoning: string;
    timestamp: string;
  }>;
  
  noiseReclassificationDecisions: Array<{
    pointId: string;
    originalCluster: number;
    targetCluster?: number;
    decision: 'RECLASSIFY' | 'KEEP_NOISE';
    reasoning: string;
    confidence: number;
    timestamp: string;
  }>;
  
  decisions: Array<{
    type: 'cluster_naming' | 'noise_reclassification' | 'quality_assessment';
    description: string;
    impact: string;
    timestamp: string;
  }>;
  
  error?: string;
}

export interface MergingStage {
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  
  mergeAnalysisResult?: ClusterMergeAnalysis;
  mergeExecutionResult?: ClusterMergeResult;
  
  mergeDecisions: Array<{
    sourceClusterId: number;
    targetClusterId: number;
    sourceName: string;
    targetName: string;
    analysisReason: string;
    analysisConfidence: number;
    emailsConsidered: number;
    emailsActuallyMoved: number;
    newClusterName?: string;
    newClusterSummary?: string;
    mergeRationale: string;
    timestamp: string;
  }>;
  
  decisions: Array<{
    type: 'merge_analysis' | 'selective_merging' | 'cluster_renaming';
    description: string;
    impact: string;
    timestamp: string;
  }>;
  
  error?: string;
}

export interface FormattingStage {
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  
  finalClusterCount?: number;
  finalItemCount?: number;
  
  decisions: Array<{
    type: 'result_formatting' | 'confidence_calculation' | 'sorting_strategy';
    description: string;
    impact: string;
    timestamp: string;
  }>;
  
  error?: string;
}

export interface ReportUpdate {
  reportId: string;
  stage: keyof ClusteringReport['stages'];
  update: Partial<DataLoadingStage | EmbeddingStage | DimensionalityReductionStage | ClusteringStage | AiAnalysisStage | MergingStage | FormattingStage>;
  timestamp: string;
}