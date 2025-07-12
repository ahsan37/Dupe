/**
 * End-to-end test for the auto-onboarding pipeline with Gmail data
 * 
 * This script tests the full flow using real Gmail data:
 * 1. Fetch Gmail threads -> Extract text content
 * 2. Text -> Embeddings (EmbeddingService)
 * 3. Embeddings -> Reduced Dimensions (UMAPService)
 * 4. Reduced Embeddings -> Clusters (HDBSCANService)
 * 5. AI Analysis -> Named and Summarized Clusters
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
import { gmailService } from '../../lib/services/gmail-service';

// COMMENTED OUT: Shackleton data loading functions
// interface ShackletonEmail {
//   id: string;
//   subject: string;
//   full_text: string;
// }

// interface ShackletonThread {
//   threadId: string;
//   emails: ShackletonEmail[];
// }

// // Load and process the Shackleton email data
// function loadShackletonData(): { id: string, text: string }[] {
//   const filePath = path.join(__dirname, '..', '..', 'lib', 'utils', 'shackleton-s-month-threads.json');
//   const fileContent = fs.readFileSync(filePath, 'utf-8');
//   const threads: ShackletonThread[] = JSON.parse(fileContent);

//   return threads.map(thread => {
//     const combinedText = thread.emails
//       .map(email => `${email.subject}\n${email.full_text}`)
//       .join('\n\n---\n\n');
//     return {
//       id: thread.threadId,
//       text: combinedText,
//     };
//   });
// }

// Gmail data loading function
async function loadGmailData(userId: string): Promise<{ id: string, text: string, title: string }[]> {
  console.log(`🔍 Fetching Gmail threads for user ${userId}...`);
  
  // Check if user has Gmail connected (with retry logic for network issues)
  let hasConnection = false;
  let retryCount = 0;
  const maxRetries = 3;
  
  while (!hasConnection && retryCount < maxRetries) {
    try {
      hasConnection = await gmailService.hasGmailConnected(userId);
      if (!hasConnection) {
        throw new Error('No Gmail connection found. Please connect Gmail first.');
      }
    } catch (error) {
      retryCount++;
      console.log(`⚠️  Connection check failed (attempt ${retryCount}/${maxRetries}):`, error instanceof Error ? error.message : error);
      
      if (retryCount < maxRetries) {
        console.log(`🔄 Retrying in 2 seconds...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      } else {
        throw new Error(`Failed to check Gmail connection after ${maxRetries} attempts. This might be a network issue. Please try running: npm run check:gmail`);
      }
    }
  }

  // Get valid tokens (with retry logic for network issues)
  let tokens = null;
  retryCount = 0;
  
  while (!tokens && retryCount < maxRetries) {
    try {
      tokens = await gmailService.getValidGmailTokens(userId);
      if (!tokens) {
        throw new Error('Gmail tokens are invalid. Please reconnect Gmail.');
      }
    } catch (error) {
      retryCount++;
      console.log(`⚠️  Token retrieval failed (attempt ${retryCount}/${maxRetries}):`, error instanceof Error ? error.message : error);
      
      if (retryCount < maxRetries) {
        console.log(`🔄 Retrying in 2 seconds...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      } else {
        throw new Error(`Failed to get Gmail tokens after ${maxRetries} attempts. This might be a network issue. Please try running: npm run check:gmail`);
      }
    }
  }

  // Fetch threads from Gmail
  const threads = await gmailService.getThreadsFromLastMonth(tokens!.accessToken, tokens!.refreshToken);
  
  console.log(`📧 Found ${threads.length} Gmail conversation threads`);

  // Convert threads to the format expected by the clustering pipeline
  return threads.map(thread => {
    const combinedText = thread.emails
      .map(email => {
        const extracted = gmailService.extractEmailText(email);
        return `${extracted.subject}\n${extracted.text}`;
      })
      .join('\n\n---\n\n');
    
    return {
      id: thread.threadId,
      text: combinedText,
      title: thread.subject
    };
  });
}

async function runGmailTest() {
  console.log('🚀 Starting auto-onboarding pipeline test with Gmail data...');
  
  // NOTE: You'll need to replace this with your actual user ID
  // You can get this from your Supabase auth table or from the frontend
  const userId = '90ddc40b-adbd-47ca-89f8-5e6e7e9dc6a5';

  try {
    // --- Step 0: Load Gmail Data ---
    console.log('\n--- Step 0: Loading Gmail Data ---');
    const gmailData = await loadGmailData(userId);
    console.log(`✅ Loaded ${gmailData.length} Gmail threads.`);

    if (gmailData.length === 0) {
      console.log('❌ No Gmail threads found. Make sure you have Gmail connected and some email conversations.');
      return;
    }

    // --- Step 1: Generate Embeddings ---
    console.log('\n--- Step 1: Generating Embeddings ---');
    const embeddingService = new EmbeddingService();
    const contentToEmbed = gmailData.map(item => ({
      id: item.id,
      content: item.text,
      dupeId: 'test-dupe-gmail',
      serviceType: 'gmail' as const,
      title: item.title
    }));
    const originalEmbeddings: EmbeddingPoint[] = await embeddingService.generateEmbeddings(contentToEmbed);
    console.log(`✅ Generated ${originalEmbeddings.length} embeddings.`);
    console.log(`   • Embedding dimension: ${originalEmbeddings[0]?.vector.length}`);

    // --- Step 2: Dimensionality Reduction with UMAP ---
    console.log('\n--- Step 2: Reducing Dimensionality with UMAP ---');
    const umapService = new UMAPService();
    const umapResult = await umapService.reduceForClustering(originalEmbeddings, 'emails');
    console.log(`✅ Reduced embeddings to ${umapResult.reducedDimensions} dimensions for clustering.`);

    // Re-combine UMAP results with original metadata for clustering
    const reducedEmbeddingsForClustering: EmbeddingPoint[] = originalEmbeddings.map((point, index) => ({
      ...point,
      vector: umapResult.reducedEmbeddings[index]
    }));

    // --- Step 3: Clustering with HDBSCAN ---
    console.log('\n--- Step 3: Clustering with HDBSCAN ---');
    
    // Check if the clustering service is available first
    const isHealthy = await hdbscanService.isServiceAvailable();
    if (!isHealthy) {
      console.error('❌ Clustering service is not available. Please ensure the Python service is running.');
      console.log('💡 Start it with: cd cluster-service && python run.py');
      return;
    }
    console.log('✅ Clustering service is healthy.');

    const hdbscanConfig = hdbscanService.getOptimalConfig('emails', reducedEmbeddingsForClustering.length);
    const clusteringResult = await hdbscanService.cluster(reducedEmbeddingsForClustering, hdbscanConfig);

    console.log('✅ Clustering complete!');
    console.log(`   • Total points: ${clusteringResult.totalPoints}`);
    console.log(`   • Clustered points: ${clusteringResult.clusteredPoints}`);
    console.log(`   • Noise points: ${clusteringResult.noisePoints}`);

    // --- Step 4: Display Results ---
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
        console.log(`\n🔇 Noise Points (${items.length} items)`);
      } else {
        console.log(`\n📧 Cluster ${clusterId} (${items.length} items)`);
      }
      items.slice(0, 3).forEach(item => {
        const preview = item.point.metadata.content.split('\n')[0].substring(0, 80);
        console.log(`   • [${item.point.id}] ${preview}...`);
      });
      if (items.length > 3) {
        console.log(`   ... and ${items.length - 3} more.`);
      }
    }

    // --- Step 5: Name and Summarize Clusters with AI ---
    console.log('\n\n--- Step 5: Name and Summarize Clusters with AI ---');
    const analysisService = new AnalysisService();
    const namedAndSummarizedClusters: NamedAndSummarizedCluster[] = [];
    const noisePoints: ClusteredPoint[] = clusters.get(-1) || [];

    for (const [clusterId, items] of sortedClusters) {
      if (clusterId === -1) continue;

      console.log(`\n🔍 Analyzing Gmail Cluster ${clusterId} (${items.length} items)...`);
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

    // --- Step 6: Re-evaluate Noise Points ---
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
            console.log(`  ⚪ Recommendation: Keep as noise.`);
            console.log(`  - Reason: ${result.reason}`);
          }
        } catch (error) {
          console.error(`  ❌ Failed to analyze noise point ${noisePoint.point.id}:`, error);
        }
      }
    } else {
      console.log("No noise points to re-evaluate or no clusters to move them to.");
    }

    // --- Step 7: Summary ---
    console.log('\n\n🎉 Gmail Auto-onboarding Pipeline Test Complete!');
    console.log(`📊 Summary:`);
    console.log(`   • Gmail Threads Processed: ${gmailData.length}`);
    console.log(`   • Clusters Found: ${namedAndSummarizedClusters.length}`);
    console.log(`   • Noise Points: ${noisePoints.length}`);
    console.log(`   • Clustering Accuracy: ${((clusteringResult.clusteredPoints / clusteringResult.totalPoints) * 100).toFixed(1)}%`);

    // Save results to file for further analysis
    const results = {
      totalThreads: gmailData.length,
      clusters: namedAndSummarizedClusters,
      noisePoints: noisePoints.length,
      clusteringAccuracy: (clusteringResult.clusteredPoints / clusteringResult.totalPoints) * 100
    };
    
    const resultsPath = path.join(__dirname, 'gmail-clustering-results.json');
    fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
    console.log(`💾 Results saved to: ${resultsPath}`);

  } catch (error) {
    console.error('\n❌ Gmail pipeline test failed:', error);
    if (error instanceof Error) {
      console.error('Error details:', error.message);
    }
    process.exit(1);
  }
}

// Check if this is being run directly
if (require.main === module) {
  runGmailTest();
} 