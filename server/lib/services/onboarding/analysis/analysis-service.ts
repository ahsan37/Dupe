import { ClusteringOpenAIService } from '../ai/clustering-openai-service';
import type { ClusteredPoint, EmbeddingPoint } from '@/lib/types/clustering';
import { NamedAndSummarizedCluster, OnboardingQuestion } from '@/lib/types/auto-onboarding';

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
      2048 
    );
    console.log(`[analysis-service.ts] Successfully named cluster: ${JSON.stringify(response)}`);
    return response.name;
  }

  async summarizeCluster(cluster: ClusteredPoint[]): Promise<string> {
    const systemPrompt = `
      You are an expert data analyst. Your task is to create a concise summary from a group of related emails.
      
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
      
      DO NOT uset the words "Emails", "Cluster", "Summary", or "Topic", or anything similiar in the summary.
      Respond with ONLY the topic summary, nothing else.
    `;

    // Smart selection of representative emails for better analysis
    const maxContentPreviews = this.calculateOptimalPreviewCount(cluster.length);
    const selectedEmails = this.selectRepresentativeEmails(cluster, maxContentPreviews);
    const subjects = this.extractUniqueSubjects(selectedEmails, 15);
    const contentPreviews = this.selectDiverseContent(selectedEmails);
    
    const userPrompt = `
      Based on these email subjects and content previews, write a summary for this cluster?
      
      Email Subjects:
      ${subjects.join('\n')}
      
      Content Previews:
      ${contentPreviews.join('\n\n---\n\n')}
    `;
    
    const response = await this.openai.generateStructuredResponse<{ summary: string }>(
      systemPrompt,
      `User Prompt: ${userPrompt}\n\nRespond in JSON format: {"summary": "Your proposed summary"}`,
      'gpt-4o',
      2048 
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
        3072 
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


  

  /**
   * Select representative emails from cluster using smart sampling
   */
  private selectRepresentativeEmails(cluster: ClusteredPoint[], maxEmails: number = 8): ClusteredPoint[] {
    // Filter out low-quality emails first
    const qualityEmails = cluster.filter(point => {
      const content = point.point.metadata.content;
      return content.length > 50 && // Minimum content length
             content.split(' ').length > 10 && // Minimum word count
             !content.toLowerCase().includes('unsubscribe'); // Filter out promotional emails
    });

    // Sort by confidence score (if available) or content length as proxy for importance
    const sortedEmails = qualityEmails.sort((a, b) => {
      const scoreA = a.confidence || a.point.metadata.content.length;
      const scoreB = b.confidence || b.point.metadata.content.length;
      return scoreB - scoreA;
    });

    // Use stratified sampling to ensure diversity
    return this.stratifiedSample(sortedEmails, maxEmails);
  }

  /**
   * Stratified sampling for email diversity
   */
  private stratifiedSample(emails: ClusteredPoint[], maxEmails: number): ClusteredPoint[] {
    if (emails.length <= maxEmails) return emails;
    
    // Divide cluster into buckets for diversity
    const step = Math.floor(emails.length / maxEmails);
    const selected: ClusteredPoint[] = [];
    
    for (let i = 0; i < maxEmails && i * step < emails.length; i++) {
      selected.push(emails[i * step]);
    }
    
    return selected;
  }

  /**
   * Extract unique subjects, removing duplicates and "Re:" variants
   */
  private extractUniqueSubjects(selectedEmails: ClusteredPoint[], maxSubjects: number = 10): string[] {
    const allSubjects = selectedEmails.flatMap(p => p.point.metadata.subjects);
    
    // Remove duplicates and "Re:" variants
    const uniqueSubjects = new Set<string>();
    const seenNormalized = new Set<string>();
    
    const normalizeSubject = (subject: string) => 
      subject.replace(/^(Re:|Fwd?:|RE:|FWD?:)\s*/i, '').trim().toLowerCase();
    
    for (const subject of allSubjects) {
      const normalized = normalizeSubject(subject);
      if (normalized.length > 3 && !seenNormalized.has(normalized)) {
        uniqueSubjects.add(subject); // Keep original formatting
        seenNormalized.add(normalized);
      }
    }
    
    return Array.from(uniqueSubjects).slice(0, maxSubjects);
  }

  /**
   * Calculate optimal number of content previews based on cluster size
   */
  private calculateOptimalPreviewCount(clusterSize: number): number {
    // Percentage-based scaling with reasonable bounds
    if (clusterSize <= 5) return clusterSize; // Small clusters: use all emails
    if (clusterSize <= 10) return Math.ceil(clusterSize * 0.8); // 80% for small-medium clusters
    if (clusterSize <= 25) return Math.ceil(clusterSize * 0.5); // 50% for medium clusters
    if (clusterSize <= 50) return Math.ceil(clusterSize * 0.3); // 30% for large clusters
    if (clusterSize <= 100) return Math.ceil(clusterSize * 0.2); // 20% for very large clusters
    
    // Cap at 25 for extremely large clusters to avoid overwhelming the AI
    return Math.min(25, Math.ceil(clusterSize * 0.15));
  }

  /**
   * Select diverse content previews for analysis (full content, no truncation)
   */
  private selectDiverseContent(selectedEmails: ClusteredPoint[]): string[] {
    return selectedEmails.map(p => p.point.metadata.content);
  }

  /**
   * Generate personalized onboarding questions based on user's clustered content
   */
  async generateOnboardingQuestions(
    clusters: NamedAndSummarizedCluster[],
    clusteredPoints: ClusteredPoint[]
  ): Promise<OnboardingQuestion[]> {
    if (clusters.length === 0) {
      return [];
    }

    console.log(`[analysis-service.ts] Generating onboarding questions for ${clusters.length} clusters`);

    // Calculate question strategy based on cluster count
    const questionStrategy = this.calculateQuestionStrategy(clusters);
    console.log(`[analysis-service.ts] Question strategy:`, questionStrategy);

    const allQuestions: OnboardingQuestion[] = [];

    // Generate questions for selected clusters
    for (const cluster of questionStrategy.selectedClusters) {
      try {
        const clusterPoints = clusteredPoints.filter(p => p.clusterId === cluster.id);
        const clusterQuestions = await this.generateClusterQuestions(
          cluster,
          clusterPoints,
          questionStrategy.questionsPerCluster
        );
        allQuestions.push(...clusterQuestions);
      } catch (error) {
        console.error(`[analysis-service.ts] Failed to generate questions for cluster ${cluster.id}:`, error);
      }
    }

    // Select best diverse set of questions
    const finalQuestions = this.selectBestQuestions(allQuestions, 8);
    console.log(`[analysis-service.ts] Generated ${finalQuestions.length} final questions`);

    return finalQuestions;
  }

  /**
   * Calculate question allocation strategy based on number of clusters
   */
  private calculateQuestionStrategy(clusters: NamedAndSummarizedCluster[]) {
    const clusterCount = clusters.length;
    
    // Sort clusters by size (largest first)
    const sortedClusters = [...clusters].sort((a, b) => b.itemIds.length - a.itemIds.length);

    if (clusterCount === 1) {
      return {
        selectedClusters: sortedClusters,
        questionsPerCluster: 6 // Generate more questions from the single cluster
      };
    } else if (clusterCount <= 3) {
      return {
        selectedClusters: sortedClusters,
        questionsPerCluster: 2 // 2-3 questions per cluster
      };
    } else if (clusterCount <= 8) {
      return {
        selectedClusters: sortedClusters,
        questionsPerCluster: 1 // 1 question per cluster, up to 8
      };
    } else {
      // More than 8 clusters - select top 8 largest clusters
      return {
        selectedClusters: sortedClusters.slice(0, 8),
        questionsPerCluster: 1
      };
    }
  }

  /**
   * Generate questions for a specific cluster
   */
  private async generateClusterQuestions(
    cluster: NamedAndSummarizedCluster,
    clusterPoints: ClusteredPoint[],
    questionCount: number
  ): Promise<OnboardingQuestion[]> {
    const systemPrompt = `
      You are an expert at creating personalized questions that demonstrate the power of an AI knowledge assistant called "Dupe".
      
      Dupe is an AI-native collaboration platform that creates a digital duplicate of a knowledge worker. It ingests their work from tools like Gmail, Slack, Google Drive, etc., and makes that knowledge searchable and shareable.
      
      Your task is to generate ${questionCount} specific, actionable questions that a colleague might realistically ask this person's Dupe about their work in this area.
      
      QUESTION REQUIREMENTS:
      - Be specific and reference actual processes, tools, or concepts from the content
      - Sound like real questions a colleague would ask
      - Demonstrate different query patterns (process, decision, context, expertise)
      - Be actionable and practical
      - Avoid generic questions
      
      QUESTION TYPES TO INCLUDE:
      - Process: "How do you typically handle [specific process]?"
      - Decision: "What was your approach to [specific situation]?"
      - Context: "What did you decide about [topic] in [context]?"
      - Tool/Method: "What tools do you use for [specific workflow]?"
      - Expertise: "How do you analyze [domain-specific concept]?"
      
      Respond with a JSON object containing an array of questions in this format:
      {
        "questions": [
          {
            "question": "Specific question text",
            "questionType": "process|decision|tool|context|expertise",
            "confidence": 0.8
          }
        ]
      }
    `;

    // Get representative content for this cluster
    const selectedEmails = this.selectRepresentativeEmails(clusterPoints, Math.min(6, clusterPoints.length));
    const subjects = this.extractUniqueSubjects(selectedEmails, 10);
    const contentPreviews = this.selectDiverseContent(selectedEmails).slice(0, 3); // Limit for question generation

    const userPrompt = `
      Generate ${questionCount} personalized questions for this knowledge area:
      
      CLUSTER: "${cluster.name}"
      SUMMARY: "${cluster.summary}"
      
      EMAIL SUBJECTS:
      ${subjects.join('\n')}
      
      CONTENT SAMPLES:
      ${contentPreviews.join('\n\n---\n\n')}
      
      Generate ${questionCount} specific questions that colleagues might ask this person's Dupe.
      
      Return a JSON object with a "questions" array containing exactly ${questionCount} question objects.
    `;

    try {
      const response = await this.openai.generateStructuredResponse<{ questions: { question: string; questionType: string; confidence: number }[] }>(
        systemPrompt,
        userPrompt,
        'gpt-4o',
        3072
      );

      console.log(`[analysis-service.ts] Raw response for cluster ${cluster.id}:`, JSON.stringify(response, null, 2));

      // Extract questions from the expected format
      const questions = response.questions;
      
      if (!Array.isArray(questions) || questions.length === 0) {
        console.warn(`[analysis-service.ts] No valid questions found for cluster ${cluster.id}. Response:`, response);
        return [];
      }

      return questions.map((q, index) => ({
        id: `${cluster.id}_${index}`,
        question: q.question || `Question ${index + 1}`,
        clusterId: cluster.id,
        clusterName: cluster.name,
        questionType: (q.questionType as OnboardingQuestion['questionType']) || 'expertise',
        confidence: q.confidence || 0.5
      }));
    } catch (error) {
      console.error(`[analysis-service.ts] Failed to generate questions for cluster ${cluster.id}:`, error);
      return [];
    }
  }

  /**
   * Select the best diverse set of questions
   */
  private selectBestQuestions(allQuestions: OnboardingQuestion[], maxQuestions: number): OnboardingQuestion[] {
    if (allQuestions.length <= maxQuestions) {
      return allQuestions;
    }

    // Sort by confidence score (highest first)
    const sortedQuestions = [...allQuestions].sort((a, b) => b.confidence - a.confidence);

    // Ensure diversity across question types and clusters
    const selectedQuestions: OnboardingQuestion[] = [];
    const usedTypes = new Set<string>();
    const usedClusters = new Set<number>();

    // First pass: pick one high-confidence question from each cluster/type combo
    for (const question of sortedQuestions) {
      if (selectedQuestions.length >= maxQuestions) break;
      
      const typeKey = `${question.clusterId}_${question.questionType}`;
      if (!usedTypes.has(typeKey)) {
        selectedQuestions.push(question);
        usedTypes.add(typeKey);
        usedClusters.add(question.clusterId);
      }
    }

    // Second pass: fill remaining spots with highest confidence questions
    for (const question of sortedQuestions) {
      if (selectedQuestions.length >= maxQuestions) break;
      
      if (!selectedQuestions.some(q => q.id === question.id)) {
        selectedQuestions.push(question);
      }
    }

    return selectedQuestions.slice(0, maxQuestions);
  }
} 