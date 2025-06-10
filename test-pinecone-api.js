#!/usr/bin/env node

// Test script for the new Pinecone API endpoints
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const BASE_URL = 'http://localhost:3000';
const AUTH_TOKEN = 'your-auth-token-here'; // Replace with your actual token

// Test data
const TEST_KB_ID = 'test-kb-pinecone-001';
const TEST_TEXT = `
Artificial Intelligence (AI) is revolutionizing how we interact with technology.
Machine Learning is a subset of AI that enables computers to learn from data without explicit programming.
Deep Learning uses neural networks with multiple layers to understand complex patterns in data.
Natural Language Processing (NLP) allows computers to understand and generate human language.
Computer Vision enables machines to interpret and understand visual information.
Reinforcement Learning is a type of machine learning where agents learn through interaction with their environment.
`;

async function apiCall(endpoint, method = 'GET', data = null) {
    const url = `${BASE_URL}${endpoint}`;
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${AUTH_TOKEN}`
        }
    };
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    console.log(`\n🚀 ${method} ${endpoint}`);
    if (data) {
        console.log('📤 Request:', JSON.stringify(data, null, 2));
    }
    
    try {
        const response = await fetch(url, options);
        let result;
        
        try {
            result = await response.json();
        } catch (e) {
            result = await response.text();
        }
        
        console.log(`📊 Status: ${response.status}`);
        console.log('📥 Response:', typeof result === 'string' ? result : JSON.stringify(result, null, 2));
        
        return { response, result, success: response.ok };
    } catch (error) {
        console.error('❌ Request failed:', error.message);
        return { error, success: false };
    }
}

async function testPineconeIngestion() {
    console.log('\n=== 🔧 Testing Pinecone Text Ingestion ===');
    return await apiCall('/api/pinecone/ingest-text', 'POST', {
        text: TEST_TEXT,
        kb_ids: [TEST_KB_ID],
        title: 'AI Fundamentals Test Document'
    });
}

async function testPineconeQuery() {
    console.log('\n=== 🔍 Testing Pinecone Query ===');
    return await apiCall('/api/pinecone/query', 'POST', {
        kb_ids: [TEST_KB_ID],
        question: 'What is machine learning and how does it relate to artificial intelligence?',
        options: {
            top_k: 3,
            min_score: 0.6
        }
    });
}

async function testOptionsRequests() {
    console.log('\n=== ⚙️  Testing OPTIONS Requests ===');
    
    const endpoints = [
        '/api/pinecone/ingest-text',
        '/api/pinecone/query'
    ];
    
    for (const endpoint of endpoints) {
        await apiCall(endpoint, 'OPTIONS');
    }
}

async function runPineconeTests() {
    console.log('🧪 Starting Pinecone API Tests');
    console.log(`🎯 Target: ${BASE_URL}`);
    console.log(`🔑 Auth Token: ${AUTH_TOKEN.substring(0, 20)}...`);
    
    if (AUTH_TOKEN === 'your-auth-token-here') {
        console.log('\n⚠️  WARNING: Please update AUTH_TOKEN in this script');
        console.log('🔍 Get your auth token from browser dev tools or Supabase auth');
        return;
    }
    
    // Test sequence
    await testOptionsRequests();
    
    const ingestionResult = await testPineconeIngestion();
    if (ingestionResult.success) {
        console.log('✅ Ingestion successful, waiting 3 seconds for indexing...');
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        await testPineconeQuery();
    } else {
        console.log('❌ Ingestion failed, skipping query test');
    }
    
    console.log('\n✅ Pinecone API test sequence completed!');
    printCurlCommands();
}

function printCurlCommands() {
    console.log('\n📋 Manual Curl Commands for Pinecone APIs:');
    console.log(`
# 1. Ingest Text to Pinecone
curl -X POST "${BASE_URL}/api/pinecone/ingest-text" \\
  -H "Authorization: Bearer ${AUTH_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "text": "Machine learning is a subset of AI that enables computers to learn from data.",
    "kb_ids": ["${TEST_KB_ID}"],
    "title": "ML Overview"
  }'

# 2. Query Pinecone Knowledge Bases
curl -X POST "${BASE_URL}/api/pinecone/query" \\
  -H "Authorization: Bearer ${AUTH_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "kb_ids": ["${TEST_KB_ID}"],
    "question": "What is machine learning?",
    "options": {
      "top_k": 3,
      "min_score": 0.7
    }
  }'

# 3. Test OPTIONS (CORS)
curl -X OPTIONS "${BASE_URL}/api/pinecone/ingest-text" -v
curl -X OPTIONS "${BASE_URL}/api/pinecone/query" -v
`);
}

// Quick test for connection
async function quickConnectionTest() {
    console.log('🔌 Quick Connection Test');
    const result = await apiCall('/api/pinecone/ingest-text', 'OPTIONS');
    if (result.success) {
        console.log('✅ Server is responding');
        return true;
    } else {
        console.log('❌ Server connection failed');
        return false;
    }
}

// Main execution
if (require.main === module) {
    quickConnectionTest().then(connected => {
        if (connected) {
            runPineconeTests().catch(console.error);
        } else {
            console.log('Make sure your backend server is running: cd backend && npm run dev');
        }
    });
}

module.exports = { 
    testPineconeIngestion, 
    testPineconeQuery, 
    runPineconeTests,
    apiCall 
}; 