#!/usr/bin/env tsx

// CRITICAL: Load environment variables FIRST, before any other imports
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

const envPaths = [
  path.join(__dirname, '../.env.local'),
  path.join(__dirname, '../../.env.local'),
  path.join(__dirname, '../.env'),
  path.join(__dirname, '../../.env')
];

let envLoaded = false;
for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    const result = dotenv.config({ path: envPath });
    if (!result.error) {
      console.log(`✅ Loaded environment variables from: ${envPath}`);
      envLoaded = true;
      break;
    }
  }
}

if (!envLoaded) {
  console.error('❌ Could not find .env.local file in any of these locations:');
  envPaths.forEach(p => console.error(`   ${p}`));
  process.exit(1);
}

if (!process.env.PINECONE_API_KEY) {
  console.error('❌ PINECONE_API_KEY not found in environment variables');
  process.exit(1);
}

if (!process.env.VOYAGE_API_KEY) {
  console.error('❌ VOYAGE_API_KEY not found in environment variables');
  process.exit(1);
}

console.log('✅ All required environment variables loaded');

// NOW import everything else AFTER environment variables are loaded
import { Pinecone } from '@pinecone-database/pinecone';

interface TestDocument {
  text: string;
  dupeId: string;
  kbId: string;
  title: string;
}

const testDocuments: TestDocument[] = [
  // Dupe 1 - Tech Company
  {
    text: 'Our SaaS platform uses React, Node.js, and PostgreSQL. We deploy on AWS with a microservices architecture.',
    dupeId: 'tech-company-1',
    kbId: 'kb-product-docs',
    title: 'Technical Architecture'
  },
  {
    text: 'User authentication uses JWT tokens with refresh rotation. We integrate Auth0 for SSO and have 2FA enabled.',
    dupeId: 'tech-company-1',
    kbId: 'kb-product-docs',
    title: 'Authentication System'
  },
  {
    text: 'Sprint planning: Focus on dashboard UI improvements and 50% query performance boost. Team velocity is 25 story points.',
    dupeId: 'tech-company-1',
    kbId: 'kb-meeting-notes',
    title: 'Sprint Planning - Week 1'
  },

  // Dupe 2 - Marketing Agency
  {
    text: 'Nike Q4 campaign: $2M budget for Instagram and TikTok. Focus on video content and social engagement.',
    dupeId: 'marketing-agency-1',
    kbId: 'kb-client-campaigns',
    title: 'Nike Q4 Campaign'
  },
  {
    text: 'Apple product launch: Premium positioning, innovation messaging. Target demographic 25-45 high income.',
    dupeId: 'marketing-agency-1',
    kbId: 'kb-client-campaigns',
    title: 'Apple Product Launch'
  },
  {
    text: 'Company policy: All campaigns must be reviewed by legal team before launch. Use approved brand guidelines only.',
    dupeId: 'marketing-agency-1',
    kbId: 'kb-internal-docs',
    title: 'Campaign Review Policy'
  },

  // Dupe 3 - Consulting Firm
  {
    text: 'McKinsey analysis: Digital transformation increases productivity by 40% when properly implemented with change management.',
    dupeId: 'consulting-firm-1',
    kbId: 'kb-client-reports',
    title: 'Digital Transformation ROI'
  },
  {
    text: 'Our proprietary framework: Assess, Plan, Execute, Monitor. Each phase has specific deliverables and timelines.',
    dupeId: 'consulting-firm-1',
    kbId: 'kb-methodologies',
    title: 'Change Management Framework'
  },
  {
    text: 'Client onboarding process: Discovery call, proposal, contract, kickoff meeting, weekly check-ins.',
    dupeId: 'consulting-firm-1',
    kbId: 'kb-internal-docs',
    title: 'Client Onboarding Process'
  }
];

