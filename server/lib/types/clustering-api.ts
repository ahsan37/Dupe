// Types removed since custom config is no longer supported

export interface ClusteringRequest {
  source: 'gmail' | 'test-data';
  dupeId?: string; // Optional - added server-side for internal processing
}

export interface ClusteringCluster {
  id: number;
  size: number;
  name?: string;
  summary?: string;
  items: ClusteringItem[];
  averageConfidence?: number;
}

export interface ClusteringItem {
  id: string;
  title: string;
  preview: string;
  source: 'gmail' | 'test-data';
  confidence?: number;
  coordinates?: number[];
}

export interface ClusteringResponse {
  success: boolean;
  error?: string;

  results?: {
    totalItems: number;
    totalClusters: number;
    noisePoints: number;
    accuracy: number;
    clusters: ClusteringCluster[];
    processingTime: number;
    suggestedQuestions?: Array<{
      id: string;
      question: string;
      clusterId: number;
      clusterName: string;
      questionType: 'process' | 'decision' | 'tool' | 'context' | 'expertise';
      confidence: number;
    }>;
     configUsed: {
      //  hdbscan: HDBSCANConfig;
      //  umap: UMAPConfig;
       analysis: {
         enableAINaming: boolean;
         enableNoisreclassification: boolean;
         enableClusterMerging: boolean;
         maxClustersToName: number | undefined;
       };
     };
  };
}

export interface ClusteringStatus {
  stage: 'loading' | 'embedding' | 'reducing' | 'clustering' | 'analyzing' | 'merging' | 'generating-questions' | 'complete' | 'error';
  progress: number;
  description: string;
  error?: string;
  startTime: string;
  currentTime: string;
}

export interface ClusteringJobInfo {
  jobId: string;
  userId: string;
  source: 'gmail' | 'test-data';
  status: ClusteringStatus;
  results?: ClusteringResponse['results'];
} 