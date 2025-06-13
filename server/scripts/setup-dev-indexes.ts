#!/usr/bin/env tsx

/**
 * Setup Development Indexes
 * 
 * This script creates the dense and sparse indexes needed for hybrid search in development.
 * Run with: npx tsx scripts/setup-dev-indexes.ts
 */

import { ensureDevelopmentIndexes, indexManager } from '../lib/utils/index-management';
import { PINECONE_CONFIG } from '../lib/config/pinecone';

async function main() {
  console.log('🚀 Setting up development indexes for hybrid search...\n');
  
  // Show current configuration
  console.log('📋 Configuration:');
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Dense Model: ${PINECONE_CONFIG.denseEmbedding.model} (${PINECONE_CONFIG.denseEmbedding.dimension}d)`);
  console.log(`Sparse Model: ${PINECONE_CONFIG.sparseEmbedding.model}`);
  
  const { dense: denseIndexName, sparse: sparseIndexName } = PINECONE_CONFIG.getIndexNames();
  console.log(`Dense Index: ${denseIndexName}`);
  console.log(`Sparse Index: ${sparseIndexName}\n`);

  // Check current status
  console.log('🔍 Checking current index status...');
  const status = await indexManager.validateEnvironmentSetup();
  
  console.log(`Dense Index Status: ${status.dense.exists ? (status.dense.ready ? '✅ Ready' : '⏳ Not Ready') : '❌ Missing'}`);
  console.log(`Sparse Index Status: ${status.sparse.exists ? (status.sparse.ready ? '✅ Ready' : '⏳ Not Ready') : '❌ Missing'}\n`);

  // Create indexes if needed
  if (!status.dense.exists || !status.sparse.exists) {
    try {
      const result = await ensureDevelopmentIndexes();
      
      console.log('\n🎉 Index creation completed!');
      console.log(`Dense Index: ${result.dense.success ? '✅ Success' : `❌ Failed - ${result.dense.error}`}`);
      console.log(`Sparse Index: ${result.sparse.success ? '✅ Success' : `❌ Failed - ${result.sparse.error}`}`);
      
    } catch (error) {
      console.error('\n❌ Failed to create indexes:', error);
      process.exit(1);
    }
  } else {
    console.log('✅ All indexes already exist and are ready!');
  }

  // Final validation
  console.log('\n🔍 Final validation...');
  const finalStatus = await indexManager.validateEnvironmentSetup();
  
  if (finalStatus.dense.ready && finalStatus.sparse.ready) {
    console.log('🎉 Development environment is ready for hybrid search!');
    console.log('\nNext steps:');
    console.log('1. Set VOYAGE_API_KEY in your environment variables');
    console.log('2. Set HYBRID_SEARCH_ENABLED=true to enable hybrid search');
    console.log('3. Set NEW_NAMESPACE_STRUCTURE=true to use the new namespace structure');
  } else {
    console.log('❌ Some indexes are not ready. Please check the logs above.');
    process.exit(1);
  }
}

// Handle script execution
if (require.main === module) {
  main().catch((error) => {
    console.error('Script failed:', error);
    process.exit(1);
  });
} 