import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { getUserDupeInfo } from '@/lib/services/supabase';
import { pineconeVectorService } from '@/lib/services/pinecone/pinecone-service';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { handleApiError } from '@/lib/utils/api-error-handling';

interface ClusterData {
  id: number;
  name: string;
  items: Array<{
    id: string;
    title: string;
    preview: string; // This contains the full content despite the name
    source: 'gmail' | 'test-data';
  }>;
}

interface AcceptClustersRequest {
  clusters: ClusterData[];
  dupeId: string;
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
 *   clusters: ClusterData[],
 *   dupeId: string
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
          { success: false, error: 'You can only create knowledge bases for your own dupe' },
          { status: 403, headers: corsHeaders }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, error: 'Could not verify dupe ownership' },
        { status: 400, headers: corsHeaders }
      );
    }

    console.log(`[accept-clusters] Processing ${body.clusters.length} clusters for user ${user.id}, dupe ${body.dupeId}`);

    const results: AcceptClustersResponse['results'] = [];
    let totalItemsProcessed = 0;

    // Process each cluster sequentially to avoid overwhelming the system
    for (const cluster of body.clusters) {
      try {
        console.log(`[accept-clusters] Processing cluster "${cluster.name}" with ${cluster.items.length} items`);

                 // Create knowledge base
         const { data: newKB, error: kbError } = await supabaseClient.rpc('create_knowledge_base', {
           p_dupe_id: body.dupeId,
           p_name: cluster.name,
           p_visibility: 'public'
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

        // Process items in this cluster
        const vectorIds: string[] = [];
        let itemsProcessed = 0;

                 for (const item of cluster.items) {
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
               p_graphlit_content_id: null,
               p_title: item.title,
               p_raw_text: item.preview // Full content despite field name
             });

             if (itemError) {
               console.error(`[accept-clusters] Failed to create knowledge item for "${item.title}":`, itemError);
               console.error(`[accept-clusters] Full error details:`, JSON.stringify(itemError, null, 2));
               continue;
             }

             if (newItem) {
               console.log(`[accept-clusters] Successfully created knowledge item with ID: ${newItem.id || 'unknown'}`);
             } else {
               console.warn(`[accept-clusters] Knowledge item created but no data returned for "${item.title}"`);
             }

            // Generate embeddings using existing Pinecone pipeline
            const ingestionResult = await pineconeVectorService.ingestText(
              body.dupeId,
              kbId,
              item.preview, // Full content
              {
                title: item.title,
                fileType: 'text/plain',
                fileName: `cluster_item_${item.id}`
              }
            );

            if (ingestionResult.success && ingestionResult.data?.vectorIds) {
              vectorIds.push(...ingestionResult.data.vectorIds);
              itemsProcessed++;
            } else {
              console.error(`[accept-clusters] Failed to create embeddings for "${item.title}":`, ingestionResult.error);
            }

          } catch (itemError) {
            console.error(`[accept-clusters] Error processing item "${item.title}":`, itemError);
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

                 // Verify knowledge items were actually created
         const { data: createdItems, error: verifyError } = await supabaseClient
           .from('knowledge_items')
           .select('id, title')
           .eq('kb_id', kbId);

         if (verifyError) {
           console.error(`[accept-clusters] Error verifying created items for KB ${kbId}:`, verifyError);
         } else {
           console.log(`[accept-clusters] Verification: ${createdItems?.length || 0} items found in KB ${kbId}`);
           if (createdItems && createdItems.length > 0) {
             console.log(`[accept-clusters] First few items:`, createdItems.slice(0, 3).map(i => i.title));
           }
         }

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