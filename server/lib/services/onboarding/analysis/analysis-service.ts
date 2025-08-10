import { ClusteringOpenAIService } from '../ai/clustering-openai-service';
import type { ClusteredPoint, EmbeddingPoint } from '@/lib/types/clustering';
import { NamedAndSummarizedCluster } from '@/lib/types/auto-onboarding';

interface ReclassificationResult {
  shouldReclassify: boolean;
  targetClusterId?: number;
  reason: string;
}

export class AnalysisService {
  private openai: ClusteringOpenAIService;

  constructor() {
    this.openai = new ClusteringOpenAIService();
  }

  async nameCluster(cluster: ClusteredPoint[]): Promise<string> {
    const systemPrompt = `
      You are an expert data analyst. Your task is to provide a short, descriptive name for a cluster of email threads that represents a users area of expertise.
      The name should be detailed and capture the core theme of the content. It should be 4-7 words long.
      You will receive both email subjects and content previews to understand the topic.
      Respond with ONLY the name, and nothing else.
    `;

    // Extract subjects and content previews
    const subjects = cluster.slice(0, 20).flatMap(p => p.point.metadata.subjects);
    const contentPreviews = cluster.slice(0, 10).map(p => p.point.metadata.content);

    const userPrompt = `
      Based on these email subjects and content previews, what is a descriptive name for this cluster?
      
      Email Subjects:
      ${subjects.join('\n')}
      
      Content Previews:
      ${contentPreviews.join('\n\n---\n\n')}
    `;

    const response = await this.openai.generateStructuredResponse<{ name: string }>(
      systemPrompt,
      `User Prompt: ${userPrompt}\n\nRespond in JSON format: {"name": "Your proposed name"}`,
      'gpt-4o',
      2048 // Higher limit for naming
    );
    console.log(`[analysis-service.ts] Successfully named cluster: ${JSON.stringify(response)}`);
    return response.name;
  }

  async summarizeCluster(cluster: ClusteredPoint[]): Promise<string> {
    const systemPrompt = `
      You are an expert data analyst. Your task is to create a concise topic summary from a group of related emails.
      
      WRITING STYLE:
      - Write as a topic summary, not as a sentence about what "the emails discuss"
      - Start with key nouns/topics, not phrases like "The emails cover" or "This involves"
      - Be information-dense and specific
      - Use 2-3 sentences maximum
      
      AVOID these patterns and words:
      - "The emails discuss..."
      - "This cluster covers..."  
      - "The content focuses on..."
      - "These messages involve..."
      - "summary" or similar words
      - "emails" or similar words
      - "clusters" or similar words
      
      GOOD PATTERNS:
      - Use specific terminology from the domain
      - Include key entities, processes, or focus areas mentioned
      
      Respond with ONLY the topic summary, nothing else.
    `;

    // Extract subjects and content previews
    const subjects = cluster.slice(0, 15).flatMap(p => p.point.metadata.subjects);
    const contentPreviews = cluster.slice(0, 8).map(p => p.point.metadata.content);
    
    const userPrompt = `
      Based on these email subjects and content previews, what is a one-sentence summary for this cluster?
      
      Email Subjects:
      ${subjects.join('\n')}
      
      Content Previews:
      ${contentPreviews.join('\n\n---\n\n')}
    `;
    
    const response = await this.openai.generateStructuredResponse<{ summary: string }>(
      systemPrompt,
      `User Prompt: ${userPrompt}\n\nRespond in JSON format: {"summary": "Your proposed summary"}`,
      'gpt-4o',
      2048 // Higher limit for summarization
    );
    return response.summary;
  }

  async reclassifyNoisePoint(
    noisePoint: EmbeddingPoint,
    namedClusters: NamedAndSummarizedCluster[]
  ): Promise<ReclassificationResult> {
    const systemPrompt = `
      You are an expert data analyst. Your task is to determine if a 'noise' email actually belongs in one of the existing, named and summarized clusters.
      The user will provide the full text of the noise email and a list of the clusters with their names and summaries.
      
      You MUST respond in a valid JSON object with the following structure:
      {
        "shouldReclassify": true or false,
        "targetClusterId": The integer ID of the cluster it belongs to (or null if it doesn't belong),
        "reason": "A brief explanation for your decision."
      }
    `;

    const userPrompt = `
      Here is the full text of a noise email:
      --- NOISE EMAIL START ---
      ${noisePoint.metadata.content}
      --- NOISE EMAIL END ---

      And here are the existing clusters with their summaries:
      ${JSON.stringify(namedClusters, null, 2)}

      Does this email belong in any of these clusters? Provide your analysis in the specified JSON format.
    `;
    
    try {
      const result = await this.openai.generateStructuredResponse<ReclassificationResult>(
        systemPrompt,
        userPrompt,
        'gpt-4o',
        3072 // Higher limit for reclassification analysis
      );
      

      
      return result;
    } catch (error) {
      console.error(`[analysis-service.ts] Error reclassifying ${noisePoint.id}:`, error);
      return {
        shouldReclassify: false,
        reason: `Error during reclassification: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }
} 