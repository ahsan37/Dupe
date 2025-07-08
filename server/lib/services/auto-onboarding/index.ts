// Main exports for auto-onboarding service
export { AutoOnboardingOrchestrator } from './orchestrator';

// Embedding services
export { EmbeddingService } from './embedding/embedding-service';
export { BatchProcessor } from './embedding/batch-processor';

// Clustering services
export { UMAPService } from './clustering/umap-service';
export { HDBSCANService } from './clustering/hdbscan-service';
export { ClusterAnalyzer } from './clustering/cluster-analyzer';

// Knowledge space services
export { KnowledgeSpaceCreator } from './knowledge-space/creator';
export { ContentOrganizer } from './knowledge-space/content-organizer';

// Trigger services
export { ServiceConnectionHandler } from './triggers/service-connection-handler';
export { OnboardingDetector } from './triggers/onboarding-detector';

// Re-export types
export type * from '@/lib/types/auto-onboarding';
export type * from '@/lib/types/clustering'; 