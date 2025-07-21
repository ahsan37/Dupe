import { OpenAIService } from '@/lib/services/openai-service';
import type { ClusteredPoint } from '@/lib/types/clustering';
import type { NamedAndSummarizedCluster } from '@/lib/types/auto-onboarding';
import type { 
  ClusterMergeAnalysis, 
  SelectiveMergeResult, 
  ClusterForMergeAnalysis,
  ClusterMergeResult 
} from '@/lib/types/ai-clustering';

export class AiClusteringService {
  private openai: OpenAIService;

  constructor() {
    this.openai = new OpenAIService();
  }

  /**
   * Analyze all clusters to determine which ones should be merged
   */
  async analyzeForPotentialMerges(
    namedClusters: NamedAndSummarizedCluster[]
  ): Promise<ClusterMergeAnalysis> {
    if (namedClusters.length < 2) {
      return { shouldMerge: false, clusterPairs: [] };
    }

    console.log(`[ai-clustering-service.ts] Analyzing ${namedClusters.length} clusters for potential merges...`);

    const systemPrompt = `You are an AI Knowledge Base Architect optimizing preliminary clusters (candidate Knowledge Bases) derived from user communications (email/messages/docs).

GOAL:
Recommend ONLY those merges that improve Knowledge Base quality: reduce redundancy while keeping each KB's scope coherent, queryable, and semantically tight.

MERGE CRITERIA (ALL should be substantially satisfied):
1. Same Primary Intent / Use-Case: A future user asking a single natural question would reasonably need items from BOTH clusters.
2. Semantic Core Overlap: Core concepts, entities, and action verbs align (not just a couple of shared generic words).
3. Scope Integrity Maintained: Merging will NOT create an over-broad "junk drawer". Themes remain unified and nameable in 60 characters or less.
4. Redundancy Reduction: Each cluster alone would cause duplicated answers or near-identical summaries.
5. Size & Balance: Prefer absorbing small, underspecified clusters into a stronger, well-defined one.

DO NOT MERGE when:
- Clusters are adjacent in a workflow but represent different phases (e.g. planning vs. status updates, incidents vs. routine ops).
- One cluster is a cross-cutting tag (e.g. "Q3 OKRs", "Security") and the other is a domain/project; leave them separate.
- Similar surface words but different intent (e.g. "Hiring Plan" vs. "Interview Feedback").
- Merge would produce a cluster too heterogeneous to summarize clearly.

OUTPUT RULES:
- Be conservative: false merges hurt retrieval more than leaving two small clusters.
- If NO pairs meet criteria, return shouldMerge: false and an empty array.
- Each merge pair: sourceClusterId MUST be the smaller cluster (by itemCount) that will be absorbed into the larger targetClusterId.
- Use ONLY IDs provided in input.
- reason must concisely cite intent + core overlapping concepts (not just "similar topics").
- Provide a numeric confidenceScore in [0.0,1.0] calibrated (0.75+ = strong).
- Do not propose duplicate or conflicting pairs (a cluster should not appear as source more than once).

RESPONSE MUST BE VALID JSON EXACTLY:
{
  "shouldMerge": true|false,
  "clusterPairs": [
    {
      "sourceClusterId": number,
      "targetClusterId": number,
      "reason": "concise justification",
      "confidenceScore": 0.0-1.0
    }
  ]
}

Return ONLY that JSON. No prose outside JSON.`;

    const clusterSummary = namedClusters.map(cluster => ({
      id: cluster.id,
      name: cluster.name,
      summary: cluster.summary,
      itemCount: cluster.itemIds.length
    }));

    const userPrompt = `
      Analyze these clusters and determine which ones should be merged:
      
      ${JSON.stringify(clusterSummary, null, 2)}
      
      Identify cluster pairs that represent similar topics and should be merged. Focus on semantic similarity and logical grouping.
    `;

    try {
      const result = await this.openai.generateStructuredResponse<ClusterMergeAnalysis>(
        systemPrompt,
        userPrompt,
        'gpt-4o',
        6144 // Higher token limit for merge analysis
      );

      if (result.shouldMerge && result.clusterPairs.length > 0) {
        console.log(`[ai-clustering-service.ts] Found ${result.clusterPairs.length} potential cluster merges`);
        result.clusterPairs.forEach(pair => {
          console.log(`[ai-clustering-service.ts] - Merge cluster ${pair.sourceClusterId} → ${pair.targetClusterId} (confidence: ${pair.confidenceScore}): ${pair.reason}`);
        });
      } else {
        console.log(`[ai-clustering-service.ts] No cluster merges recommended`);
      }

      return result;
    } catch (error) {
      console.error('[ai-clustering-service.ts] Error analyzing clusters for merges:', error);
      return { shouldMerge: false, clusterPairs: [] };
    }
  }

