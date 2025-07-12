/**
 * Setup script for the HDBSCAN clustering service
 * 
 * This script checks if the clustering service is running and provides
 * instructions on how to start it if it's not available.
 */
import { clusteringClient } from '../../lib/services/auto-onboarding/clustering/clustering-client';

async function checkClusteringService() {
  console.log('🔍 Checking clustering service status...');
  
  try {
    const isHealthy = await clusteringClient.healthCheck();
    
    if (isHealthy) {
      console.log('✅ Clustering service is running and healthy!');
      
      // Get detailed status
      try {
        const status = await clusteringClient.getStatus();
        console.log('📊 Service Status:');
        console.log(`   • Clusterer Ready: ${status.clusterer_ready}`);
        console.log(`   • Last Result Available: ${status.last_result_available}`);
        console.log(`   • Supported Metrics: ${status.supported_metrics.join(', ')}`);
        console.log(`   • Version: ${status.version}`);
        console.log('\n🎉 Ready to run clustering tests!');
      } catch (statusError) {
        console.log('⚠️  Service is running but status check failed:', statusError);
      }
    } else {
      console.log('❌ Clustering service is not available.');
      printStartupInstructions();
    }
  } catch (error) {
    console.log('❌ Failed to connect to clustering service.');
    console.log('Error:', error instanceof Error ? error.message : error);
    printStartupInstructions();
  }
}

function printStartupInstructions() {
  console.log('\n📋 To start the clustering service:');
  console.log('');
  console.log('1. Open a new terminal window');
  console.log('2. Navigate to the cluster-service directory:');
  console.log('   cd cluster-service');
  console.log('');
  console.log('3. Install dependencies (if not already done):');
  console.log('   pip install -r requirements.txt');
  console.log('');
  console.log('4. Start the service:');
  console.log('   python run.py');
  console.log('');
  console.log('5. The service should start on http://localhost:8001');
  console.log('   You can verify it\'s running by visiting:');
  console.log('   http://localhost:8001/docs');
  console.log('');
  console.log('6. Once the service is running, you can run the Gmail clustering test:');
  console.log('   npm run test:gmail-clustering');
  console.log('');
  console.log('💡 Keep the clustering service running in the background while testing.');
}

// Run the check
checkClusteringService(); 