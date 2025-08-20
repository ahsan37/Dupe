import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { pineconeService } from '@/lib/services/vectorstore/pinecone-service';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { handleApiError } from '@/lib/utils/api-error-handling';

interface ClusterData {
  id: number;
  name: string;
  summary?: string;
  items: Array<{
    id: string;
    title: string;
    preview: string; // This contains the full content despite the name
    source: 'gmail' | 'test-data';
  }>;
}

interface AcceptClustersRequest {
  clusters: ClusterData[];
}

interface AcceptClustersResponse {
  success: boolean;
  results: Array<{
    clusterId: number;
    clusterName: string;
    kbId?: string;
    kbName?: string;
    success: boolean;
    error?: string;
    itemsProcessed?: number;
    vectorIds?: string[];
  }>;
  summary: {
    totalClusters: number;
    successfulKBs: number;
    failedKBs: number;
    totalItemsProcessed: number;
  };
}

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/clustering/accept-clusters
 * 
 * Convert selected clusters into knowledge bases with embeddings
 * 
 * Body: {
 *   clusters: ClusterData[]
 * }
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

    const body = await req.json() as AcceptClustersRequest;
    
    // Validate request
    if (!body.clusters || !Array.isArray(body.clusters) || body.clusters.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No clusters provided' },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get the user's dupe ID and name automatically
    const { data: dupeData, error: dupeError } = await supabaseClient
      .from('dupes')
      .select('id, display_name')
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
    console.log(`[accept-clusters] Processing ${body.clusters.length} clusters for user ${user.id}, dupe ${dupeId}`);

    const results: AcceptClustersResponse['results'] = [];
    let totalItemsProcessed = 0;

    // Simple utility to chunk an array into fixed-size batches
    const chunkArray = <T,>(arr: T[], size: number): T[][] => {
      const chunks: T[][] = [];
      for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
      }
      return chunks;
    };

    // Tuneable concurrency for per-cluster item processing
    const ITEMS_CONCURRENCY = Number(process.env.PINECONE_INGEST_CONCURRENCY || 4);

    for (const cluster of body.clusters) {
      try {
        console.log(`[accept-clusters] Processing cluster "${cluster.name}" with ${cluster.items.length} items`);

        // Create knowledge base with summary when available
         const { data: newKB, error: kbError } = await supabaseClient.rpc('create_knowledge_base', {
           p_dupe_id: dupeId,
           p_name: cluster.name,
           p_visibility: 'public',
           p_summary: cluster.summary || null
         });

        if (kbError || !newKB) {
          console.error(`[accept-clusters] Failed to create KB for cluster "${cluster.name}":`, kbError);
          results.push({
            clusterId: cluster.id,
            clusterName: cluster.name,
            success: false,
            error: `Failed to create knowledge base: ${kbError?.message || 'Unknown error'}`
          });
          continue;
        }

        const kbId = newKB.id;
        console.log(`[accept-clusters] Created KB "${cluster.name}" with ID: ${kbId}`);

        // Process items in this cluster with limited concurrency
        const vectorIds: string[] = [];
        let itemsProcessed = 0;

        const itemBatches = chunkArray(cluster.items, Math.max(1, ITEMS_CONCURRENCY));
        for (const batch of itemBatches) {
          const batchResults = await Promise.allSettled(
            batch.map(async (item) => {
              try {
                console.log(`[accept-clusters] Creating knowledge item: "${item.title}" for KB ${kbId}`);

                // Create knowledge item
                const { data: newItem, error: itemError } = await supabaseClient.rpc('create_knowledge_item', {
                  p_kb_id: kbId,
                  p_source_type: 'text_note',
                  p_source_ref: `cluster_item_${item.id}`,
                  p_storage_path: null,
                  p_metadata: {
                    original_cluster_id: cluster.id,
                    cluster_name: cluster.name,
                    source: item.source,
                    created_via: 'clustering_onboarding'
                  },
                  p_title: item.title,
                  p_raw_text: item.preview
                });


                if (itemError) {
                  throw new Error(`create_knowledge_item failed: ${itemError.message || 'Unknown error'}`);
                }

                if (!newItem) {
                  console.warn(`[accept-clusters] Knowledge item created but no data returned for "${item.title}"`);
                } else {
                  console.log(`[accept-clusters] Successfully created knowledge item with ID: ${newItem.id || 'unknown'}`);
                }

                // Generate embeddings using existing Pinecone pipeline
                const ingestionResult = await pineconeService.ingestText(
                  dupeId,
                  kbId,
                  item.preview,
                  {
                    title: item.title,
                    fileType: 'text/plain',
                    fileName: `cluster_item_${item.id}`
                  }
                );

                if (!ingestionResult.success) {
                  throw new Error(ingestionResult.error || 'Unknown ingestion error');
                }

                if (ingestionResult.data?.vectorIds) {
                  return { ok: true as const, vectorIds: ingestionResult.data.vectorIds };
                }
                return { ok: true as const, vectorIds: [] as string[] };
              } catch (err) {
                console.error(`[accept-clusters] Error processing item "${item.title}":`, err);
                return { ok: false as const, error: err instanceof Error ? err.message : 'Unknown error' };
              }
            })
          );

          for (const r of batchResults) {
            if (r.status === 'fulfilled') {
              if (r.value.ok) {
                vectorIds.push(...r.value.vectorIds);
                itemsProcessed++;
              } else {
                // already logged
              }
            } else {
              // already logged in worker
            }
          }
        }

        totalItemsProcessed += itemsProcessed;

        results.push({
          clusterId: cluster.id,
          clusterName: cluster.name,
          kbId: kbId,
          kbName: cluster.name,
          success: true,
          itemsProcessed,
          vectorIds
        });

         console.log(`[accept-clusters] Successfully processed cluster "${cluster.name}": ${itemsProcessed}/${cluster.items.length} items`);

      } catch (clusterError) {
        console.error(`[accept-clusters] Error processing cluster "${cluster.name}":`, clusterError);
        results.push({
          clusterId: cluster.id,
          clusterName: cluster.name,
          success: false,
          error: clusterError instanceof Error ? clusterError.message : 'Unknown error processing cluster'
        });
      }
    }

    const successfulKBs = results.filter(r => r.success).length;
    const failedKBs = results.filter(r => !r.success).length;

    console.log(`[accept-clusters] Completed: ${successfulKBs}/${body.clusters.length} KBs created, ${totalItemsProcessed} total items processed`);

    const response: AcceptClustersResponse = {
      success: successfulKBs > 0,
      results,
      summary: {
        totalClusters: body.clusters.length,
        successfulKBs,
        failedKBs,
        totalItemsProcessed
      }
    };

    return NextResponse.json(response, { 
      status: 200, 
      headers: corsHeaders 
    });

  } catch (error: unknown) {
    return handleApiError(error, 'accept-clusters');
  }
} 