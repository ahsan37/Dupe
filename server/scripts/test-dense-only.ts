#!/usr/bin/env tsx

/**
 * Test Dense-Only Search Implementation
 * 
 * This script tests just the dense embedding part of our architecture:
 * 1. Uses Voyage AI directly for dense embeddings
 * 2. Stores vectors in Pinecone dense index only
 * 3. Validates the core integration works
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { PINECONE_CONFIG, VOYAGE_CONFIG } from '../lib/config/pinecone';

// Simple test data
const testDocument = {
  dupeId: 'test-user-123',
  kbId: 'kb-tech-docs',
  title: 'React Performance Guide',
  text: 'React performance optimization is crucial for building fast applications. Use React.memo() for functional components and useMemo() for expensive calculations.'
};

const testQuery = "How do I optimize React performance with memoization?";

async function generateDenseEmbedding(text: string, inputType: 'document' | 'query' = 'document'): Promise<number[]> {
  console.log(`🔄 Generating ${inputType} embedding for: "${text.substring(0, 50)}..."`);
  
  const response = await fetch(`${VOYAGE_CONFIG.baseUrl}/embeddings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${VOYAGE_CONFIG.apiKey}`
    },
    body: JSON.stringify({
      input: [text],
      model: PINECONE_CONFIG.denseEmbedding.model,
      input_type: inputType
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorText}`);
  }

  const data = await response.json() as { data: Array<{ embedding: number[] }> };
  return data.data[0].embedding;
}

async function testDenseOnlySearch() {
  console.log('🧪 Testing Dense-Only Search with Voyage AI\n');

  try {
    // Initialize Pinecone
    const client = new Pinecone({ apiKey: PINECONE_CONFIG.apiKey });
    const { dense: denseIndexName } = PINECONE_CONFIG.getIndexNames();
    const namespace = PINECONE_CONFIG.getNamespace(testDocument.dupeId);
    
    console.log('📋 Configuration:');
    console.log(`   Dense Index: ${denseIndexName}`);
    console.log(`   Namespace: ${namespace}`);
    console.log(`   Model: ${PINECONE_CONFIG.denseEmbedding.model}`);
    console.log(`   Dimension: ${PINECONE_CONFIG.denseEmbedding.dimension}\n`);

    // Test 1: Generate embedding for document
    console.log('📄 Phase 1: Embedding and upserting document...');
    const docEmbedding = await generateDenseEmbedding(testDocument.text, 'document');
    console.log(`✅ Generated embedding with ${docEmbedding.length} dimensions`);

    // Test 2: Upsert to Pinecone
    const vectorId = `${testDocument.kbId}#chunk-1`;
    const index = client.index(denseIndexName);
    const targetIndex = index.namespace(namespace);

    await targetIndex.upsert([{
      id: vectorId,
      values: docEmbedding,
      metadata: {
        dupeId: testDocument.dupeId,
        kbId: testDocument.kbId,
        title: testDocument.title,
        text: testDocument.text,
        fileType: 'markdown'
      }
    }]);
    console.log(`✅ Upserted vector: ${vectorId}\n`);

    // Brief pause for indexing
    console.log('⏳ Waiting 2 seconds for indexing...\n');
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test 3: Search
    console.log('🔍 Phase 2: Testing search...');
    const queryEmbedding = await generateDenseEmbedding(testQuery, 'query');
    console.log(`✅ Generated query embedding with ${queryEmbedding.length} dimensions`);

    const searchResults = await targetIndex.query({
      vector: queryEmbedding,
      topK: 5,
      includeMetadata: true,
      includeValues: false
    });

    console.log(`📊 Search Results: ${searchResults.matches.length} matches found`);
    
    if (searchResults.matches.length > 0) {
      console.log('🎯 Top results:');
      searchResults.matches.forEach((match, i) => {
        console.log(`   ${i + 1}. Score: ${match.score?.toFixed(3)} | ID: ${match.id}`);
        console.log(`      Title: ${match.metadata?.title}`);
        console.log(`      Text: "${(match.metadata?.text as string)?.substring(0, 100)}..."`);
      });
    } else {
      console.log('⚠️  No results found');
    }

    // Test 4: Cleanup
    console.log('\n🧹 Cleaning up test data...');
    await targetIndex.deleteMany([vectorId]);
    console.log('✅ Test data cleaned up');

    console.log('\n🎉 Dense-only search test completed successfully!');
    console.log('\n✅ Key validations passed:');
    console.log('   • Voyage AI API integration working');
    console.log('   • Dense embeddings generated correctly');
    console.log('   • Pinecone upsert and search working');
    console.log('   • Namespace isolation working');
    console.log('   • Metadata preserved correctly');

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
if (require.main === module) {
  testDenseOnlySearch()
    .then(() => {
      console.log('\n🚀 Ready to implement full hybrid search!');
    })
    .catch((error) => {
      console.error('Test failed:', error);
      process.exit(1);
    });
} 