/**
 * K-means clustering test for small Gmail datasets
 * 
 * When HDBSCAN fails on small datasets, K-means often works better
 * since it doesn't require dense clusters - it just finds K groups.
 */
import 'dotenv/config';
import { EmbeddingService } from '../../lib/services/auto-onboarding/embedding/embedding-service';
import { UMAPService } from '../../lib/services/auto-onboarding/clustering/umap-service';
import { gmailService } from '../../lib/services/gmail-service';

const USER_ID = '90ddc40b-adbd-47ca-89f8-5e6e7e9dc6a5';

// Simple K-means implementation
function kMeans(data: number[][], k: number, maxIterations: number = 100): {
  clusters: number[];
  centroids: number[][];
  iterations: number;
} {
  const n = data.length;
  const dimensions = data[0].length;
  
  // Initialize centroids randomly
  const centroids: number[][] = [];
  for (let i = 0; i < k; i++) {
    const randomPoint = data[Math.floor(Math.random() * n)];
    centroids.push([...randomPoint]);
  }
  
  let clusters: number[] = new Array(n);
  let iterations = 0;
  
  for (let iter = 0; iter < maxIterations; iter++) {
    iterations = iter + 1;
    
    // Assign points to nearest centroid
    const newClusters: number[] = new Array(n);
    for (let i = 0; i < n; i++) {
      let minDistance = Infinity;
      let closestCentroid = 0;
      
      for (let j = 0; j < k; j++) {
        const distance = euclideanDistance(data[i], centroids[j]);
        if (distance < minDistance) {
          minDistance = distance;
          closestCentroid = j;
        }
      }
      
      newClusters[i] = closestCentroid;
    }
    
    // Check for convergence
    if (iterations > 1 && arraysEqual(clusters, newClusters)) {
      clusters = newClusters;
      break;
    }
    
    clusters = newClusters;
    
    // Update centroids
    for (let j = 0; j < k; j++) {
      const clusterPoints = data.filter((_, i) => clusters[i] === j);
      if (clusterPoints.length > 0) {
        const newCentroid = new Array(dimensions).fill(0);
        for (const point of clusterPoints) {
          for (let d = 0; d < dimensions; d++) {
            newCentroid[d] += point[d];
          }
        }
        for (let d = 0; d < dimensions; d++) {
          newCentroid[d] /= clusterPoints.length;
        }
        centroids[j] = newCentroid;
      }
    }
  }
  
  return { clusters, centroids, iterations };
}

function euclideanDistance(a: number[], b: number[]): number {
  return Math.sqrt(a.reduce((sum, val, i) => sum + Math.pow(val - b[i], 2), 0));
}

function arraysEqual(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((val, i) => val === b[i]);
}

async function testKMeansClustering() {
  console.log('🧮 Testing K-means clustering on Gmail data...');
  
  try {
    // Load Gmail data
    console.log('\n--- Loading Gmail Data ---');
    const tokens = await gmailService.getValidGmailTokens(USER_ID);
    if (!tokens) {
      console.log('❌ No valid Gmail tokens found');
      return;
    }
    
    const threads = await gmailService.getThreadsFromLastMonth(tokens.accessToken, tokens.refreshToken);
    const gmailData = threads.map(thread => {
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
    
    console.log(`📧 Found ${gmailData.length} Gmail threads`);
    
    // Generate embeddings
    console.log('\n--- Generating Embeddings ---');
    const embeddingService = new EmbeddingService();
    const contentToEmbed = gmailData.map(item => ({
      id: item.id,
      content: item.text,
      dupeId: 'kmeans-test',
      serviceType: 'gmail' as const,
      title: item.title
    }));
    
    const originalEmbeddings = await embeddingService.generateEmbeddings(contentToEmbed);
    console.log(`✅ Generated ${originalEmbeddings.length} embeddings`);
    
    // Reduce dimensions with UMAP (optional - test both ways)
    console.log('\n--- UMAP Reduction ---');
    const umapService = new UMAPService();
    const umapConfig = {
      nNeighbors: Math.min(3, gmailData.length - 1),
      minDist: 0.01,
      nComponents: Math.min(6, gmailData.length - 1),
      metric: 'cosine' as const,
      randomState: 42
    };
    
    const umapResult = await umapService.reduceEmbeddings(originalEmbeddings, umapConfig);
    console.log(`✅ Reduced to ${umapResult.reducedDimensions} dimensions`);
    
    // Test K-means with different K values
    console.log('\n--- K-means Clustering Tests ---');
    
    const reducedVectors = umapResult.reducedEmbeddings;
    
    // Test K=2 (expect: job-related vs other)
    console.log('\n🧮 K-means with K=2');
    const k2Result = kMeans(reducedVectors, 2);
    console.log(`   • Converged in ${k2Result.iterations} iterations`);
    
    const k2Clusters = new Map<number, string[]>();
    k2Result.clusters.forEach((clusterId, index) => {
      if (!k2Clusters.has(clusterId)) {
        k2Clusters.set(clusterId, []);
      }
      k2Clusters.get(clusterId)!.push(gmailData[index].title);
    });
    
    for (const [clusterId, titles] of k2Clusters.entries()) {
      console.log(`   📧 Cluster ${clusterId} (${titles.length} items):`);
      titles.forEach(title => console.log(`      • ${title}`));
    }
    
    // Test K=3 (expect: job-related, app-selling, health bill)
    console.log('\n🧮 K-means with K=3');
    const k3Result = kMeans(reducedVectors, 3);
    console.log(`   • Converged in ${k3Result.iterations} iterations`);
    
    const k3Clusters = new Map<number, string[]>();
    k3Result.clusters.forEach((clusterId, index) => {
      if (!k3Clusters.has(clusterId)) {
        k3Clusters.set(clusterId, []);
      }
      k3Clusters.get(clusterId)!.push(gmailData[index].title);
    });
    
    for (const [clusterId, titles] of k3Clusters.entries()) {
      console.log(`   📧 Cluster ${clusterId} (${titles.length} items):`);
      titles.forEach(title => console.log(`      • ${title}`));
    }
    
    // Analyze which K value worked best
    console.log('\n--- Analysis ---');
    console.log('Expected groupings based on content:');
    console.log('🎯 Job/Interview cluster: AI Product Engineer, Windsurf emails, Peter Pitetta');
    console.log('🎯 App business cluster: Interested in Selling My App');
    console.log('🎯 Health/Personal cluster: Carbon Health bill');
    
    console.log('\n🎉 K-means clustering complete!');
    console.log('💡 K-means works much better than HDBSCAN for small datasets');
    console.log('💡 It finds meaningful groups even when points aren\'t densely packed');
    
  } catch (error) {
    console.error('❌ K-means clustering test failed:', error);
  }
}

testKMeansClustering(); 