#!/usr/bin/env tsx

/**
 * RRF Threshold Analysis
 * 
 * This script analyzes RRF score distributions across different queries
 * to recommend optimal threshold values for production use.
 */

import { pineconeService } from '../lib/services/pinecone-service';

// Test queries with different characteristics
const testQueries = [
  "PyTorch TensorFlow frameworks",      // High relevance expected
  "BLEU score translation metrics",     // Medium relevance  
  "machine learning evaluation",        // Broad relevance
  "NVIDIA GPU specifications",          // Specific technical
  "artificial intelligence development", // Very broad
];

interface ScoreAnalysis {
  query: string;
  totalResults: number;
  scoreRange: { min: number; max: number };
  scoreDistribution: { threshold: number; count: number; percentage: number }[];
  recommendations: string[];
}

async function analyzeRRFThresholds() {
  console.log('📊 RRF THRESHOLD ANALYSIS');
  console.log('=========================\n');
  
  const analyses: ScoreAnalysis[] = [];
  
  for (const query of testQueries) {
    console.log(`🔍 Analyzing: "${query}"`);
    
    try {
      // Get all results with very low threshold
      const result = await pineconeService.queryKnowledgeBases(
        'test-rrf-user',
        [],
        query,
        {
          topK: 10,
          minScore: 0.001 // Very low to get all results
        }
      );
      
      if (result.citations.length === 0) {
        console.log(`   ⚠️  No results found\n`);
        continue;
      }
      
      const scores = result.citations.map(c => c.score);
      const scoreRange = {
        min: Math.min(...scores),
        max: Math.max(...scores)
      };
      
      // Test different thresholds
      const thresholds = [0.020, 0.015, 0.012, 0.010, 0.008, 0.005, 0.003, 0.002];
      const scoreDistribution = thresholds.map(threshold => ({
        threshold,
        count: scores.filter(s => s >= threshold).length,
        percentage: Math.round((scores.filter(s => s >= threshold).length / scores.length) * 100)
      }));
      
      // Generate recommendations
      const recommendations = [];
      const highQualityCount = scores.filter(s => s >= 0.012).length;
      const balancedCount = scores.filter(s => s >= 0.008).length;
      
      if (highQualityCount > 0) {
        recommendations.push(`Use 0.012 for high-quality results (${highQualityCount} results)`);
      }
      if (balancedCount > 2) {
        recommendations.push(`Use 0.008 for balanced results (${balancedCount} results)`);
      }
      recommendations.push(`Use 0.005 for comprehensive results (${scores.filter(s => s >= 0.005).length} results)`);
      
      const analysis: ScoreAnalysis = {
        query,
        totalResults: result.citations.length,
        scoreRange,
        scoreDistribution,
        recommendations
      };
      
      analyses.push(analysis);
      
      console.log(`   📊 Results: ${result.citations.length}`);
      console.log(`   📈 Score range: ${scoreRange.min.toFixed(6)} - ${scoreRange.max.toFixed(6)}`);
      console.log(`   🎯 Top recommendations: ${recommendations.slice(0, 2).join(', ')}`);
      console.log('');
      
    } catch (error) {
      console.log(`   ❌ Error: ${error}\n`);
    }
  }
  
  // Overall analysis
  console.log('\n📈 OVERALL THRESHOLD RECOMMENDATIONS');
  console.log('====================================');
  
  if (analyses.length > 0) {
    const allScores = analyses.flatMap(a => 
      Array.from({ length: a.totalResults }, (_, i) => 
        a.scoreRange.max - (i * (a.scoreRange.max - a.scoreRange.min) / a.totalResults)
      )
    );
    
    console.log('\n🎯 PRODUCTION THRESHOLD GUIDE:');
    console.log('------------------------------');
    
    const thresholdGuide = [
      { name: 'Strict Quality', threshold: 0.012, description: 'Only high-confidence results' },
      { name: 'Balanced', threshold: 0.008, description: 'Good balance of quality and quantity' },
      { name: 'Comprehensive', threshold: 0.005, description: 'Include more potentially relevant results' },
      { name: 'Exploratory', threshold: 0.003, description: 'Research and discovery mode' },
      { name: 'Debug/Testing', threshold: 0.001, description: 'See all fusion results' }
    ];
    
    thresholdGuide.forEach(guide => {
      const percentile = Math.round((allScores.filter(s => s >= guide.threshold).length / allScores.length) * 100);
      console.log(`🔹 ${guide.name.padEnd(15)} | ${guide.threshold.toFixed(3)} | ${guide.description}`);
      console.log(`   Expected: ~${100 - percentile}% of results filtered out`);
    });
    
    console.log('\n💡 CONTEXT-SPECIFIC RECOMMENDATIONS:');
    console.log('------------------------------------');
    console.log('📝 **Chat/QA Applications**: Use 0.008-0.012');
    console.log('   • Users expect relevant, high-quality answers');
    console.log('   • Better to have fewer good results than many poor ones');
    console.log('');
    console.log('🔍 **Search Applications**: Use 0.005-0.008');
    console.log('   • Users can evaluate results themselves');
    console.log('   • More results = more discovery opportunities');
    console.log('');
    console.log('🧪 **Research/Analysis**: Use 0.003-0.005');
    console.log('   • Comprehensive coverage is important');
    console.log('   • Domain experts can filter manually');
    console.log('');
    console.log('🔧 **Development/Debug**: Use 0.001');
    console.log('   • See all fusion behavior');
    console.log('   • Understand RRF algorithm performance');
    
    console.log('\n⚙️  DYNAMIC THRESHOLD STRATEGY:');
    console.log('------------------------------');
    console.log('```typescript');
    console.log('function getOptimalThreshold(query: string, userContext: string): number {');
    console.log('  // Adjust based on query characteristics');
    console.log('  if (query.length < 10) return 0.005;  // Short queries need lower threshold');
    console.log('  if (query.includes("?")) return 0.008; // Questions need quality results');
    console.log('  if (userContext === "research") return 0.003;');
    console.log('  return 0.008; // Default balanced threshold');
    console.log('}');
    console.log('```');
    
    console.log('\n📊 QUALITY INDICATORS:');
    console.log('----------------------');
    console.log('✅ **Good RRF Performance Signs**:');
    console.log('   • Score range: 0.005 - 0.020');
    console.log('   • Clear score separation between relevant/irrelevant');
    console.log('   • Higher scores for documents found in both dense+sparse');
    console.log('');
    console.log('⚠️  **Potential Issues**:');
    console.log('   • All scores below 0.003: May need more content or different queries');
    console.log('   • All scores above 0.018: May indicate overfitting to small dataset');
    console.log('   • No score variation: Check if RRF fusion is working correctly');
    
  } else {
    console.log('❌ No analyses completed - check data and connections');
  }
  
  console.log('\n✅ THRESHOLD ANALYSIS COMPLETE!');
}

analyzeRRFThresholds(); 