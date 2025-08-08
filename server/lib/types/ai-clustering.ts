import type { ClusteredPoint } from './clustering';

/**
 * Analysis result for determining which clusters should be merged
 */
export interface ClusterMergeAnalysis {
  shouldMerge: boolean;
  clusterPairs: Array<{
    sourceClusterId: number;
    targetClusterId: number;
    reason: string;
    confidenceScore: number; // 0-1 scale
  }>;
}

/**
 * Result of selective merging between two clusters
 */
export interface SelectiveMergeResult {
  emailsToMove: Array<{
    emailId: string;
    fromCluster: number;
    toCluster: number;
    reason: string;
    confidence: number; // 0-1 scale as specified in the new prompt
  }>;
  newClusterName: string;
  newClusterSummary: string;
  rationale: string; // Overall explanation of the decision
}

/**
 * Cluster data structure for merge analysis
 */
export interface ClusterForMergeAnalysis {
  id: number;
  name: string;
  summary: string;
  size: number;
  items: ClusteredPoint[];
}

/**
 * Complete merge operation result
 */
export interface ClusterMergeResult {
  mergesPerformed: number;
  totalEmailsMoved: number;
  mergeDetails: Array<{
    sourceCluster: number;
    targetCluster: number;
    emailsMoved: number;
    newName?: string;
    newSummary?: string;
    rationale?: string; // Overall rationale for the merge
    sourceClusterRemoved?: boolean; // Whether the source cluster was removed after the merge
  }>;
} 