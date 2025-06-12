#!/usr/bin/env tsx

/**
 * Debug Sparse Embedding Format
 * 
 * This script will call Pinecone's sparse embedding API and log the exact response
 * to understand the correct format and fix our parsing logic.
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { PINECONE_CONFIG } from '../lib/config/pinecone';

async function debugSparseEmbeddings() {
  console.log('🔍 Debugging Pinecone Sparse Embedding API Response\n');

  try {
    const client = new Pinecone({ apiKey: PINECONE_CONFIG.apiKey });
    
    const testTexts = [
      "React performance optimization with memoization",
      "Apple is a popular fruit"
    ];

    console.log('📤 Making request to Pinecone inference API...');
    console.log(`Model: ${PINECONE_CONFIG.sparseEmbedding.model}`);
    console.log(`Texts: ${JSON.stringify(testTexts, null, 2)}\n`);

    const response = await client.inference.embed(
      PINECONE_CONFIG.sparseEmbedding.model,
      testTexts,
      { 
        inputType: 'passage',
        truncate: 'END' 
      }
    );

    console.log('📥 Full API Response:');
    console.log(JSON.stringify(response, null, 2));
    console.log('\n📊 Response analysis:');
    console.log(`- Response type: ${typeof response}`);
    console.log(`- Has data property: ${!!response.data}`);
    console.log(`- Data array length: ${response.data?.length}`);
    
    if (response.data && response.data.length > 0) {
      const firstEmbedding = response.data[0];
      console.log('\n🔬 First embedding analysis:');
      console.log(`- Embedding type: ${typeof firstEmbedding}`);
      console.log(`- Properties: ${Object.keys(firstEmbedding)}`);
      console.log(`- Has 'values': ${'values' in firstEmbedding}`);
      console.log(`- Has 'indices': ${'indices' in firstEmbedding}`);
      
      if ('values' in firstEmbedding) {
        console.log(`- Values type: ${typeof firstEmbedding.values}`);
        console.log(`- Values length: ${Array.isArray(firstEmbedding.values) ? firstEmbedding.values.length : 'not array'}`);
        console.log(`- Sample values: ${JSON.stringify(Array.isArray(firstEmbedding.values) ? firstEmbedding.values.slice(0, 5) : firstEmbedding.values)}`);
      }
      
      if ('indices' in firstEmbedding) {
        console.log(`- Indices type: ${typeof firstEmbedding.indices}`);
        console.log(`- Indices length: ${Array.isArray(firstEmbedding.indices) ? firstEmbedding.indices.length : 'not array'}`);
        console.log(`- Sample indices: ${JSON.stringify(Array.isArray(firstEmbedding.indices) ? firstEmbedding.indices.slice(0, 5) : firstEmbedding.indices)}`);
      }
      
      console.log('\n📝 Full first embedding:');
      console.log(JSON.stringify(firstEmbedding, null, 2));
    }

  } catch (error) {
    console.error('❌ API call failed:', error);
    
    if (error instanceof Error) {
      console.error('\n🔍 Error details:');
      console.error(`- Message: ${error.message}`);
      console.error(`- Name: ${error.name}`);
      if ('cause' in error) {
        console.error(`- Cause: ${error.cause}`);
      }
    }
  }
}

// Run the debug
if (require.main === module) {
  debugSparseEmbeddings()
    .then(() => {
      console.log('\n✅ Debug completed');
    })
    .catch((error) => {
      console.error('Debug failed:', error);
      process.exit(1);
    });
} 