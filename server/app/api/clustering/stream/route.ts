import { NextRequest } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { ClusteringOrchestrator } from '@/lib/services/onboarding/clustering-orchestrator';
import { ClusteringDataLoader } from '@/lib/services/onboarding/data/clustering-data-loader';
import { EmbeddingService } from '@/lib/services/onboarding/embedding/embedding-service';
import { UMAPService } from '@/lib/services/onboarding/clustering/umap-service';
import { HDBSCANService } from '@/lib/services/onboarding/clustering/hdbscan-service';
import type { ClusteringRequest, ClusteringStatus } from '@/lib/types/clustering-api';

export async function POST(req: NextRequest) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const body = await req.json() as ClusteringRequest;
    if (!body.source || !['gmail', 'test-data'].includes(body.source)) {
      return new Response('Invalid source', { status: 400 });
    }

    const { data: dupeData, error: dupeError } = await supabaseClient
      .from('dupes')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (dupeError || !dupeData) {
      return new Response('User dupe not found', { status: 404 });
    }

    const dupeId = dupeData.id;

    // Create a readable stream for real-time updates
    const stream = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        
        const sendUpdate = (data: Record<string, unknown>) => {
          const chunk = encoder.encode(`data: ${JSON.stringify(data)}\n\n`);
          controller.enqueue(chunk);
        };

        // Send initial connection message
        sendUpdate({ type: 'connected', timestamp: new Date().toISOString() });

        // Enhanced clustering with detailed metric tracking
        const orchestrator = new ClusteringOrchestrator();
        
        // Create service instances for direct access  
        const dataLoader = new ClusteringDataLoader();
        const embeddingService = new EmbeddingService();
        const umapService = new UMAPService();
        const hdbscanService = new HDBSCANService();
        
        // Track metrics throughout the pipeline
        const pipelineMetrics: Record<string, unknown> = {
          dataLoadingMetrics: null,
          embeddingMetrics: null,
          umapMetrics: null,
          clusteringMetrics: null,
          aiAnalysisMetrics: null,
          mergingMetrics: null
        };
        
        // Enhanced status callback that captures detailed metrics
        const enhancedStatusCallback = (status: ClusteringStatus) => {
          // Send basic status update
          sendUpdate({
            type: 'status',
            stage: status.stage,
            progress: status.progress,
            description: status.description,
            startTime: status.startTime,
            currentTime: status.currentTime,
            error: status.error
          });
        };

        // Run the pipeline and capture metrics at each stage
        (async () => {
          try {
            const startTime = Date.now();
            
            // Stage 1: Data Loading
            enhancedStatusCallback({
              stage: 'loading',
              progress: 0,
              description: `Loading ${body.source} data...`,
              startTime: new Date(startTime).toISOString(),
              currentTime: new Date().toISOString()
            });

            // Load data with detailed metrics
            const dataResult = await dataLoader.loadData(body.source, user.id);
            if (!dataResult.success) {
              throw new Error(dataResult.error);
            }

            pipelineMetrics.dataLoadingMetrics = {
              itemsLoaded: dataResult.data.length,
              dataSource: body.source,
              duration: Date.now() - startTime
            };

            // Send detailed data loading metrics
            sendUpdate({
              type: 'stage_complete',
              stage: 'dataLoading',
              metrics: pipelineMetrics.dataLoadingMetrics,
              timestamp: new Date().toISOString()
            });

            // Stage 2: Embeddings  
            const embeddingStart = Date.now();
            enhancedStatusCallback({
              stage: 'embedding',
              progress: 20,
              description: `Generating embeddings for ${dataResult.data.length} items...`,
              startTime: new Date(startTime).toISOString(),
              currentTime: new Date().toISOString()
            });

            const contentToEmbed = dataLoader.convertToExtractedContent(dataResult.data, dupeId);
            const embeddings = await embeddingService.generateEmbeddings(contentToEmbed);
            
            pipelineMetrics.embeddingMetrics = {
              embeddingsGenerated: embeddings.length,
              embeddingModel: 'text-embedding-3-small',
              vectorDimensions: 1536,
              duration: Date.now() - embeddingStart
            };

            sendUpdate({
              type: 'stage_complete',
              stage: 'embedding',
              metrics: pipelineMetrics.embeddingMetrics,
              timestamp: new Date().toISOString()
            });

            // Stage 3: Dimensionality Reduction
            const umapStart = Date.now();
            enhancedStatusCallback({
              stage: 'reducing',
              progress: 40,
              description: 'Reducing dimensionality with UMAP...',
              startTime: new Date(startTime).toISOString(),
              currentTime: new Date().toISOString()
            });

            const umapResult = await umapService.reduceForClustering(embeddings, body.source);
            const reducedEmbeddings = embeddings.map((point, index) => ({
              ...point,
              vector: umapResult.reducedEmbeddings[index]
            }));

            pipelineMetrics.umapMetrics = {
              originalDimensions: 1536,
              reducedDimensions: umapResult.reducedDimensions,
              pointsProcessed: embeddings.length,
              duration: Date.now() - umapStart
            };

            sendUpdate({
              type: 'stage_complete',
              stage: 'dimensionalityReduction',
              metrics: pipelineMetrics.umapMetrics,
              timestamp: new Date().toISOString()
            });

            // Stage 4: Clustering
            const clusteringStart = Date.now();
            enhancedStatusCallback({
              stage: 'clustering',
              progress: 60,
              description: 'Clustering with HDBSCAN...',
              startTime: new Date(startTime).toISOString(),
              currentTime: new Date().toISOString()
            });

            const isServiceHealthy = await hdbscanService.isServiceAvailable();
            if (!isServiceHealthy) {
              throw new Error('HDBSCAN clustering service is not available');
            }

            const dataType = body.source === 'gmail' ? 'emails' : 'emails';
            const hdbscanConfig = hdbscanService.getOptimalConfig(dataType, reducedEmbeddings.length);
            const clusteringResult = await hdbscanService.cluster(reducedEmbeddings, hdbscanConfig);

            // Organize clusters with content previews
            const clustersMap = new Map<number, Array<{ point: any; clusterId: number }>>();
            for (const point of clusteringResult.points) {
              if (!clustersMap.has(point.clusterId)) {
                clustersMap.set(point.clusterId, []);
              }
              clustersMap.get(point.clusterId)!.push(point);
            }

            // Create cluster previews with content samples
            const clusterPreviews = [...clustersMap.entries()]
              .filter(([clusterId]) => clusterId !== -1) // Exclude noise
              .sort((a, b) => b[1].length - a[1].length) // Sort by size
              .map(([clusterId, points]) => ({
                id: clusterId,
                size: points.length,
                contentPreviews: points.slice(0, 3).map(p => ({
                  id: p.point.id,
                  title: p.point.metadata?.title || `Item ${p.point.id}`,
                  preview: p.point.metadata?.content ? 
                    p.point.metadata.content.substring(0, 200) + (p.point.metadata.content.length > 200 ? '...' : '') :
                    'No content available'
                }))
              }));

            const noiseCluster = clustersMap.get(-1) || [];

            pipelineMetrics.clusteringMetrics = {
              clustersFound: clusteringResult.clusterCount,
              noisePoints: clusteringResult.noisePoints,
              serviceHealth: true,
              totalPoints: reducedEmbeddings.length,
              accuracy: ((reducedEmbeddings.length - clusteringResult.noisePoints) / reducedEmbeddings.length) * 100,
              duration: Date.now() - clusteringStart,
              config: hdbscanConfig,
              clusterPreviews: clusterPreviews,
              noisePreview: noiseCluster.slice(0, 3).map(p => ({
                id: p.point.id,
                title: p.point.metadata?.title || `Item ${p.point.id}`,
                preview: p.point.metadata?.content ? 
                  p.point.metadata.content.substring(0, 200) + (p.point.metadata.content.length > 200 ? '...' : '') :
                  'No content available'
              }))
            };

            sendUpdate({
              type: 'stage_complete', 
              stage: 'clustering',
              metrics: pipelineMetrics.clusteringMetrics,
              timestamp: new Date().toISOString()
            });

            // Stage 5: AI Analysis
            enhancedStatusCallback({
              stage: 'analyzing',
              progress: 80,
              description: 'Analyzing clusters with AI...',
              startTime: new Date(startTime).toISOString(),
              currentTime: new Date().toISOString()
            });

            // Use orchestrator's AI analysis method
            const aiAnalysisStart = Date.now();
            const namedClusters = await orchestrator['performAIAnalysis'](clusteringResult.points, true, undefined);
            
            pipelineMetrics.aiAnalysisMetrics = {
              clustersAnalyzed: namedClusters.length,
              clustersNamed: namedClusters.filter(c => c.name).length,
              duration: Date.now() - aiAnalysisStart
            };

            sendUpdate({
              type: 'stage_complete',
              stage: 'aiAnalysis', 
              metrics: pipelineMetrics.aiAnalysisMetrics,
              timestamp: new Date().toISOString()
            });

            // Stage 6: Cluster Merging
            enhancedStatusCallback({
              stage: 'merging',
              progress: 90,
              description: 'Optimizing clusters with AI merging...',
              startTime: new Date(startTime).toISOString(),
              currentTime: new Date().toISOString()
            });

            const mergingStart = Date.now();
            let finalPoints = clusteringResult.points;
            let finalClusters = namedClusters;
            
            if (namedClusters.length > 1) {
              const mergeResult = await orchestrator['aiClusteringService'].executeMergeProcess(finalPoints, finalClusters);
              finalPoints = mergeResult.updatedPoints;
              finalClusters = mergeResult.updatedClusters;
            }

            pipelineMetrics.mergingMetrics = {
              mergeDecisions: [],
              duration: Date.now() - mergingStart
            };

            sendUpdate({
              type: 'stage_complete',
              stage: 'merging',
              metrics: pipelineMetrics.mergingMetrics,
              timestamp: new Date().toISOString()
            });

            // Create final result with all actual data
            const finalResult = {
              success: true,
              results: {
                totalItems: dataResult.data.length,
                totalClusters: finalClusters.length,
                noisePoints: finalPoints.filter(p => p.clusterId === -1).length,
                accuracy: pipelineMetrics.clusteringMetrics.accuracy,
                processingTime: Date.now() - startTime,
                clusters: finalClusters.map(cluster => ({
                  id: cluster.id,
                  name: cluster.name,
                  summary: cluster.summary,
                  size: cluster.itemIds.length
                }))
              }
            };

            // Send final results with all metrics
            sendUpdate({
              type: 'complete',
              result: finalResult,
              allMetrics: pipelineMetrics,
              timestamp: new Date().toISOString()
            });
            
            controller.close();
          } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            sendUpdate({
              type: 'error',
              error: errorMessage,
              timestamp: new Date().toISOString()
            });
            controller.close();
          }
        })();
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });

  } catch (error: unknown) {
    console.error('[clustering-stream] Request failed:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}