  /**
   * Perform selective merging between two clusters
   * Only moves emails that truly belong together, not all emails
   */
  async performSelectiveMerge(
    sourceCluster: ClusterForMergeAnalysis,
    targetCluster: ClusterForMergeAnalysis
  ): Promise<SelectiveMergeResult> {
    console.log(`[ai-clustering-service.ts] Performing selective merge: cluster ${sourceCluster.id} → ${targetCluster.id}`);

    const systemPrompt = `You are an AI Knowledge Base Architect performing a selective merge between two candidate KB clusters.

INPUT: A SOURCE cluster (items may be partially relevant) and a TARGET cluster (established scope).

GOAL:
Move ONLY those source emails whose primary intent and semantic content strengthen the TARGET scope without diluting it. Leave behind:
- Off-topic or tangential items
- Items that introduce a second unrelated theme
- Ambiguous items (unless clearly helpful to TARGET's retrieval intent)

EVALUATION CRITERIA (for each candidate email):
1. Topical Alignment: Core subject, entities, or decision context match TARGET.
2. Retrieval Utility: Likely needed when querying TARGET's theme later.
3. Redundancy Reduction: Consolidates duplicate or near-duplicate info already represented in TARGET.
4. Scope Preservation: Does not broaden TARGET into multiple themes.

NAME & SUMMARY UPDATE:
- If 1 or more emails moved OR existing name is not fully representative, produce a refined newClusterName (60 chars max, Title Case) and newClusterSummary (2-3 sentences: scope, key themes, timeframe if present, intended future query value).
- If no moves, keep original name & summary (return them unchanged).

OUTPUT JSON ONLY:
{
  "emailsToMove": [
    {
      "emailId": "string",
      "fromCluster": sourceId,
      "toCluster": targetId,
      "reason": "Concrete justification citing topical signals",
      "confidence": 0.0-1.0
    }
  ],
  "newClusterName": "string",
  "newClusterSummary": "string",
  "rationale": "1-3 sentence explanation of overall decision"
}

RULES:
- Use ONLY provided email IDs & cluster IDs.
- reason must reference specific topical cues (keywords, entities, decision phrases) NOT generic statements.
- Calibrate confidence (0.75 or higher = strong alignment).
- If no moves: emailsToMove = [] and keep original name/summary exactly.

Return ONLY valid JSON. No extra commentary.`;

    // Prepare email content for analysis (use generous limits for modern LLMs)
    const sourceEmails = sourceCluster.items.slice(0, 20).map(item => ({
      id: item.point.id,
      content: item.point.metadata.content.substring(0, 8000) // Much longer content
    }));

    const targetEmails = targetCluster.items.slice(0, 15).map(item => ({
      id: item.point.id,
      content: item.point.metadata.content.substring(0, 6000) // Much longer content
    }));

    const userPrompt = `
      SOURCE CLUSTER (${sourceCluster.name}): ${sourceCluster.summary}
      Emails to potentially move:
      ${JSON.stringify(sourceEmails, null, 2)}
      
      TARGET CLUSTER (${targetCluster.name}): ${targetCluster.summary}  
      Representative emails:
      ${JSON.stringify(targetEmails, null, 2)}
      
      Determine which emails from the source cluster should be moved to the target cluster, and provide new name/summary for the merged cluster.
    `;

    try {
      const result = await this.openai.generateStructuredResponse<SelectiveMergeResult>(
        systemPrompt,
        userPrompt,
        'gpt-4o',
        8192 // Even higher limit for detailed email analysis
      );

      console.log(`[ai-clustering-service.ts] Selective merge result: ${result.emailsToMove.length} emails to move`);
      console.log(`[ai-clustering-service.ts] Rationale: ${result.rationale}`);
      result.emailsToMove.forEach(move => {
        console.log(`[ai-clustering-service.ts] - Moving ${move.emailId} (confidence: ${move.confidence}): ${move.reason}`);
      });

      return result;
    } catch (error) {
      console.error('[ai-clustering-service.ts] Error performing selective merge:', error);
      return {
        emailsToMove: [],
        newClusterName: targetCluster.name,
        newClusterSummary: targetCluster.summary,
        rationale: "Error occurred during selective merge analysis"
      };
    }
  }

