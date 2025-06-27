#!/usr/bin/env node

/**
 * Simple test script for Gmail API endpoints
 * 
 * This script tests the Gmail integration endpoints to verify they work
 * with Supabase authentication before building the full functionality.
 */

const BASE_URL = 'http://localhost:3000';

// You'll need to replace this with an actual Supabase auth token
// Get this from your app's localStorage or by logging in through your frontend
const AUTH_TOKEN = 'YOUR_SUPABASE_AUTH_TOKEN_HERE';

async function testGmailEndpoints() {
  console.log('🧪 Testing Gmail API Endpoints...\n');

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${AUTH_TOKEN}`
  };

  try {
    // Test 1: Check Gmail connection status
    console.log('1️⃣ Testing Gmail connection status...');
    const testResponse = await fetch(`${BASE_URL}/api/gmail/test`, {
      method: 'GET',
      headers
    });
    
    const testData = await testResponse.json();
    console.log('Status:', testResponse.status);
    console.log('Response:', JSON.stringify(testData, null, 2));
    console.log('');

    if (!testData.connected) {
      // Test 2: Get OAuth URL
      console.log('2️⃣ Getting Gmail OAuth URL...');
      const authResponse = await fetch(`${BASE_URL}/api/gmail/auth`, {
        method: 'POST',
        headers
      });
      
      const authData = await authResponse.json();
      console.log('Status:', authResponse.status);
      console.log('Response:', JSON.stringify(authData, null, 2));
      
      if (authData.success && authData.auth_url) {
        console.log('\n🔗 OAuth URL generated successfully!');
        console.log('Next step: Open this URL in browser to authorize Gmail:');
        console.log(authData.auth_url);
        console.log('\nAfter authorization, you\'ll get a code to test the callback endpoint.');
      }
    } else {
      console.log('✅ Gmail connection already exists and is working!');
      
      // Test 3: Get connection details
      console.log('\n3️⃣ Getting connection details...');
      const connectionResponse = await fetch(`${BASE_URL}/api/gmail/connection`, {
        method: 'GET',
        headers
      });
      
      const connectionData = await connectionResponse.json();
      console.log('Status:', connectionResponse.status);
      console.log('Response:', JSON.stringify(connectionData, null, 2));
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    if (error.message.includes('fetch')) {
      console.log('\n💡 Make sure the server is running: npm run dev');
    }
    
    if (AUTH_TOKEN === 'YOUR_SUPABASE_AUTH_TOKEN_HERE') {
      console.log('\n💡 You need to replace AUTH_TOKEN with a real Supabase auth token');
      console.log('   Get this from your app\'s localStorage after logging in');
    }
  }
}

// Instructions for getting auth token
console.log('📋 Instructions:');
console.log('1. Make sure your server is running: npm run dev');
console.log('2. Login to your app in the browser');
console.log('3. Open browser dev tools → Application → Local Storage');
console.log('4. Find the Supabase auth token and replace AUTH_TOKEN in this script');
console.log('5. Run: node test-gmail-api.js\n');

if (AUTH_TOKEN === 'YOUR_SUPABASE_AUTH_TOKEN_HERE') {
  console.log('⚠️  Please update AUTH_TOKEN before running tests');
} else {
  testGmailEndpoints();
} 