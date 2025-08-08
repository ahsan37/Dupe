/**
 * Test script for Gmail API endpoints
 * Run with: node scripts/test-gmail-endpoints.js
 */

const API_BASE_URL = 'http://localhost:3000/api'

// Mock auth token - replace with real token for testing
const AUTH_TOKEN = 'your-test-auth-token'

async function testEndpoint(method, path, body = null) {
  const url = `${API_BASE_URL}${path}`
  console.log(`\n🧪 Testing ${method} ${path}`)
  
  try {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AUTH_TOKEN}`
      }
    }
    
    if (body) {
      options.body = JSON.stringify(body)
    }
    
    const response = await fetch(url, options)
    const data = await response.json()
    
    console.log(`✅ Status: ${response.status}`)
    console.log(`📄 Response:`, JSON.stringify(data, null, 2))
    
    return { success: response.ok, data, status: response.status }
  } catch (error) {
    console.log(`❌ Error:`, error.message)
    return { success: false, error: error.message }
  }
}

async function runTests() {
  console.log('🚀 Starting Gmail API Endpoint Tests')
  console.log('📝 Note: Make sure your server is running on localhost:3000')
  console.log('🔑 Update AUTH_TOKEN with a real token for actual testing')
  
  // Test endpoints in order
  const tests = [
    // Check if endpoints are accessible
    ['POST', '/gmail/auth'],
    ['GET', '/gmail/connection'],
    ['GET', '/gmail/watch'],
    ['POST', '/gmail/test-processing'],
    ['GET', '/gmail/renew-watches'],
    
    // Test callback (this will fail without valid code, but tests endpoint accessibility)
    ['POST', '/gmail/callback', { code: 'test-code' }],
  ]
  
  const results = []
  
  for (const [method, path, body] of tests) {
    const result = await testEndpoint(method, path, body)
    results.push({ method, path, ...result })
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  
  // Summary
  console.log('\n📊 Test Summary:')
  console.log('================')
  
  results.forEach(result => {
    const status = result.success ? '✅' : '❌'
    const authRequired = result.status === 401 ? '🔐 (Auth Required)' : ''
    console.log(`${status} ${result.method} ${result.path} - ${result.status} ${authRequired}`)
  })
  
  const accessible = results.filter(r => r.status !== undefined).length
  const authErrors = results.filter(r => r.status === 401).length
  
  console.log(`\n📈 Results:`)
  console.log(`   - ${accessible}/${results.length} endpoints accessible`)
  console.log(`   - ${authErrors} require authentication (expected)`)
  console.log(`   - ${accessible - authErrors} responded without auth issues`)
  
  if (authErrors === accessible) {
    console.log('\n✅ All endpoints are properly protected and accessible!')
    console.log('👉 Next step: Set up environment variables and test with real auth token')
  }
}

// Polyfill fetch for Node.js if needed
if (typeof fetch === 'undefined') {
  console.log('⚠️  fetch is not available. Please run: npm install node-fetch')
  console.log('   Or use Node.js 18+ which has built-in fetch support')
  process.exit(1)
}

runTests().catch(console.error) 