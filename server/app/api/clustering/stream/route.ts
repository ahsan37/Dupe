import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { ClusteringOrchestrator } from '@/lib/services/clustering-orchestrator';
import { getUserDupeInfo } from '@/lib/services/supabase';
import type { ClusteringRequest, ClusteringStatus, ClusteringResponse } from '@/lib/types/clustering-api';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/clustering/stream
 * 
 * Stream clustering progress in real-time via Server-Sent Events
 * 
 * Body: ClusteringRequest {
 *   source: 'gmail' | 'test-data',
 *   dupeId: string,
 *   config?: { hdbscan?, umap?, analysis? }
 * }
 * 
 * Returns: SSE stream with clustering status updates
 */
export async function POST(req: NextRequest) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { success: false, error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { supabaseClient, user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    const body = await req.json() as ClusteringRequest;
    
    // Validate request
    if (!body.source || !['gmail', 'test-data'].includes(body.source)) {
      return NextResponse.json(
        { success: false, error: 'Invalid source. Must be "gmail" or "test-data"' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!body.dupeId) {
      return NextResponse.json(
        { success: false, error: 'dupeId is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    // Verify dupe ownership
    try {
      const dupeInfo = await getUserDupeInfo(supabaseClient);
      if (dupeInfo.id !== body.dupeId) {
        return NextResponse.json(
          { success: false, error: 'You can only run clustering on your own dupe' },
          { status: 403, headers: corsHeaders }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, error: 'Could not verify dupe ownership' },
        { status: 400, headers: corsHeaders }
      );
    }

    console.log(`[clustering-stream] Starting SSE clustering for user ${user.id}, source: ${body.source}, dupeId: ${body.dupeId}`);

    // Create SSE stream
    const stream = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        
        const sendEvent = (eventType: string, data: ClusteringStatus | ClusteringResponse | { success: false; error: string }) => {
          const message = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(message));
        };

        // Start clustering pipeline with real-time status updates
        const orchestrator = new ClusteringOrchestrator();
        
        orchestrator.runClusteringPipeline(
          body,
          user.id,
          (status: ClusteringStatus) => {
            console.log(`[clustering-stream] Status: ${status.stage} - ${status.progress}% - ${status.description}`);
            sendEvent('status', status);
          }
        ).then((result) => {
          console.log(`[clustering-stream] Pipeline complete: ${result.success ? 'success' : 'failed'}`);
          sendEvent('complete', result);
          controller.close();
        }).catch((error) => {
          console.error('[clustering-stream] Pipeline failed:', error);
          sendEvent('error', {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error occurred during clustering'
          });
          controller.close();
        });

        // Handle client disconnect
        req.signal.addEventListener('abort', () => {
          console.log('[clustering-stream] Client disconnected');
          controller.close();
        });
      }
    });

    return new NextResponse(stream, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error: unknown) {
    console.error('[clustering-stream] Request failed:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 