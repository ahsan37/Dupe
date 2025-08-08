/**
 * Backend-only Gmail OAuth setup script
 * 
 * This script handles the complete Gmail OAuth flow without needing a frontend:
 * 1. Generates OAuth URL
 * 2. Opens browser for user authorization
 * 3. Prompts for authorization code
 * 4. Exchanges code for tokens
 * 5. Saves connection to database
 */
import 'dotenv/config';
import * as readline from 'readline';
import open from 'open';
import { gmailService } from '../../lib/services/email/gmail-service';

// Your user ID - update this with your actual user ID
const USER_ID = '90ddc40b-adbd-47ca-89f8-5e6e7e9dc6a5';

async function setupGmailAuth() {
  console.log('🚀 Setting up Gmail authentication...');
  console.log(`👤 User ID: ${USER_ID}`);
  
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  try {
    // Step 1: Generate OAuth URL
    console.log('\n--- Step 1: Generate OAuth URL ---');
    const authUrl = gmailService.getOAuthUrl();
    console.log('✅ OAuth URL generated');
    
    // Step 2: Open browser
    console.log('\n--- Step 2: Open Authorization URL ---');
    console.log('📱 Opening browser for Gmail authorization...');
    console.log('🔗 URL:', authUrl);
    
    try {
      await open(authUrl);
      console.log('✅ Browser opened successfully');
    } catch {
      console.log('⚠️  Could not open browser automatically');
      console.log('💡 Please manually open the URL above in your browser');
    }
    
    console.log('\n📋 Follow these steps in your browser:');
    console.log('1. Sign in to your Google account');
    console.log('2. Grant permissions to your Dupe app');
    console.log('3. Copy the authorization code from the URL or callback page');
    
    // Step 3: Get authorization code from user
    console.log('\n--- Step 3: Get Authorization Code ---');
    const authCode = await new Promise<string>((resolve) => {
      rl.question('📝 Paste the authorization code here: ', (code) => {
        resolve(code.trim());
      });
    });
    
    if (!authCode) {
      console.log('❌ No authorization code provided');
      return;
    }
    
    console.log('✅ Authorization code received');
    
    // Step 4: Exchange code for tokens
    console.log('\n--- Step 4: Exchange Code for Tokens ---');
    console.log('🔄 Exchanging authorization code for tokens...');
    
    const tokens = await gmailService.getTokensFromCode(authCode);
    console.log('✅ Tokens received successfully');
    console.log(`   • Access Token: ${tokens.access_token.substring(0, 20)}...`);
    console.log(`   • Refresh Token: ${tokens.refresh_token.substring(0, 20)}...`);
    console.log(`   • Expires: ${new Date(tokens.expiry_date).toISOString()}`);
    
    // Step 5: Get user email
    console.log('\n--- Step 5: Get User Email ---');
    console.log('🔄 Fetching user email from Google...');
    
    const userEmail = await gmailService.getUserEmail(tokens.access_token);
    console.log(`✅ User email: ${userEmail}`);
    
    // Step 6: Save connection to database
    console.log('\n--- Step 6: Save Connection ---');
    console.log('💾 Saving Gmail connection to database...');
    
    const saveResult = await gmailService.saveGmailConnection(USER_ID, userEmail, tokens);
    
    if (saveResult.success) {
      console.log('✅ Gmail connection saved successfully!');
      console.log(`   • Connection ID: ${saveResult.connectionId}`);
      console.log(`   • User Email: ${userEmail}`);
      console.log(`   • User ID: ${USER_ID}`);
    } else {
      console.log('❌ Failed to save Gmail connection');
      console.log(`   • Error: ${saveResult.error}`);
      return;
    }
    
    // Step 7: Verify connection
    console.log('\n--- Step 7: Verify Connection ---');
    console.log('🔍 Testing Gmail connection...');
    
    const hasConnection = await gmailService.hasGmailConnected(USER_ID);
    console.log(`   • Has Connection: ${hasConnection}`);
    
    if (hasConnection) {
      const validTokens = await gmailService.getValidGmailTokens(USER_ID);
      if (validTokens) {
        console.log('✅ Connection verified - tokens are valid');
        
        // Quick test - fetch a few threads
        try {
          const threads = await gmailService.getThreadsFromLastMonth(validTokens.accessToken, validTokens.refreshToken);
          console.log(`✅ Successfully fetched ${threads.length} Gmail threads`);
          
          if (threads.length > 0) {
            console.log('📊 Sample threads:');
            threads.slice(0, 3).forEach(thread => {
              console.log(`   • ${thread.subject} (${thread.emails.length} emails)`);
            });
          }
        } catch (testError) {
          console.log('⚠️  Thread fetching test failed:', testError);
        }
      } else {
        console.log('❌ Connection verification failed - tokens are invalid');
      }
    } else {
      console.log('❌ Connection verification failed - no connection found');
    }
    
    console.log('\n🎉 Gmail authentication setup complete!');
    console.log('💡 You can now run the clustering test with: npm run test:gmail-clustering');
    
  } catch (error) {
    console.error('\n❌ Gmail authentication setup failed:', error);
    if (error instanceof Error) {
      console.error('Error details:', error.message);
    }
  } finally {
    rl.close();
  }
}

// Add help text
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`
Gmail Authentication Setup Script

This script will help you authenticate with Gmail directly from the backend:

Usage:
  npm run setup:gmail-auth

What this script does:
1. Generates a Google OAuth URL
2. Opens your browser for authorization
3. Prompts you to paste the authorization code
4. Exchanges the code for access/refresh tokens
5. Saves the connection to your database
6. Verifies the connection works

Prerequisites:
- Make sure your Google OAuth credentials are set in .env.local
- Ensure your redirect URI is configured in Google Cloud Console

Environment variables needed:
- GOOGLE_CLIENT_ID
- GOOGLE_CLIENT_SECRET
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
`);
  process.exit(0);
}

setupGmailAuth(); 