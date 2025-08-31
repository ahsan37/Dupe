
// Service connection types
export type ServiceType = 'gmail' | 'notion' | 'gdrive' | 'slack' | 'dropbox' | 'linear' | 'github';

export interface ServiceConnection {
  userId: string;
  dupeId: string;
  serviceType: ServiceType;
  connectionId: string;
  connectedAt: string;
  isFirstConnection: boolean;
  dataAvailable: boolean;
}

// Onboarding trigger types
// export interface OnboardingTrigger {
//   userId: string;
//   dupeId: string;
//   triggerType: 'service_connection' | 'manual' | 'bulk_import';
//   serviceConnections: ServiceConnection[];
//   estimatedDataSize: number;
//   priority: 'low' | 'medium' | 'high';
//   scheduledAt?: string;
// }

/**
 * Represents a piece of content extracted from a source system (e.g., Gmail)
 * that is ready to be processed by the auto-onboarding pipeline.
 */
export interface ExtractedContent {
  id: string;
  dupeId: string;
  serviceType: 'gmail' | 'slack' | 'gdrive';
  content: string;
  title?: string;
  metadata?: Record<string, string | number | boolean | Date>;
}

/**
 * Represents a cluster that has been given a name and summary by the AI.
 */
export interface NamedAndSummarizedCluster {
  id: number;
  name: string;
  summary: string;
  itemIds: string[];
}

/**
 * Represents the AI's decision on whether to reclassify a noise point.
 */
export interface ReclassificationResult {
  shouldReclassify: boolean;
  targetClusterId?: number;
  reason: string;
}

/**
 * Represents a personalized question generated for onboarding
 */
export interface OnboardingQuestion {
  id: string;
  question: string;
  clusterId: number;
  clusterName: string;
  questionType: 'process' | 'decision' | 'tool' | 'context' | 'expertise';
  confidence: number;
}



// Knowledge space creation types
export interface KnowledgeSpaceSpec {
  suggestedName: string;
  description: string;
  contentItems: ExtractedContent[];
  confidence: number;
  tags: string[];
  visibility: 'private' | 'org' | 'public';
}

export interface CreatedKnowledgeSpace {
  kbId: string;
  name: string;
  dupeId: string;
  contentCount: number;
  embeddingCount: number;
  createdAt: string;
  spec: KnowledgeSpaceSpec;
}

// Pipeline execution types
export interface OnboardingPipelineConfig {
  batchSize: number;
  maxConcurrency: number;
  embeddingConfig: {
    model: string;
    dimensions: number;
    batchSize: number;
  };
  clusteringConfig: {
    min_cluster_size: number;
    min_samples: number;
    umapComponents: number;
  };
  knowledgeSpaceConfig: {
    minContentPerSpace: number;
    maxSpacesPerUser: number;
    defaultVisibility: 'private' | 'org' | 'public';
  };
}

// export interface OnboardingPipelineResult {
//   userId: string;
//   dupeId: string;
//   trigger: OnboardingTrigger;
//   extractedContent: ExtractedContent[];
//   clusteringPipeline: ClusteringPipeline;
//   knowledgeSpaces: CreatedKnowledgeSpace[];
//   stats: {
//     totalContent: number;
//     successfulEmbeddings: number;
//     clustersFound: number;
//     spacesCreated: number;
//     processingTime: number;
//     errorCount: number;
//   };
//   errors: string[];
//   completedAt: string;
// }

// Status tracking types
// export interface OnboardingStatus {
//   userId: string;
//   dupeId: string;
//   status: 'pending' | 'extracting' | 'embedding' | 'clustering' | 'creating_spaces' | 'completed' | 'failed';
//   progress: number; // 0-100
//   currentStep: string;
//   estimatedTimeRemaining?: number;
//   startedAt: string;
//   updatedAt: string;
//   result?: OnboardingPipelineResult;
//   error?: string;
// } 