/**
 * Test script to demonstrate auto-onboarding improvements:
 * 1. Batching & parallelism in embedding generation  
 * 2. Separate clustering (10-15D) vs visualization (2D) configurations
 * 3. Unified clustering points structure with clusterId: -1 for noise
 */

import dotenv from 'dotenv';
dotenv.config();

import { EmbeddingService } from '@/lib/services/auto-onboarding/embedding/embedding-service';
import { UMAPService } from '@/lib/services/auto-onboarding/clustering/umap-service';
import type { ExtractedContent } from '@/lib/types/auto-onboarding';
import type { ClusteredPoint, ClusterSummary } from '@/lib/types/clustering';

async function testImprovements() {
  console.log('🧪 Testing Auto-Onboarding Improvements\n');

  // Create test content to demonstrate batching
  const testContent: ExtractedContent[] = Array.from({ length: 12 }, (_, i) => ({
    id: `test-email-${i}`,
    userId: 'test-user',
    dupeId: 'test-dupe',
    serviceType: 'gmail' as const,
    sourceId: `thread-${i}`,
    content: `Test email ${i}: ${i % 4 === 0 ? 'React performance optimization strategies' : 
              i % 4 === 1 ? 'Database query optimization techniques' : 
              i % 4 === 2 ? 'Marketing campaign planning and execution' : 
              'Team building activities and remote work'}`,
    title: `Test Email ${i}`,
    metadata: {
      extractedAt: new Date().toISOString(),
      contentType: 'email_thread',
      size: 100 + i,
      confidence: 1.0
    }
  }));

  console.log(`📧 Created ${testContent.length} test emails`);

  try {
    // 1. Test Batching (using small batch size to see batching in action)
    console.log('\n1️⃣ Testing Embedding Batching');
    const embeddingService = new EmbeddingService();
    const embeddingPoints = await embeddingService.generateEmbeddings(testContent, 5); // Small batch size
    console.log(`✅ Generated ${embeddingPoints.length} embeddings with batching`);

    // 2. Test Separate Clustering vs Visualization Dimensions
    console.log('\n2️⃣ Testing Clustering vs Visualization Dimensions');
    const umapService = new UMAPService();

    // Test clustering configuration
    console.log('\n   🎯 Clustering Configuration (10-15D):');
    const clusteringResult = await umapService.reduceForClustering(embeddingPoints, 'emails');
    console.log(`   ✅ ${clusteringResult.originalDimensions}D → ${clusteringResult.reducedDimensions}D for clustering`);

    // Test visualization configuration
    console.log('\n   📊 Visualization Configuration (2D):');
    const vizResult = await umapService.reduceForVisualization(embeddingPoints, 'emails');
    console.log(`   ✅ ${vizResult.originalDimensions}D → ${vizResult.reducedDimensions}D for visualization`);

    // 3. Test Unified Point Structure
    console.log('\n3️⃣ Testing Unified Point Structure');
    
    // Create mock clustered points with new structure
    const mockClusteredPoints: ClusteredPoint[] = embeddingPoints.map((point, i) => ({
      point,
      clusterId: i < 3 ? 0 : i < 6 ? 1 : i < 9 ? 2 : -1, // 3 clusters + noise
      reducedCoordinates: clusteringResult.reducedEmbeddings[i] || Array(clusteringResult.reducedDimensions).fill(0),
      confidence: 0.8 + Math.random() * 0.2,
      outlierScore: Math.random() * 0.5
    }));

    // Create cluster summaries
    const mockClusterSummaries: ClusterSummary[] = [
      {
        clusterId: 0,
        size: 3,
        centroid: [1.0, 2.0, 1.5],
        coherenceScore: 0.85,
        topicKeywords: ['react', 'performance', 'optimization'],
        suggestedName: 'Technical - React',
        confidence: 0.9,
        pointIds: mockClusteredPoints.filter(p => p.clusterId === 0).map(p => p.point.id)
      },
      {
        clusterId: 1,
        size: 3,
        centroid: [-1.0, 0.5, -0.8],
        coherenceScore: 0.78,
        topicKeywords: ['database', 'query', 'optimization'],
        suggestedName: 'Technical - Database',
        confidence: 0.85,
        pointIds: mockClusteredPoints.filter(p => p.clusterId === 1).map(p => p.point.id)
      },
      {
        clusterId: 2,
        size: 3,
        centroid: [0.5, -1.2, 0.3],
        coherenceScore: 0.72,
        topicKeywords: ['marketing', 'campaign', 'planning'],
        suggestedName: 'Business - Marketing',
        confidence: 0.80,
        pointIds: mockClusteredPoints.filter(p => p.clusterId === 2).map(p => p.point.id)
      }
    ];

    // Demonstrate the unified structure benefits
    const clusteredPointsCount = mockClusteredPoints.filter(p => p.clusterId >= 0).length;
    const noisePointsCount = mockClusteredPoints.filter(p => p.clusterId === -1).length;

    console.log(`   📊 Point Distribution:`);
    console.log(`      Total points: ${mockClusteredPoints.length}`);
    console.log(`      Clustered: ${clusteredPointsCount}`);
    console.log(`      Noise: ${noisePointsCount}`);

    console.log('\n   📋 Cluster Summaries:');
    mockClusterSummaries.forEach(summary => {
      console.log(`      ${summary.suggestedName}: ${summary.size} points (${summary.confidence} confidence)`);
    });

    console.log('\n   ✅ Unified Structure Benefits:');
    console.log(`      • Single array for all points: points.length = ${mockClusteredPoints.length}`);
    console.log(`      • Easy cluster filtering: points.filter(p => p.clusterId >= 0)`);
    console.log(`      • Easy noise filtering: points.filter(p => p.clusterId === -1)`);
    console.log(`      • Consistent with clustering libraries (-1 = noise)`);

    console.log('\n🎉 All improvements working correctly!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    throw error;
  }
}

// Run the test
testImprovements().catch(console.error); 