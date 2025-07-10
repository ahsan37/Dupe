/**
 * End-to-end test for the auto-onboarding pipeline
 * 
 * This script tests the full flow:
 * 1. Text -> Embeddings (EmbeddingService)
 * 2. Embeddings -> Reduced Dimensions (UMAPService)
 * 3. Reduced Embeddings -> Clusters (HDBSCANService)
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { EmbeddingService } from '../../lib/services/auto-onboarding/embedding/embedding-service';
import { UMAPService } from '../../lib/services/auto-onboarding/clustering/umap-service';
import { hdbscanService } from '../../lib/services/auto-onboarding/clustering/hdbscan-service';
import { EmbeddingPoint, ClusteredPoint } from '../../lib/types/clustering';
import { AnalysisService } from '../../lib/services/auto-onboarding/analysis/analysis-service';
import { NamedAndSummarizedCluster } from '../../lib/types/auto-onboarding';

interface ShackletonEmail {
  id: string;
  subject: string;
  full_text: string;
}

interface ShackletonThread {
  threadId: string;
  emails: ShackletonEmail[];
}

// Load and process the Shackleton email data
function loadShackletonData(): { id: string, text: string }[] {
  const filePath = path.join(__dirname, '..', '..', 'lib', 'utils', 'shackleton-s-month-threads.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const threads: ShackletonThread[] = JSON.parse(fileContent);

  return threads.map(thread => {
    const combinedText = thread.emails
      .map(email => `${email.subject}\n${email.full_text}`)
      .join('\n\n---\n\n');
    return {
      id: thread.threadId,
      text: combinedText,
    };
  }).slice(0, 100); // Use the first 100 threads for a reasonably sized test
}


async function runTest() {
  console.log('🚀 Starting auto-onboarding pipeline test with Shackleton data...');
  const realData = loadShackletonData();
  console.log(`   • Loaded ${realData.length} email threads.`);

  try {
    // --- 1. Embedding Generation ---
    console.log('\n--- Step 1: Generating Embeddings ---');
    const embeddingService = new EmbeddingService();
    const contentToEmbed = realData.map(item => ({
      id: item.id,
      content: item.text,
      userId: 'test-user',
      dupeId: 'test-dupe-shackleton',
      serviceType: 'gmail' as const,
      sourceId: `shackleton-thread-${item.id}`,
      metadata: {
        extractedAt: new Date().toISOString(),
        contentType: 'text/plain',
        size: item.text.length,
        confidence: 0.99
      }
    }));
    const originalEmbeddings: EmbeddingPoint[] = await embeddingService.generateEmbeddings(contentToEmbed);
    console.log(`✅ Generated ${originalEmbeddings.length} embeddings.`);
    console.log(`   • Embedding dimension: ${originalEmbeddings[0]?.vector.length}`);

    // --- 2. Dimensionality Reduction with UMAP ---
    console.log('\n--- Step 2: Reducing Dimensionality with UMAP ---');
    const umapService = new UMAPService();
    const umapResult = await umapService.reduceForClustering(originalEmbeddings, 'emails');
    console.log(`✅ Reduced embeddings to ${umapResult.reducedDimensions} dimensions for clustering.`);

    // Re-combine UMAP results with original metadata for clustering
    const reducedEmbeddingsForClustering: EmbeddingPoint[] = originalEmbeddings.map((point, index) => ({
      ...point,
      vector: umapResult.reducedEmbeddings[index]
    }));

    // --- 3. Clustering with HDBSCAN ---
    console.log('\n--- Step 3: Clustering with HDBSCAN ---');
    
    // Check if the clustering service is available first
    const isHealthy = await hdbscanService.isServiceAvailable();
    if (!isHealthy) {
      console.error('❌ Clustering service is not available. Please ensure the Python service is running.');
      return;
    }
    console.log('   • Clustering service is healthy.');

    const hdbscanConfig = hdbscanService.getOptimalConfig('emails', reducedEmbeddingsForClustering.length);
    const clusteringResult = await hdbscanService.cluster(reducedEmbeddingsForClustering, hdbscanConfig);

    console.log('✅ Clustering complete!');
    console.log(`   • Total points: ${clusteringResult.totalPoints}`);
    console.log(`   • Clustered points: ${clusteringResult.clusteredPoints}`);
    console.log(`   • Noise points: ${clusteringResult.noisePoints}`);

    // --- 4. Display Results ---
    console.log('\n--- Step 4: Displaying Raw Cluster Results ---');
    const clusters = new Map<number, ClusteredPoint[]>();
    for (const point of clusteringResult.points) {
      if (!clusters.has(point.clusterId)) {
        clusters.set(point.clusterId, []);
      }
      clusters.get(point.clusterId)!.push(point);
    }

    // Sort clusters by size (largest first), noise last
    const sortedClusters = [...clusters.entries()].sort((a, b) => {
      if (a[0] === -1) return 1;
      if (b[0] === -1) return -1;
      return b[1].length - a[1].length;
    });

    for (const [clusterId, items] of sortedClusters) {
      if (clusterId === -1) {
        console.log(`\n-- Noise Points (${items.length} items) --`);
      } else {
        console.log(`\n-- Cluster ${clusterId} (${items.length} items) --`);
      }
      items.slice(0, 3).forEach(item => {
        const preview = item.point.metadata.content.split('\n')[0].substring(0, 80);
        console.log(`   • [${item.point.id}] ${preview}...`);
      });
      if (items.length > 3) {
        console.log(`   ... and ${items.length - 3} more.`);
      }
    }

    // --- 5. Name and Summarize Clusters with AI ---
    console.log('\n\n--- Step 5: Name and Summarize Clusters with AI ---');
    const analysisService = new AnalysisService();
    const namedAndSummarizedClusters: NamedAndSummarizedCluster[] = [];
    const noisePoints: ClusteredPoint[] = clusters.get(-1) || [];

    for (const [clusterId, items] of sortedClusters) {
      if (clusterId === -1) continue;

      console.log(`\n🔍 Analyzing Cluster ${clusterId} (${items.length} items)...`);
      try {
        const name = await analysisService.nameCluster(items);
        const summary = await analysisService.summarizeCluster(items);
        
        console.log(`  ✅ Proposed Name: "${name}"`);
        console.log(`  ✅ Summary: "${summary}"`);

        namedAndSummarizedClusters.push({
          id: clusterId,
          name,
          summary,
          itemIds: items.map(p => p.point.id)
        });
      } catch (error) {
        console.error(`  ❌ Failed to analyze cluster ${clusterId}:`, error);
      }
    }

    // --- 6. Re-evaluate Noise Points ---
    console.log(`\n\n--- Step 6: Re-evaluating ${noisePoints.length} Noise Points ---`);
    if (noisePoints.length > 0 && namedAndSummarizedClusters.length > 0) {
      for (const noisePoint of noisePoints) {
        console.log(`\n🧠 Analyzing noise point [${noisePoint.point.id}]...`);
        try {
          const result = await analysisService.reclassifyNoisePoint(noisePoint.point, namedAndSummarizedClusters);
          if (result.shouldReclassify && result.targetClusterId !== undefined) {
            const targetCluster = namedAndSummarizedClusters.find(c => c.id === result.targetClusterId);
            console.log(`  ✅ Recommendation: Move to Cluster ${result.targetClusterId} ("${targetCluster?.name}")`);
            console.log(`  - Reason: ${result.reason}`);
          } else {
            console.log(`  - Recommendation: Keep as noise.`);
            console.log(`  - Reason: ${result.reason}`);
          }
        } catch (error) {
          console.error(`  ❌ Failed to analyze noise point ${noisePoint.point.id}:`, error);
        }
      }
    } else {
      console.log("No noise points to re-evaluate or no clusters to move them to.");
    }


    console.log('\n\n✅ Auto-onboarding pipeline test finished successfully!');

  } catch (error) {
    console.error('\n❌ An error occurred during the pipeline test:', error);
    process.exit(1);
  }
}

runTest(); 