async function addTestDataToBothIndexes() {
  console.log('🚀 Adding test data to BOTH dense and sparse indexes...\n');

  try {
    // Create Pinecone client directly in the script
    const pinecone = new Pinecone({
      apiKey: process.env.PINECONE_API_KEY!
    });

    console.log('1. Testing Pinecone connection...');
    const indexes = await pinecone.listIndexes();
    console.log(`✅ Connected! Found ${indexes.indexes?.length || 0} indexes`);

    const denseIndexName = process.env.NODE_ENV === 'production' ? 'dupe-dense-prod' : 'dupe-dense-dev';
    const sparseIndexName = process.env.NODE_ENV === 'production' ? 'dupe-sparse-prod' : 'dupe-sparse-dev';
    const namespace = 'global';
    
    console.log(`2. Using indexes: ${denseIndexName} and ${sparseIndexName}`);
    console.log(`3. Using namespace: ${namespace}`);
    console.log(`4. Adding ${testDocuments.length} documents to both indexes...\n`);

    let successCount = 0;
    const allVectorIds: string[] = [];

    for (const doc of testDocuments) {
      try {
        console.log(`   Adding: "${doc.title}" (${doc.dupeId})`);
        
        // Generate dense embedding
        const voyageResponse = await fetch('https://api.voyageai.com/v1/embeddings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.VOYAGE_API_KEY}`
          },
          body: JSON.stringify({
            input: [doc.text],
            model: 'voyage-3-large',
            input_type: 'document'
          })
        });

        if (!voyageResponse.ok) {
          throw new Error(`Voyage API error: ${voyageResponse.status}`);
        }

        const voyageData = await voyageResponse.json();
        const denseEmbedding = voyageData.data[0].embedding;

        // Generate sparse embedding
        const sparseResponse = await pinecone.inference.embed(
          'pinecone-sparse-english-v0',
          [doc.text],
          { input_type: 'passage', truncate: 'END' }
        );

        const sparseEmbedding = sparseResponse.data[0];
        if (!('sparseIndices' in sparseEmbedding)) {
          throw new Error('Missing sparse fields');
        }

        const sparseIndices = sparseEmbedding.sparseIndices as number[];
        const sparseValues = sparseEmbedding.sparseValues as number[];

        // Create vector ID
        const vectorId = `test-both-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        // Store in dense index
        const denseIndex = pinecone.index(denseIndexName);
        const denseNamespace = denseIndex.namespace(namespace);
        await denseNamespace.upsert([{
          id: vectorId,
          values: denseEmbedding,
          metadata: {
            dupeId: doc.dupeId,
            kbId: doc.kbId,
            text: doc.text,
            title: doc.title,
            createdAt: new Date().toISOString(),
            testData: true
          }
        }]);

        // Store in sparse index
        const sparseIndex = pinecone.index(sparseIndexName);
        const sparseNamespace = sparseIndex.namespace(namespace);
        await sparseNamespace.upsert([{
          id: vectorId,
          sparseValues: {
            indices: sparseIndices,
            values: sparseValues
          },
          metadata: {
            dupeId: doc.dupeId,
            kbId: doc.kbId,
            text: doc.text,
            title: doc.title,
            createdAt: new Date().toISOString(),
            testData: true
          }
        }]);

        allVectorIds.push(vectorId);
        successCount++;
        console.log(`   ✅ Stored in both indexes with ID: ${vectorId}`);
        
      } catch (error) {
        console.log(`   ❌ Failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    console.log(`\n✅ Successfully added ${successCount}/${testDocuments.length} documents to both indexes`);
    console.log(`📝 Total vector IDs: ${allVectorIds.length}`);
    
    console.log('\n5. Testing queries (waiting 5 seconds for indexing)...');
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Test queries on both indexes
    const testQueries = [
      {
        name: 'Dense - Tech company only',
        indexName: denseIndexName,
        filter: { dupeId: 'tech-company-1' },
        description: 'Query dense index for tech company documents'
      },
      {
        name: 'Sparse - Marketing campaigns only',
        indexName: sparseIndexName,
        filter: { dupeId: 'marketing-agency-1', kbId: 'kb-client-campaigns' },
        description: 'Query sparse index for marketing campaign documents'
      },
      {
        name: 'Dense - Cross-dupe query',
        indexName: denseIndexName,
        filter: { 
          $or: [
            { dupeId: 'tech-company-1' },
            { dupeId: 'consulting-firm-1' }
          ]
        },
        description: 'Query dense index across multiple dupes'
      }
    ];

    for (const query of testQueries) {
      try {
        console.log(`\n   Testing: ${query.name}`);
        console.log(`   Description: ${query.description}`);
        
        const index = pinecone.index(query.indexName);
        const targetIndex = index.namespace(namespace);
        
        const result = await targetIndex.query({
          vector: [0.1, 0.2, 0.3, ...Array(1021).fill(0)], // Simple test vector
          topK: 10,
          includeMetadata: true,
          filter: query.filter
        });

        console.log(`   ✅ Found ${result.matches.length} matches`);
        
        if (result.matches.length > 0) {
          result.matches.slice(0, 3).forEach((match, i) => {
            const metadata = match.metadata as Record<string, unknown>;
            console.log(`      ${i + 1}. Score: ${match.score?.toFixed(3)} | DupeId: ${metadata.dupeId} | KB: ${metadata.kbId} | Title: ${metadata.title}`);
          });
        }
      } catch (error) {
        console.log(`   ❌ Query failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    console.log('\n🎉 Test data added to BOTH indexes successfully!');
    console.log('\n📊 Summary:');
    console.log(`- Added ${successCount} documents across 3 dupes`);
    console.log(`- Stored in BOTH dense and sparse indexes`);
    console.log(`- Namespace: ${namespace}`);
    console.log(`- Total vector IDs: ${allVectorIds.length}`);
    console.log('\n🔍 You can now:');
    console.log('1. Check your Pinecone console - you should see data in BOTH indexes');
    console.log('2. Test cross-dupe queries through your API');
    console.log('3. Use these vector IDs for deletion tests');
    console.log(`\n📝 Vector IDs for reference: ${allVectorIds.join(', ')}`);

  } catch (error) {
    console.error('❌ Failed to add test data:', error instanceof Error ? error.message : 'Unknown error');
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  addTestDataToBothIndexes()
    .then(() => {
      console.log('\n✅ Test data addition completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Fatal error:', error);
      process.exit(1);
    });
}

export { addTestDataToBothIndexes }; 