import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { ClusteringOrchestrator } from '@/lib/services/onboarding/clustering-orchestrator';
import { hdbscanService } from '@/lib/services/onboarding/clustering/hdbscan-service';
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
 *   source: 'gmail' | 'test-data'
 * }
 * 
 * Returns: ClusteringResponse with clusters, analysis, and results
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
    if (!body.source || !['gmail', 'test-data'].includes(body.source)) {
      return NextResponse.json(
        { success: false, error: 'Invalid source. Must be "gmail" or "test-data"' },
        { status: 400, headers: corsHeaders }
      );
    }

    const { data: dupeData, error: dupeError } = await supabaseClient
      .from('dupes')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (dupeError || !dupeData) {
      console.error('Error fetching user dupe:', dupeError);
      return NextResponse.json(
        { success: false, error: 'User dupe not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    const dupeId = dupeData.id;
    console.log(`[clustering-api.ts] Running clustering for user ${user.id}, source: ${body.source}, dupeId: ${dupeId}`);

    const orchestrator = new ClusteringOrchestrator();
    const result = await orchestrator.runClusteringPipeline(
      { ...body, dupeId },
      user.id,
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