import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { ClusteringOrchestrator } from '@/lib/services/clustering-orchestrator';
import { getUserDupeInfo } from '@/lib/services/supabase';
import { hdbscanService } from '@/lib/services/auto-onboarding/clustering/hdbscan-service';
import type { ClusteringRequest } from '@/lib/types/clustering-api';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/clustering/run
 * 
 * Run clustering on Gmail or test data
 * 
 * Body: ClusteringRequest {
 *   source: 'gmail' | 'test-data',
 *   dupeId: string,
 *   config?: { hdbscan?, umap?, analysis? }
 * }
 * 
 * Returns: ClusteringResponse with clusters, analysis, and results
 */
export async function POST(req: NextRequest) {
  try {
    // Authentication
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

    // Parse request body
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

    console.log(`[clustering-api.ts] Running clustering for user ${user.id}, source: ${body.source}, dupeId: ${body.dupeId}`);

    // Verify user owns the dupe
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

    // Initialize orchestrator and run clustering
    const orchestrator = new ClusteringOrchestrator();
    
    // For now, we'll run synchronously. In the future, this could be made async with job tracking
    const result = await orchestrator.runClusteringPipeline(
      body,
      user.id,
      // Progress callback (could be used for WebSocket updates in the future)
      (status) => {
        console.log(`[clustering-api.ts] Status: ${status.stage} - ${status.progress}% - ${status.description}`);
      }
    );

    if (!result.success) {
      console.error(`[clustering-api.ts] Clustering failed:`, result.error);
      return NextResponse.json(
        result,
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`[clustering-api.ts] Pipeline complete in ${result.results?.processingTime}ms`);
    console.log(`[clustering-api.ts] Results: ${result.results?.totalClusters} clusters, ${result.results?.noisePoints} noise points, ${(result.results?.totalItems || 0) - (result.results?.noisePoints || 0)} clustered items`);

    return NextResponse.json(result, { status: 200, headers: corsHeaders });

  } catch (error: unknown) {
    console.error('[clustering-api.ts] Request failed:', error);
    return handleApiError(error, 'clustering-run');
  }
}

/**
 * GET /api/clustering/run
 * 
 * Get clustering service status and supported features
 */
export async function GET(req: NextRequest) {
  try {
    // Authentication
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { success: false, error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

         // Check clustering service status
     const serviceStatus = await hdbscanService.getServiceStatus();

    return NextResponse.json(
      {
        success: true,
        status: serviceStatus,
        supportedSources: ['gmail', 'test-data'],
        features: {
          aiNaming: true,
          noiseReclassification: true,
          customConfiguration: true,
          visualization: true
        }
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[clustering-api.ts] Status check failed:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Could not check clustering service status',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 