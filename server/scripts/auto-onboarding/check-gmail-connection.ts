/**
 * Simple script to check Gmail connection status
 * Run this before running the clustering test to verify your Gmail connection is working
 */
import 'dotenv/config';
import { gmailService } from '../../lib/services/email/gmail-service';

async function checkGmailConnection() {
  console.log('🔍 Checking Gmail connection...');
  
  const userId = '90ddc40b-adbd-47ca-89f8-5e6e7e9dc6a5';
  
  try {
    // Check if Gmail is connected
    const hasConnection = await gmailService.hasGmailConnected(userId);
    console.log(`📧 Gmail Connected: ${hasConnection}`);
    
    if (!hasConnection) {
      console.log('❌ No Gmail connection found.');
      console.log('💡 Please connect Gmail through the Dupe app first.');
      return;
    }
    
    // Check if tokens are valid
    const tokens = await gmailService.getValidGmailTokens(userId);
    
    if (!tokens) {
      console.log('❌ Gmail tokens are invalid or expired.');
      console.log('💡 Please reconnect Gmail through the Dupe app.');
      return;
    }
    
    console.log('✅ Gmail tokens are valid!');
    
    // Try to fetch a small amount of data
    console.log('🔄 Testing Gmail API access...');
    
    try {
      const threads = await gmailService.getThreadsFromLastMonth(tokens.accessToken, tokens.refreshToken);
      console.log(`✅ Successfully fetched ${threads.length} Gmail threads`);
      console.log('🎉 Gmail connection is working perfectly!');
      
      if (threads.length === 0) {
        console.log('⚠️  No email threads found in the last 60 days.');
        console.log('💡 Make sure you have email conversations (not just single emails).');
      } else {
        console.log('📊 Sample threads:');
        threads.slice(0, 3).forEach(thread => {
          console.log(`   • ${thread.subject} (${thread.emails.length} emails)`);
        });
      }
      
    } catch (apiError) {
      console.log('❌ Gmail API test failed:', apiError instanceof Error ? apiError.message : apiError);
      console.log('💡 Please reconnect Gmail through the Dupe app.');
    }
    
  } catch (error) {
    console.error('❌ Error checking Gmail connection:', error);
  }
}

checkGmailConnection(); 