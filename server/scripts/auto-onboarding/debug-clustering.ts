/**
 * Debug clustering issues
 * 
 * This script helps diagnose why clustering failed and tests different parameters
 */
import 'dotenv/config';
import { EmbeddingService } from '../../lib/services/auto-onboarding/embedding/embedding-service';
import { UMAPService } from '../../lib/services/auto-onboarding/clustering/umap-service';
import { hdbscanService } from '../../lib/services/auto-onboarding/clustering/hdbscan-service';
import { EmbeddingPoint, ClusteredPoint } from '../../lib/types/clustering';
import { gmailService } from '../../lib/services/gmail-service';

const USER_ID = '90ddc40b-adbd-47ca-89f8-5e6e7e9dc6a5';

async function debugClustering() {
  console.log('🔍 Debugging clustering issues...');
  
  try {
    // Load Gmail data
    console.log('\n--- Loading Gmail Data ---');
    const tokens = await gmailService.getValidGmailTokens(USER_ID);
    if (!tokens) {
      console.log('❌ No valid Gmail tokens found');
      return;
    }
    
    const threads = await gmailService.getThreadsFromLastMonth(tokens.accessToken, tokens.refreshToken);
    console.log(`📧 Found ${threads.length} Gmail threads`);
    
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
    
    // Show email content previews
    console.log('\n--- Email Content Previews ---');
    gmailData.forEach((email, index) => {
      console.log(`${index + 1}. ${email.title}`);
      console.log(`   Preview: ${email.text.substring(0, 200)}...`);
      console.log(`   Length: ${email.text.length} characters`);
    });
    
    // Generate embeddings
    console.log('\n--- Generating Embeddings ---');
    const embeddingService = new EmbeddingService();
    const contentToEmbed = gmailData.map(item => ({
      id: item.id,
      content: item.text,
      dupeId: 'debug-dupe-gmail',
      serviceType: 'gmail' as const,
      title: item.title
    }));
    
    const originalEmbeddings: EmbeddingPoint[] = await embeddingService.generateEmbeddings(contentToEmbed);
    console.log(`✅ Generated ${originalEmbeddings.length} embeddings`);
    
    // Calculate similarities between original embeddings
    console.log('\n--- Original Embedding Similarities ---');
    for (let i = 0; i < originalEmbeddings.length; i++) {
      for (let j = i + 1; j < originalEmbeddings.length; j++) {
        const similarity = cosineSimilarity(originalEmbeddings[i].vector, originalEmbeddings[j].vector);
        console.log(`${i+1} vs ${j+1}: ${similarity.toFixed(3)} (${gmailData[i].title} vs ${gmailData[j].title})`);
      }
    }
    
    // Test different UMAP configurations
    console.log('\n--- Testing UMAP Configurations ---');
    const umapService = new UMAPService();
    
    // Test 1: More aggressive UMAP (tighter clusters)
    console.log('\n🔬 Test 1: Aggressive UMAP (tighter clustering)');
    const aggressiveUmapConfig = {
      nNeighbors: Math.min(3, gmailData.length - 1),
      minDist: 0.01,  // Very tight
      nComponents: 6,  // Higher dimensions for small dataset
      metric: 'cosine' as const,
      randomState: 42
    };
    
    const aggressiveUmapResult = await umapService.reduceEmbeddings(originalEmbeddings, aggressiveUmapConfig);
    console.log(`   • Reduced to ${aggressiveUmapResult.reducedDimensions} dimensions`);
    
    // Test different HDBSCAN configurations on the aggressive UMAP
    const aggressiveReducedEmbeddings = originalEmbeddings.map((point, index) => ({
      ...point,
      vector: aggressiveUmapResult.reducedEmbeddings[index]
    }));
    
    // Test 2: Very permissive HDBSCAN
    console.log('\n🔬 Test 2: Very permissive HDBSCAN (minClusterSize=2)');
    const permissiveConfig = {
      minClusterSize: 2,
      minSamples: 1,
      clusterSelectionEpsilon: 0.0,
      metric: 'euclidean' as const,
      clusterSelectionMethod: 'eom' as const
    };
    
    const permissiveResult = await hdbscanService.cluster(aggressiveReducedEmbeddings, permissiveConfig);
    console.log(`   • Clusters: ${permissiveResult.totalPoints - permissiveResult.noisePoints}`);
    console.log(`   • Noise: ${permissiveResult.noisePoints}`);
    
    if (permissiveResult.totalPoints - permissiveResult.noisePoints > 0) {
      console.log('   ✅ Found clusters with permissive settings!');
    } else {
      console.log('   ❌ Still no clusters found');
    }
    
    // Test 3: Even more permissive
    console.log('\n🔬 Test 3: Ultra permissive HDBSCAN (minClusterSize=2, higher epsilon)');
    const ultraPermissiveConfig = {
      minClusterSize: 2,
      minSamples: 1,
      clusterSelectionEpsilon: 0.1,  // Allow less dense clusters
      metric: 'euclidean' as const,
      clusterSelectionMethod: 'eom' as const
    };
    
    const ultraPermissiveResult = await hdbscanService.cluster(aggressiveReducedEmbeddings, ultraPermissiveConfig);
    console.log(`   • Clusters: ${ultraPermissiveResult.totalPoints - ultraPermissiveResult.noisePoints}`);
    console.log(`   • Noise: ${ultraPermissiveResult.noisePoints}`);
    
    if (ultraPermissiveResult.totalPoints - ultraPermissiveResult.noisePoints > 0) {
      console.log('   ✅ Found clusters with ultra-permissive settings!');
      
      // Show cluster details
      const clusters = new Map<number, ClusteredPoint[]>();
      for (const point of ultraPermissiveResult.points) {
        if (!clusters.has(point.clusterId)) {
          clusters.set(point.clusterId, []);
        }
        clusters.get(point.clusterId)!.push(point);
      }
      
      for (const [clusterId, items] of clusters.entries()) {
        if (clusterId === -1) {
          console.log(`   🔇 Noise Points (${items.length} items)`);
        } else {
          console.log(`   📧 Cluster ${clusterId} (${items.length} items)`);
        }
        items.forEach(item => {
          const emailData = gmailData.find(e => e.id === item.point.id);
          console.log(`      • ${emailData?.title || item.point.id}`);
        });
      }
    } else {
      console.log('   ❌ Still no clusters found even with ultra-permissive settings');
    }
    
    // Test 4: Skip UMAP entirely for very small datasets
    console.log('\n🔬 Test 4: Skip UMAP reduction (cluster original embeddings)');
    const directClusteringResult = await hdbscanService.cluster(originalEmbeddings, permissiveConfig);
    console.log(`   • Clusters: ${directClusteringResult.totalPoints - directClusteringResult.noisePoints}`);
    console.log(`   • Noise: ${directClusteringResult.noisePoints}`);
    
    if (directClusteringResult.totalPoints - directClusteringResult.noisePoints > 0) {
      console.log('   ✅ Found clusters without UMAP reduction!');
    } else {
      console.log('   ❌ Still no clusters found even without UMAP');
    }
    
    // Summary and recommendations
    console.log('\n--- Recommendations ---');
    console.log('For very small datasets (< 10 points), consider:');
    console.log('1. 💡 Use minClusterSize=2 instead of 3');
    console.log('2. 💡 Increase clusterSelectionEpsilon to 0.1 or 0.2');
    console.log('3. 💡 Use more aggressive UMAP with higher dimensions');
    console.log('4. 💡 For datasets < 8 points, consider skipping UMAP entirely');
    console.log('5. 💡 Consider using a different clustering algorithm (e.g., K-means with K=2)');
    
  } catch (error) {
    console.error('❌ Debug clustering failed:', error);
  }
}

function cosineSimilarity(vecA: number[], vecB: number[]): number {
  const dotProduct = vecA.reduce((sum, a, i) => sum + a * vecB[i], 0);
  const magnitudeA = Math.sqrt(vecA.reduce((sum, a) => sum + a * a, 0));
  const magnitudeB = Math.sqrt(vecB.reduce((sum, b) => sum + b * b, 0));
  return dotProduct / (magnitudeA * magnitudeB);
}

debugClustering(); 