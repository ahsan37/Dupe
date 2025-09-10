import { ClusteringDataLoader } from './data/clustering-data-loader';
import { ClusteringEmbeddingService } from './embedding';
import { UMAPService } from './clustering/umap-service';
import { hdbscanService } from './clustering/hdbscan-service';
import { AnalysisService } from './analysis/analysis-service';
import { AiClusteringService } from './ai/ai-clustering-service';
import type { ClusteringRequest, ClusteringResponse, ClusteringCluster, ClusteringItem, ClusteringStatus } from '@/lib/types/clustering-api';
import type { ClusteredPoint, EmbeddingPoint, HDBSCANConfig, UMAPConfig } from '@/lib/types/clustering';
import type { NamedAndSummarizedCluster, OnboardingQuestion } from '@/lib/types/auto-onboarding';

export class ClusteringOrchestrator {
  private dataLoader: ClusteringDataLoader;
  private embeddingService: ClusteringEmbeddingService;
  private umapService: UMAPService;
  private analysisService: AnalysisService;
  private aiClusteringService: AiClusteringService;

  constructor() {
    this.dataLoader = new ClusteringDataLoader();
    this.embeddingService = new ClusteringEmbeddingService();
    this.umapService = new UMAPService();
    this.analysisService = new AnalysisService();
    this.aiClusteringService = new AiClusteringService();
  }


