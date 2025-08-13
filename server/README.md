# Dupe Backend

This is the Next.js backend for the Dupe application, which handles file ingestion to knowledge bases using Supabase.

## 🏗️ API Architecture & Organization

### **How Next.js App Router Works**

Unlike traditional REST APIs with a single routes file, Next.js App Router uses **file-based routing**:

```
app/api/
├── ingest-file-to-kbs/       ← Handles POST /api/ingest-file-to-kbs
│   └── route.ts              ← Only for this specific endpoint
├── ingest-video/             ← Handles POST /api/ingest-video  
│   └── route.ts              ← Only for this specific endpoint
├── search/                   ← Handles POST /api/search
│   └── route.ts              ← Only for this specific endpoint
└── knowledge-bases/
    ├── route.ts              ← Handles /api/knowledge-bases
    └── [id]/
        └── route.ts          ← Handles /api/knowledge-bases/[id]
```

**Each `route.ts` file exports HTTP method functions:**
- `GET()` - Handle GET requests
- `POST()` - Handle POST requests  
- `PUT()` - Handle PUT requests
- `DELETE()` - Handle DELETE requests
- `OPTIONS()` - Handle CORS preflight

### **Where Parameters Are Defined**

Parameters are extracted and validated **inside each route handler**:

```typescript
// In app/api/ingest-file-to-kbs/route.ts
export async function POST(req: NextRequest) {
    const formData = await req.formData();
    const file = formData.get('file') as File;           // ← File parameter
    const kbIds = formData.get('kb_ids') as string;      // ← KB IDs parameter
    
    // Validation logic here...
}
```

### **Shared Code Organization**

To avoid duplicating code across routes, we organize shared utilities:

```
lib/
├── api/                      ← API-specific utilities
│   ├── cors.ts              ← CORS headers & OPTIONS handling
│   └── ingestion-helpers.ts ← Shared ingestion functions
└── utils/                   ← General utilities
    ├── auth-utils.ts        ← Authentication
    ├── (Graphlit removed)
    ├── kb-crud-utils.ts     ← Knowledge base operations
    └── supabase-client.ts   ← Supabase client
```

## Note
Graphlit integration has been removed.

## 📁 Recommended Project Structure

For a growing API with multiple media types and operations:

```
app/api/
├── ingestion/
│   ├── files/route.ts        ← File ingestion
│   ├── videos/route.ts       ← Video ingestion  
│   ├── audio/route.ts        ← Audio ingestion
│   └── urls/route.ts         ← URL ingestion
├── knowledge-bases/
│   ├── route.ts              ← List/Create KBs
│   ├── [id]/route.ts         ← Get/Update/Delete KB
│   └── [id]/items/route.ts   ← List items in KB
├── search/
│   ├── vector/route.ts       ← Vector search
│   ├── semantic/route.ts     ← Semantic search
│   └── hybrid/route.ts       ← Hybrid search
└── chat/
    ├── conversations/route.ts ← Chat conversations
    └── [id]/messages/route.ts ← Messages in conversation
```

## 🛠️ Features

- **File ingestion** to multiple knowledge bases
- **Video ingestion** with transcript generation
- **Modular architecture** with shared utilities
- **Type-safe** API with comprehensive TypeScript support
- **Supabase integration** for authentication and storage
- Supabase-only content processing

## 🚀 Setup

### Environment Variables

Create a `.env.local` file (or run `npm run setup`):

```bash
# Supabase Configuration
SUPABASE_URL=your_supabase_url_here
SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here

# File Upload Configuration
FILE_UPLOAD_BUCKET_NAME=your_bucket_name_here

# (Graphlit configuration removed)

# Next.js Configuration
NEXTJS_URL=http://localhost:3000
```

### Installation & Development

```bash
# Setup environment (creates .env.local)
npm run setup

# Install dependencies
npm install

# Start development server
npm run dev
```

The server will start on [http://localhost:3000](http://localhost:3000).

## 📚 API Endpoints

### **POST /api/ingest-file-to-kbs**

Ingests a file into one or more knowledge bases.

**Parameters (FormData):**
- `file: File` - The file to ingest
- `kb_ids: string` - JSON array of knowledge base IDs

**Headers:**
- `Authorization: Bearer <token>` - Supabase auth token

**Response:**
```json
{
  "results": [
    {
      "kb_id": "string",
      "success": boolean,
      
      "knowledge_item_uri": "string", 
      "storage_path": "string",
      "error": "string" // only if success is false
    }
  ]
}
```

### **POST /api/ingest-video** 

Ingests a video file with optional transcript generation.

**Parameters (FormData):**
- `file: File` - Video file to ingest
- `kb_ids: string` - JSON array of knowledge base IDs
- `generate_transcript: boolean` - Whether to generate transcript

### **GET /api/knowledge-bases**

Lists user's knowledge bases.

**Response:**
```json
{
  "knowledge_bases": [
    {
      "id": "string",
      "name": "string", 
      "visibility": "string",
      "created_at": "string",
      
    }
  ]
}
```

## 💡 Usage Examples

### **File Ingestion**
```typescript
const formData = new FormData();
formData.append('file', fileInput.files[0]);
formData.append('kb_ids', JSON.stringify(['kb-1', 'kb-2']));

const response = await fetch('/api/ingest-file-to-kbs', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${authToken}`
  },
  body: formData
});
```

### **Video Ingestion**
```typescript
const formData = new FormData();
formData.append('file', videoFile);
formData.append('kb_ids', JSON.stringify(['kb-1']));
formData.append('generate_transcript', 'true');

const response = await fetch('/api/ingest-video', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${authToken}`
  },
  body: formData
});
```

## 🔧 Requirements

- Node.js 18+ 
- Supabase project with the required database schema
- Supabase credentials
- Environment variables properly configured

## 🗄️ Database Schema

Make sure your Supabase database has the required tables and functions:
- `knowledge_bases` includes a `summary` column. Graphlit columns/functions removed.
