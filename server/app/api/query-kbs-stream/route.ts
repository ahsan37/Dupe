import { NextRequest, NextResponse } from 'next/server';
import { handleOptionsRequest, corsHeaders } from '@/lib/api/cors';
import { queryService } from '@/lib/services/query/query-service';
import { streamingResponseHandler, StreamingResponseHandler } from '@/lib/services/query/streaming-response-handler';
import { QueryErrorHandler } from '@/lib/utils/query-error-handler';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/query-kbs-stream
 * 
 * Streamlined route handler that delegates to services
 */
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  
  try {
    const queryResult = await queryService.processKnowledgeBaseQuery(req, { startTime });
    
    if (!queryResult.success || !queryResult.data) {
      return QueryErrorHandler.handleError(
        new Error(queryResult.error || 'Query processing failed'), 
        startTime
      );
    }

    // Create streaming response (each dupe builds upon previous responses)
    const stream = streamingResponseHandler.createDupeStream(queryResult.data);
    
    return new NextResponse(stream, {
      status: 200,
      headers: {
        ...corsHeaders,
        ...StreamingResponseHandler.getStreamingHeaders()
      }
    });

  } catch (error: unknown) {
    return QueryErrorHandler.handleError(error, startTime);
  }
} 