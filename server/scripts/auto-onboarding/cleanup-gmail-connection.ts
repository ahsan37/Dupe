/**
 * Cleanup existing Gmail connection
 * 
 * This script removes the existing Gmail connection and tokens
 * so you can re-authenticate with fresh credentials.
 */
import 'dotenv/config';
import { gmailService } from '../../lib/services/email/gmail-service';

const USER_ID = '90ddc40b-adbd-47ca-89f8-5e6e7e9dc6a5';

async function cleanupGmailConnection() {
  console.log('🧹 Cleaning up existing Gmail connection...');
  console.log(`👤 User ID: ${USER_ID}`);
  
  try {
    // Check if Gmail connection exists
    const hasConnection = await gmailService.hasGmailConnected(USER_ID);
    console.log(`📧 Gmail Connected: ${hasConnection}`);
    
    if (!hasConnection) {
      console.log('✅ No Gmail connection found - nothing to clean up');
      return;
    }
    
    // Delete the existing Gmail connection
    console.log('🗑️  Deleting existing Gmail connection...');
    const deleteResult = await gmailService.deleteGmailConnection(USER_ID);
    
    if (deleteResult.success) {
      console.log('✅ Gmail connection deleted successfully!');
      console.log('💡 You can now run the setup again with: npm run setup:gmail-auth');
    } else {
      console.log('❌ Failed to delete Gmail connection');
      console.log(`   • Error: ${deleteResult.error}`);
    }
    
    // Verify cleanup
    const hasConnectionAfter = await gmailService.hasGmailConnected(USER_ID);
    console.log(`📧 Gmail Connected After Cleanup: ${hasConnectionAfter}`);
    
  } catch (error) {
    console.error('❌ Error cleaning up Gmail connection:', error);
  }
}

cleanupGmailConnection(); 