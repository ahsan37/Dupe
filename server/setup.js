#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const envTemplate = `# Supabase Configuration
SUPABASE_URL=your_supabase_url_here
SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here

# File Upload Configuration
FILE_UPLOAD_BUCKET_NAME=your_bucket_name_here

# Graphlit Configuration
GRAPHLIT_ORGANIZATION_ID=your_graphlit_org_id_here
GRAPHLIT_ENVIRONMENT_ID=your_graphlit_env_id_here
GRAPHLIT_JWT_SECRET=your_graphlit_jwt_secret_here
GRAPHLIT_API_URI=your_graphlit_api_uri_here

# Next.js Configuration
NEXTJS_URL=http://localhost:3000
`;

const envLocalPath = path.join(__dirname, '.env.local');

console.log('🚀 Setting up Dupe Backend environment...\n');

if (fs.existsSync(envLocalPath)) {
    console.log('⚠️  .env.local already exists. Skipping creation.');
    console.log('📝 Please make sure all environment variables are configured properly.\n');
} else {
    try {
        fs.writeFileSync(envLocalPath, envTemplate);
        console.log('✅ Created .env.local file');
        console.log('📝 Please edit .env.local and add your actual configuration values.\n');
    } catch (error) {
        console.error('❌ Failed to create .env.local:', error.message);
        process.exit(1);
    }
}

console.log('📋 Required Environment Variables:');
console.log('   • SUPABASE_URL - Your Supabase project URL');
console.log('   • SUPABASE_ANON_KEY - Your Supabase anonymous key');
console.log('   • SUPABASE_SERVICE_ROLE_KEY - Your Supabase service role key');
console.log('   • FILE_UPLOAD_BUCKET_NAME - Supabase storage bucket name');
console.log('   • GRAPHLIT_ORGANIZATION_ID - Your Graphlit organization ID');
console.log('   • GRAPHLIT_ENVIRONMENT_ID - Your Graphlit environment ID');
console.log('   • GRAPHLIT_JWT_SECRET - Your Graphlit JWT secret');
console.log('   • GRAPHLIT_API_URI - Your Graphlit API URI');

console.log('\n🏃 Next steps:');
console.log('   1. Edit .env.local with your actual values');
console.log('   2. Run: npm run dev');
console.log('   3. Visit: http://localhost:3000');

console.log('\n📚 For more information, see README.md'); 