  /**
   * Execute the complete cluster merging process
   */
  async executeMergeProcess(
    clusteredPoints: ClusteredPoint[],
    namedClusters: NamedAndSummarizedCluster[]
  ): Promise<{ 
    updatedPoints: ClusteredPoint[], 
    updatedClusters: NamedAndSummarizedCluster[],
    mergeResult: ClusterMergeResult 
  }> {
    // Step 1: Analyze for potential merges
    const mergeAnalysis = await this.analyzeForPotentialMerges(namedClusters);
    
    if (!mergeAnalysis.shouldMerge || mergeAnalysis.clusterPairs.length === 0) {
      console.log('[ai-clustering-service.ts] No merges to perform');
      return {
        updatedPoints: clusteredPoints,
        updatedClusters: namedClusters,
        mergeResult: { mergesPerformed: 0, totalEmailsMoved: 0, mergeDetails: [] }
      };
    }

    // Create working copies
    const workingPoints = [...clusteredPoints];
    const workingClusters = [...namedClusters];
    const mergeDetails: ClusterMergeResult['mergeDetails'] = [];
    let totalEmailsMoved = 0;

    // Step 2: Execute each merge
    for (const mergePair of mergeAnalysis.clusterPairs) {
      const sourceCluster = workingClusters.find(c => c.id === mergePair.sourceClusterId);
      const targetCluster = workingClusters.find(c => c.id === mergePair.targetClusterId);

      if (!sourceCluster || !targetCluster) {
        console.warn(`[ai-clustering-service.ts] Skipping merge - cluster not found: ${mergePair.sourceClusterId} → ${mergePair.targetClusterId}`);
        continue;
      }

      // Get cluster items for analysis
      const sourceItems = workingPoints.filter(p => p.clusterId === sourceCluster.id);
      const targetItems = workingPoints.filter(p => p.clusterId === targetCluster.id);

      const sourceForAnalysis: ClusterForMergeAnalysis = {
        id: sourceCluster.id,
        name: sourceCluster.name,
        summary: sourceCluster.summary,
        size: sourceItems.length,
        items: sourceItems
      };

      const targetForAnalysis: ClusterForMergeAnalysis = {
        id: targetCluster.id,
        name: targetCluster.name,
        summary: targetCluster.summary,
        size: targetItems.length,
        items: targetItems
      };

      // Perform selective merge
      const selectiveResult = await this.performSelectiveMerge(sourceForAnalysis, targetForAnalysis);

      // Apply the merge results
      let emailsMoved = 0;
      for (const emailMove of selectiveResult.emailsToMove) {
        const pointIndex = workingPoints.findIndex(p => p.point.id === emailMove.emailId);
        if (pointIndex !== -1) {
          workingPoints[pointIndex].clusterId = emailMove.toCluster;
          emailsMoved++;
        }
      }

      // Update target cluster with new name/summary
      const targetIndex = workingClusters.findIndex(c => c.id === targetCluster.id);
      if (targetIndex !== -1 && selectiveResult.newClusterName) {
        workingClusters[targetIndex] = {
          ...workingClusters[targetIndex],
          name: selectiveResult.newClusterName,
          summary: selectiveResult.newClusterSummary || workingClusters[targetIndex].summary
        };
      }

      mergeDetails.push({
        sourceCluster: sourceCluster.id,
        targetCluster: targetCluster.id,
        emailsMoved,
        newName: selectiveResult.newClusterName,
        newSummary: selectiveResult.newClusterSummary,
        rationale: selectiveResult.rationale
      });

      totalEmailsMoved += emailsMoved;
    }

    const mergeResult: ClusterMergeResult = {
      mergesPerformed: mergeDetails.length,
      totalEmailsMoved,
      mergeDetails
    };

    console.log(`[ai-clustering-service.ts] Merge process complete: ${mergeResult.mergesPerformed} merges, ${mergeResult.totalEmailsMoved} emails moved`);

    return {
      updatedPoints: workingPoints,
      updatedClusters: workingClusters,
      mergeResult
    };
  }
} 