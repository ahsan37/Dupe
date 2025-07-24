#!/usr/bin/env tsx

// Load environment variables FIRST
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

const envPath = path.join(__dirname, '../.env.local');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
  console.log(`✅ Loaded environment from: ${envPath}`);
}

// NOW import everything else
import { getDupeDisplayNames } from '../lib/services/supabase';
import { createSupabaseAdminClient } from '../lib/clients/supabase';

async function testDupeNameMapping() {
  console.log('🧪 Testing dupe name mapping...\n');

  try {
    const supabaseClient = createSupabaseAdminClient();
    
    // Test with our test data dupe IDs
    const testDupeIds = [
      'tech-company-1',
      'marketing-agency-1', 
      'consulting-firm-1',
      'some-uuid-123e4567-e89b-12d3-a456-426614174000' // Example real UUID
    ];

    console.log('Input dupe IDs:', testDupeIds);
    
    const dupeDisplayNames = await getDupeDisplayNames(testDupeIds, supabaseClient);
    
    console.log('\n📊 Results:');
    for (const [dupeId, displayName] of dupeDisplayNames.entries()) {
      console.log(`  ${dupeId} → "${displayName}"`);
    }

    console.log('\n✅ Test completed successfully!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  testDupeNameMapping()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('❌ Fatal error:', error);
      process.exit(1);
    });
}

export { testDupeNameMapping }; 