  async runClusteringPipeline(
    request: ClusteringRequest,
    userId: string,
    statusCallback?: (status: ClusteringStatus) => void
  ): Promise<ClusteringResponse> {
    const startTime = Date.now();
    
    try {
      statusCallback?.({
        stage: 'loading',
        progress: 0,
        description: `Loading ${request.source} data...`,
        startTime: new Date(startTime).toISOString(),
        currentTime: new Date().toISOString()
      });

      console.log(`[clustering-orchestrator.ts] Starting clustering pipeline for ${request.source} data...`);
      
      const dataResult = await this.dataLoader.loadData(request.source, userId);
      if (!dataResult.success) {
        return {
          success: false,
          error: dataResult.error
        };
      }

      console.log(`[clustering-orchestrator.ts] Loaded ${dataResult.data.length} items from ${request.source}`);

      // Stage 2: Generate Embeddings
      statusCallback?.({
        stage: 'embedding',
        progress: 20,
        description: `Generating embeddings for ${dataResult.data.length} items...`,
        startTime: new Date(startTime).toISOString(),
        currentTime: new Date().toISOString()
      });

      
      if (!request.dupeId) {
        throw new Error('dupeId is required for clustering pipeline');
      }
      const contentToEmbed = this.dataLoader.convertToExtractedContent(dataResult.data, request.dupeId);
      const embeddings = await this.embeddingService.generateEmbeddings(contentToEmbed);
      
      console.log(`[clustering-orchestrator.ts] Generated ${embeddings.length} embeddings`);

      // Stage 3: Reduce Dimensionality
      statusCallback?.({
        stage: 'reducing',
        progress: 40,
        description: 'Reducing dimensionality with UMAP...',
        startTime: new Date(startTime).toISOString(),
        currentTime: new Date().toISOString()
      });

      const umapResult = await this.umapService.reduceForClustering(embeddings, request.source);
      
      // Re-combine UMAP results with original metadata
      const reducedEmbeddings: EmbeddingPoint[] = embeddings.map((point, index) => ({
        ...point,
        vector: umapResult.reducedEmbeddings[index]
      }));

      console.log(`[clustering-orchestrator.ts] Reduced embeddings to ${umapResult.reducedDimensions} dimensions`);

      // Stage 4: Clustering
      statusCallback?.({
        stage: 'clustering',
        progress: 60,
        description: 'Clustering with HDBSCAN...',
        startTime: new Date(startTime).toISOString(),
        currentTime: new Date().toISOString()
      });

      // Check if clustering service is available
      const isServiceHealthy = await hdbscanService.isServiceAvailable();
      if (!isServiceHealthy) {
        return {
          success: false,
          error: 'HDBSCAN clustering service is not available. Please ensure the Python service is running on port 8001.'
        };
      }

      // Get optimal configuration
      const dataType = request.source === 'gmail' ? 'emails' : 'emails';
      const hdbscanConfig = hdbscanService.getOptimalConfig(dataType, reducedEmbeddings.length);

      const clusteringResult = await hdbscanService.cluster(reducedEmbeddings, hdbscanConfig);
      
      console.log(`[clustering-orchestrator.ts] Clustering complete: ${clusteringResult.clusterCount} clusters, ${clusteringResult.noisePoints} noise points`);

      // Stage 5: AI Analysis (using optimal defaults)
      const enableAINaming = true;
      const enableNoiseReclassification = true;
      const enableClusterMerging = true;
      const maxClustersToName = undefined; // No limit

      let namedClusters: NamedAndSummarizedCluster[] = [];
      if (enableAINaming) {
        statusCallback?.({
          stage: 'analyzing',
          progress: 80,
          description: 'Analyzing clusters with AI...',
          startTime: new Date(startTime).toISOString(),
          currentTime: new Date().toISOString()
        });

        namedClusters = await this.performAIAnalysis(clusteringResult.points, enableNoiseReclassification, maxClustersToName);
      }

      // Stage 6: Cluster Merging
      let finalPoints = clusteringResult.points;
      let finalClusters = namedClusters;
      if (enableClusterMerging && namedClusters.length > 1) {
        statusCallback?.({
          stage: 'merging',
          progress: 90,
          description: 'Optimizing clusters with AI merging...',
          startTime: new Date(startTime).toISOString(),
          currentTime: new Date().toISOString()
        });

        const mergeResult = await this.aiClusteringService.executeMergeProcess(finalPoints, finalClusters);
        finalPoints = mergeResult.updatedPoints;
        finalClusters = mergeResult.updatedClusters;
        
        if (mergeResult.mergeResult.mergesPerformed > 0) {
          const clustersRemoved = mergeResult.mergeResult.mergeDetails.filter(detail => detail.sourceClusterRemoved).length;
          console.log(`[clustering-orchestrator.ts] Cluster merging complete: ${mergeResult.mergeResult.mergesPerformed} merges performed, ${mergeResult.mergeResult.totalEmailsMoved} emails moved, ${clustersRemoved} clusters removed`);
        }
      }

      // Stage 6.5: Generate Onboarding Questions
      let suggestedQuestions: OnboardingQuestion[] = [];
      if (finalClusters.length > 0) {
        statusCallback?.({
          stage: 'generating-questions',
          progress: 95,
          description: 'Generating personalized questions...',
          startTime: new Date(startTime).toISOString(),
          currentTime: new Date().toISOString()
        });

        try {
          suggestedQuestions = await this.analysisService.generateOnboardingQuestions(finalClusters, finalPoints);
          console.log(`[clustering-orchestrator.ts] Generated ${suggestedQuestions.length} onboarding questions`);
        } catch (error) {
          console.error('[clustering-orchestrator.ts] Failed to generate onboarding questions:', error);
          // Continue without questions rather than failing the entire pipeline
        }
      }

      // Stage 7: Format Results
      statusCallback?.({
        stage: 'complete',
        progress: 100,
        description: 'Formatting results...',
        startTime: new Date(startTime).toISOString(),
        currentTime: new Date().toISOString()
      });

      // Debug logging before formatting
      console.log(`[clustering-orchestrator.ts] Before formatting - finalPoints clusters:`, 
        Array.from(new Set(finalPoints.map(p => p.clusterId))).sort((a, b) => a - b));
      console.log(`[clustering-orchestrator.ts] Before formatting - finalClusters:`, 
        finalClusters.map(c => `Cluster ${c.id}: "${c.name}"`));

      const formattedResults = this.formatClusteringResults(
        finalPoints, 
        dataResult.data, 
        clusteringResult,
        finalClusters,
        {
          hdbscan: hdbscanConfig,
          umap: umapResult.config,
          analysis: {
            enableAINaming,
            enableNoisreclassification: enableNoiseReclassification,
            enableClusterMerging,
            maxClustersToName
          }
        }
      );

      // Debug logging after formatting
      console.log(`[clustering-orchestrator.ts] After formatting - total clusters:`, formattedResults.totalClusters);
      console.log(`[clustering-orchestrator.ts] After formatting - cluster details:`, 
        formattedResults.clusters.map(c => `Cluster ${c.id}: "${c.name || 'UNNAMED'}" (${c.size} items)`));

      const processingTime = Date.now() - startTime;
      
      console.log(`[clustering-orchestrator.ts] Pipeline complete in ${processingTime}ms`);

      return {
        success: true,
        results: {
          totalItems: formattedResults.totalItems,
          totalClusters: formattedResults.totalClusters,
          noisePoints: formattedResults.noisePoints,
          accuracy: formattedResults.accuracy,
          clusters: formattedResults.clusters,
          configUsed: formattedResults.configUsed,
          processingTime,
          suggestedQuestions: suggestedQuestions
        }
      };

    } catch (error) {
      console.error('[clustering-orchestrator.ts] Pipeline failed:', error);
      
      statusCallback?.({
        stage: 'error',
        progress: 0,
        description: 'Pipeline failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        startTime: new Date(startTime).toISOString(),
        currentTime: new Date().toISOString()
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred during clustering'
      };
    }
  }






  /**
   * Perform AI analysis on clusters
   */
  private async performAIAnalysis(
    clusteredPoints: ClusteredPoint[], 
    enableNoiseReclassification: boolean, 
    maxClustersToName: number | undefined
  ): Promise<NamedAndSummarizedCluster[]> {
    const clusters = new Map<number, ClusteredPoint[]>();
    for (const point of clusteredPoints) {
      if (!clusters.has(point.clusterId)) {
        clusters.set(point.clusterId, []);
      }
      clusters.get(point.clusterId)!.push(point);
    }

    let sortedClusters = [...clusters.entries()]
      .filter(([clusterId]) => clusterId !== -1)
      .sort((a, b) => b[1].length - a[1].length);

    if (maxClustersToName !== undefined) {
      sortedClusters = sortedClusters.slice(0, maxClustersToName);
    }

    const namedClusters: NamedAndSummarizedCluster[] = [];

    console.log(`[clustering-orchestrator.ts] Analyzing ${sortedClusters.length} clusters with AI${maxClustersToName !== undefined ? ` (limited to ${maxClustersToName})` : ' (no limit)'}...`);

    for (const [clusterId, items] of sortedClusters) {
      try {
        const name = await this.analysisService.nameCluster(items);
        const summary = await this.analysisService.summarizeCluster(items);
        console.log(`[clustering-orchestrator.ts] Summary for cluster ${clusterId}:`, summary);
        
        namedClusters.push({
          id: clusterId,
          name,
          summary,
          itemIds: items.map(p => p.point.id)
        });
      } catch (error) {
        console.error(`[clustering-orchestrator.ts] Failed to analyze cluster ${clusterId}:`, error);
      }
    }

    console.log(`[clustering-orchestrator.ts] Names of clusters: ${namedClusters.map(c => c.name).join(', ')}`);

    if (enableNoiseReclassification && namedClusters.length > 0) {
      const noisePoints = clusters.get(-1) || [];
      console.log(`[clustering-orchestrator.ts] Reclassifying ${noisePoints.length} noise points...`);
      
      let reclassified = 0;
      const reclassificationDecisions: Array<{ pointId: string; decision: string; targetCluster?: number }> = [];
      
      for (const noisePoint of noisePoints) {
        try {
          const result = await this.analysisService.reclassifyNoisePoint(noisePoint.point, namedClusters);
          
          if (result.shouldReclassify && result.targetClusterId !== undefined) {
            // Apply the reclassification by moving the point to the target cluster
            noisePoint.clusterId = result.targetClusterId;
            
            // Add to target cluster
            if (!clusters.has(result.targetClusterId)) {
              clusters.set(result.targetClusterId, []);
            }
            clusters.get(result.targetClusterId)!.push(noisePoint);
            
            reclassified++;
            reclassificationDecisions.push({
              pointId: noisePoint.point.id,
              decision: 'RECLASSIFY',
              targetCluster: result.targetClusterId
            });
          }
        } catch (error) {
          console.error(`[clustering-orchestrator.ts] Failed to reclassify noise point ${noisePoint.point.id}:`, error);
        }
      }
      
      // Remove reclassified points from noise cluster
      if (reclassified > 0) {
        const remainingNoisePoints = noisePoints.filter(np => 
          !reclassificationDecisions.some(d => 
            d.pointId === np.point.id && d.decision === 'RECLASSIFY'
          )
        );
        clusters.set(-1, remainingNoisePoints);
      }
      
      console.log(`[clustering-orchestrator.ts] Reclassified ${reclassified} of ${noisePoints.length} noise points`);
    }

    return namedClusters;
  }

  /**
   * Format clustering results for API response
   */
  private formatClusteringResults(
    clusteredPoints: ClusteredPoint[],
    originalData: { id: string; title: string; content: string; source: string }[],
    clusteringResult: { totalPoints: number },
    namedClusters: NamedAndSummarizedCluster[],
    configUsed: { hdbscan: HDBSCANConfig; umap: UMAPConfig; analysis: { enableAINaming: boolean; enableNoisreclassification: boolean; enableClusterMerging: boolean; maxClustersToName: number | undefined } }
  ) {
    // Group points by cluster
    const clusters = new Map<number, ClusteredPoint[]>();
    for (const point of clusteredPoints) {
      if (!clusters.has(point.clusterId)) {
        clusters.set(point.clusterId, []);
      }
      clusters.get(point.clusterId)!.push(point);
    }

    // Create a lookup for original data
    const dataLookup = new Map(originalData.map(item => [item.id, item]));

    const namedClustersLookup = new Map(namedClusters.map(cluster => [cluster.id, cluster]));

    // Convert to API format
    const formattedClusters: ClusteringCluster[] = [];
    
    for (const [clusterId, items] of clusters.entries()) {
      const clusterItems: ClusteringItem[] = items.map(item => {
        const originalItem = dataLookup.get(item.point.id);
        return {
          id: item.point.id,
          title: originalItem?.title || item.point.metadata.source,
          preview: originalItem?.content || item.point.metadata.content, 
          source: (originalItem?.source as 'gmail' | 'test-data') || 'gmail',
          confidence: item.confidence,
          coordinates: item.reducedCoordinates
        };
      });

      const averageConfidence = items.reduce((sum, item) => sum + (item.confidence || 0), 0) / items.length;
      const namedCluster = namedClustersLookup.get(clusterId);

      formattedClusters.push({
        id: clusterId,
        size: items.length,
        name: namedCluster?.name,
        summary: namedCluster?.summary,
        items: clusterItems,
        averageConfidence
      });
    }

    formattedClusters.sort((a, b) => {
      if (a.id === -1) return 1;
      if (b.id === -1) return -1;
      return b.size - a.size;
    });

    const totalClusters = formattedClusters.filter(cluster => cluster.id !== -1).length;
    const noisePoints = formattedClusters.find(cluster => cluster.id === -1)?.size || 0;
    const accuracy = ((clusteringResult.totalPoints - noisePoints) / clusteringResult.totalPoints) * 100;

    return {
      totalItems: clusteringResult.totalPoints,
      totalClusters,
      noisePoints,
      accuracy,
      clusters: formattedClusters,
      configUsed
    };
  }
} 