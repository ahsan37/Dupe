# Get Dupe Response API

## Overview

The `/api/get-dupe-response` endpoint generates AI-powered responses to user questions by querying across multiple knowledge bases using Graphlit conversations. This API enables users to ask questions across their accessible knowledge bases and receive contextual answers with citations.

## Endpoint

```
POST /api/get-dupe-response
```

## Authentication

Requires authentication via the `Authorization` header:
- User JWT token: `Bearer <jwt_token>`
- Service role key: `Bearer <service_role_key>` (for testing)

## Request Body

```typescript
{
  kb_ids: string[];    // Array of knowledge base UUIDs
  question: string;    // User's question (max 10,000 characters)
}
```

### Validation Rules

- `kb_ids`: Must be a non-empty array of valid UUID strings
- `question`: Must be a non-empty string, maximum 10,000 characters
- Content-Type: Must be `application/json`

## Response Format

### Success Response (200)

```typescript
{
  success: true;
  conversation_id: string;        // Graphlit conversation ID
  response: string;               // AI-generated response
  citations: GraphlitCitation[];  // Array of citations
  tokens_used: number;            // Number of tokens consumed
  completion_time: string;        // Time taken (ISO 8601 duration)
  accessible_kb_count: number;    // Number of accessible KBs
  total_kb_count: number;         // Total number of requested KBs
}
```

### Citation Structure

```typescript
{
  content: {
    id: string;                   // Graphlit content ID
  };
  index: number;                  // Citation index (matches footnotes in response)
  text: string;                   // Cited text excerpt
  startTime?: string;             // For audio/video content (ISO 8601)
  endTime?: string;               // For audio/video content (ISO 8601)
  pageNumber?: number;            // For document content
}
```

### Error Response

```typescript
{
  success: false;
  error: string;                  // Error description
  accessible_kb_count?: number;   // Available when relevant
  total_kb_count?: number;        // Available when relevant
}
```

## Error Codes

| Status | Description | Common Causes |
|--------|-------------|---------------|
| 400 | Bad Request | Invalid JSON, missing fields, invalid format |
| 401 | Unauthorized | Missing or invalid Authorization header |
| 403 | Forbidden | No accessible knowledge bases found |
| 502 | Bad Gateway | Graphlit service error |
| 500 | Internal Server Error | Database errors, unexpected server issues |

## Access Control

The API checks user access to knowledge bases through:

1. **Ownership**: User owns the Dupe that contains the knowledge base
2. **Sharing**: Knowledge base has been shared with the user via `knowledge_base_access` table

### Access Validation Process

1. Query owned knowledge bases via `dupes.user_id`
2. Query shared knowledge bases via `knowledge_base_access.grantee_user_id` or `grantee_email`
3. Filter out knowledge bases without Graphlit collection IDs
4. Proceed with accessible knowledge bases only

## Graphlit Integration

### Conversation Creation

The API creates a Graphlit conversation with:
- Collections filter containing all accessible Graphlit collection IDs
- Default conversation name: "Dupe Response"

### Response Generation

- Uses `promptConversation` mutation to get AI response
- Includes citations when available
- Returns token usage and completion time metrics

## Example Usage

### Basic Request

```bash
curl -X POST http://localhost:3000/api/get-dupe-response \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your_jwt_token>" \
  -d '{
    "kb_ids": ["550e8400-e29b-41d4-a716-446655440000"],
    "question": "What are the main topics discussed in these documents?"
  }'
```

### Multiple Knowledge Bases

```bash
curl -X POST http://localhost:3000/api/get-dupe-response \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your_jwt_token>" \
  -d '{
    "kb_ids": [
      "550e8400-e29b-41d4-a716-446655440000",
      "550e8400-e29b-41d4-a716-446655440001"
    ],
    "question": "Compare the information across these knowledge bases about user engagement metrics"
  }'
```

### Success Response Example

```json
{
  "success": true,
  "conversation_id": "fc1d1795-1e51-463c-8f83-b60531a94b71",
  "response": "Based on the documents in your knowledge bases, the main topics include user engagement strategies and performance metrics. The data shows significant improvements in user retention rates over the past quarter [0][1].",
  "citations": [
    {
      "content": {
        "id": "2f4e224b-d19b-4455-b062-864cbcf4f194"
      },
      "index": 0,
      "text": "User retention rates improved by 23% in Q3 compared to the previous quarter...",
      "pageNumber": 15
    },
    {
      "content": {
        "id": "3g5f335c-e29c-5566-c073-975dcdf5f285"
      },
      "index": 1,
      "text": "The implementation of new engagement features resulted in...",
      "pageNumber": 8
    }
  ],
  "tokens_used": 245,
  "completion_time": "PT3.2S",
  "accessible_kb_count": 2,
  "total_kb_count": 2
}
```

## Implementation Details

### File Structure

- **Main API Route**: `app/api/get-dupe-response/route.ts`
- **Types**: `lib/types/` (organized by domain)
  - `responses.ts` - Response and conversation types
  - `knowledge-base.ts` - Knowledge base types
  - `ai-models.ts` - AI model types
- **Validation**: `lib/utils/validation.ts`
- **Supabase Operations**: `lib/services/supabase.ts`
- **Graphlit Integration**: `lib/services/graphlit.ts`
- **Test Utilities**: `lib/services/test-get-dupe-response.ts`

### Key Functions

- `extractAndValidateGetDupeResponseData()`: Request validation
- `getAccessibleKnowledgeBases()`: Access control checking
- `getGraphlitCollectionIds()`: Collection ID retrieval
- `createConversationAndPrompt()`: Graphlit conversation handling

### Security Considerations

- All database operations use Row Level Security (RLS)
- User authentication required for all requests
- Access control enforced at knowledge base level
- No direct Graphlit collection ID exposure
- Input validation and sanitization

### Performance Notes

- Parallel queries for owned and shared knowledge bases
- Efficient filtering of accessible resources
- Proper error handling for external service calls
- Token usage tracking for cost management

## Monitoring and Logging

The API logs:
- Request processing start with KB count
- Access control results (accessible vs inaccessible KBs)
- Graphlit conversation creation and prompting
- Token usage and completion times
- Error details for debugging

## Future Enhancements

- Conversation persistence and continuation
- Custom LLM specifications
- Response streaming for large responses
- Caching of frequent queries
- Advanced filtering options
- Response format customization 