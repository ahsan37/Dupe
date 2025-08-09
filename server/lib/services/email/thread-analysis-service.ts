/**
 * Email Thread Analysis Service
 * 
 * Purpose: Analyze Gmail threads to determine:
 * 1. Business relevance (should it be included in user's Dupe?)
 * 2. Sensitivity level (contains personal/confidential information?)
 * 3. Knowledge base categorization (which KB does it belong to?)
 * 
 * This service uses LLM-powered analysis with structured prompts
 * for each analysis step, providing detailed reasoning and scores.
 */

import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { openaiService } from '@/lib/services/openai-service';

export interface ThreadData {
  threadId: string;
  subject: string;
  participants: string[];
  emails: Array<{
    id: string;
    from: string;
    to: string;
    date: string;
    subject: string;
    text: string;
    snippet: string;
    isSent: boolean;
  }>;
  lastEmailDate: string;
}

export interface KnowledgeBaseInfo {
  id: string;
  name: string;
  description?: string;
}

export interface RelevanceAnalysis {
  isRelevant: boolean;
  score: number; // 0.0 to 1.0
  reasoning: string;
}

export interface SensitivityAnalysis {
  isSensitive: boolean;
  score: number; // 0.0 to 1.0
  reasoning: string;
  sensitivityTypes?: string[]; // e.g., ['financial', 'personal', 'confidential']
}

export interface KnowledgeBaseMatch {
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  matchScore: number; // 0.0 to 1.0
  reasoning: string;
}

export interface KnowledgeBaseCategorization {
  matches: KnowledgeBaseMatch[];
  reasoning: string;
  noMatchReason?: string;
}

export interface ThreadAnalysisResult {
  relevance: RelevanceAnalysis;
  sensitivity: SensitivityAnalysis;
  knowledgeBaseCategorization: KnowledgeBaseCategorization;
  analysisId: string;
}

export class ThreadAnalysisService {
  private admin = createSupabaseAdminClient();

  /**
   * Main entry point: Analyze a complete Gmail thread
   */
  async analyzeThread(
    userId: string,
    threadData: ThreadData
  ): Promise<ThreadAnalysisResult> {
    console.log(`[Thread Analysis] Starting analysis for thread ${threadData.threadId}`);
    
    try {
      // Step 1: Prepare thread content for analysis
      const threadContent = this.formatThreadForAnalysis(threadData);
      
      // Step 2: Create or update analysis record in database
      const analysisId = await this.createAnalysisRecord(
        userId,
        threadData,
        threadContent
      );

      // Step 3: Get user's knowledge bases for categorization
      const userKnowledgeBases = await this.getUserKnowledgeBases(userId);
      console.log(`[Thread Analysis] Found ${userKnowledgeBases.length} owned knowledge bases for user`);

      // Step 4: Run parallel analysis (relevance + sensitivity)
      const [relevanceAnalysis, sensitivityAnalysis] = await Promise.all([
        this.analyzeRelevance(threadContent, threadData),
        this.analyzeSensitivity(threadContent, threadData)
      ]);

      // Step 5: Knowledge base categorization (only if relevant)
      let kbCategorization: KnowledgeBaseCategorization;
      if (relevanceAnalysis.isRelevant && userKnowledgeBases.length > 0) {
        kbCategorization = await this.categorizeToKnowledgeBases(
          threadContent,
          threadData,
          userKnowledgeBases
        );
      } else {
        kbCategorization = {
          matches: [],
          reasoning: relevanceAnalysis.isRelevant 
            ? "No owned knowledge bases available for categorization"
            : "Thread not relevant for business purposes",
          noMatchReason: !relevanceAnalysis.isRelevant 
            ? "Thread marked as not relevant"
            : "No owned knowledge bases found"
        };
      }

      // Step 6: Store results in database
      await this.updateAnalysisResults(
        analysisId,
        relevanceAnalysis,
        sensitivityAnalysis,
        kbCategorization
      );

      console.log(`[Thread Analysis] Completed analysis for thread ${threadData.threadId}:`, {
        relevant: relevanceAnalysis.isRelevant,
        sensitive: sensitivityAnalysis.isSensitive,
        kbMatches: kbCategorization.matches.length
      });

      return {
        relevance: relevanceAnalysis,
        sensitivity: sensitivityAnalysis,
        knowledgeBaseCategorization: kbCategorization,
        analysisId
      };

    } catch (error) {
      console.error(`[Thread Analysis] Failed to analyze thread ${threadData.threadId}:`, error);
      
      // Try to mark as failed in database if we have an analysisId
      try {
        const analysisId = await this.createAnalysisRecord(
          userId,
          threadData,
          this.formatThreadForAnalysis(threadData)
        );
        await this.markAnalysisFailed(
          analysisId,
          error instanceof Error ? error.message : 'Unknown error'
        );
      } catch (dbError) {
        console.error('[Thread Analysis] Failed to mark analysis as failed:', dbError);
      }

      throw error;
    }
  }

  /**
   * Format thread data into a structured text for LLM analysis
   */
  private formatThreadForAnalysis(threadData: ThreadData): string {
    const { subject, participants, emails } = threadData;
    
    let content = `Email Thread Analysis\n`;
    content += `======================\n\n`;
    content += `Subject: ${subject}\n`;
    content += `Participants: ${participants.join(', ')}\n`;
    content += `Total Messages: ${emails.length}\n`;
    content += `Thread Date Range: ${emails[0]?.date} to ${threadData.lastEmailDate}\n\n`;
    
    content += `Messages:\n`;
    content += `---------\n\n`;
    
    emails.forEach((email, index) => {
      content += `Message ${index + 1} ${email.isSent ? '(SENT BY USER)' : '(RECEIVED)'}:\n`;
      content += `From: ${email.from}\n`;
      content += `To: ${email.to}\n`;
      content += `Date: ${email.date}\n`;
      content += `Subject: ${email.subject}\n\n`;
      content += `Content:\n${email.text}\n\n`;
      content += `${'='.repeat(50)}\n\n`;
    });

    return content;
  }

  /**
   * Analyze thread relevance for business purposes
   */
  private async analyzeRelevance(
    threadContent: string,
    threadData: ThreadData
  ): Promise<RelevanceAnalysis> {
    const systemPrompt = `You are an AI assistant that analyzes email threads to determine if they are relevant for business/professional knowledge management.

Your task is to evaluate if an email thread should be included in a user's professional knowledge base.

ANALYSIS CRITERIA:
1. Business/Professional Content: Work discussions, project updates, client communications, industry insights
2. Knowledge Value: Information that could be useful for future reference or decision-making
3. Learning Opportunities: Technical discussions, problem-solving conversations, expertise sharing
4. Relationship Building: Professional networking, partnership discussions, vendor communications

EXCLUDE:
1. Pure personal conversations (family, friends, personal plans)
2. Spam, promotional emails, newsletters (unless highly relevant)
3. Administrative/system emails (password resets, confirmations)
4. Very brief exchanges with no substantive content
5. Social media notifications, calendar invites without content
6. Just a question with no answer

SCORING SCALE (0.0 to 1.0):
- 0.0-0.2: Clearly personal/irrelevant (family chat, spam)
- 0.3-0.4: Mostly personal but some work mention
- 0.5-0.6: Mixed personal/business or unclear
- 0.7-0.8: Mostly business with some personal elements
- 0.9-1.0: Clearly business/professional content

IMPORTANT: Consider the thread as a whole, not just individual messages. Even if it starts personal, substantive business content makes it relevant.

Return a JSON object with this exact structure:
{
  "isRelevant": boolean,
  "score": number,
  "reasoning": "Detailed explanation of why this thread is/isn't relevant for business knowledge management"
}`;

    const userPrompt = `Please analyze this email thread for business relevance:

${threadContent}

Based on the analysis criteria, determine if this thread should be included in the user's professional knowledge base.`;

    interface RelevanceResponse {
      isRelevant: boolean;
      score: number;
      reasoning: string;
    }

    try {
      const response = await openaiService.generateStructuredResponse<RelevanceResponse>(
        systemPrompt,
        userPrompt,
        'gpt-4o',
        1000
      );

      // Validate and clamp score
      const score = Math.max(0, Math.min(1, response.score));
      
      return {
        isRelevant: response.isRelevant,
        score: score,
        reasoning: response.reasoning
      };
    } catch (error) {
      console.error('[Thread Analysis] Relevance analysis failed:', error);
      throw new Error(`Relevance analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Analyze thread for sensitive/personal information
   */
  private async analyzeSensitivity(
    threadContent: string,
    threadData: ThreadData
  ): Promise<SensitivityAnalysis> {
    const systemPrompt = `You are an AI assistant that analyzes email threads to identify sensitive or personal information that might require special handling.

Your task is to determine if an email thread contains information that should be flagged as sensitive before adding to a knowledge base.

SENSITIVITY INDICATORS:
1. Personal Information: SSN, addresses, phone numbers, personal details
2. Financial Information: Bank accounts, credit cards, salaries, financial plans
3. Health Information: Medical records, health conditions, insurance details
4. Legal/Confidential: Legal advice, NDAs, confidential business info
5. Authentication: Passwords, API keys, access codes
6. Private Communications: Personal relationships, family matters, private opinions
7. Human Resources: Performance reviews, disciplinary actions, hiring decisions

CONSIDER CONTEXT:
- Business financial discussions (budgets, revenue) vs personal finance
- Work addresses vs home addresses  
- Professional contact info vs private contact info
- Public information vs confidential details

SCORING SCALE (0.0 to 1.0):
- 0.0-0.2: No sensitive information (general business discussion)
- 0.3-0.4: Minor sensitivity (work contact info, general business)
- 0.5-0.6: Moderate sensitivity (some personal elements mixed with business)
- 0.7-0.8: High sensitivity (confidential business, personal info)
- 0.9-1.0: Very high sensitivity (financial details, private info, authentication)

Return a JSON object with this exact structure:
{
  "isSensitive": boolean,
  "score": number,
  "reasoning": "Detailed explanation of what makes this thread sensitive or not",
  "sensitivityTypes": ["array", "of", "sensitivity", "categories", "found"]
}`;

    const userPrompt = `Please analyze this email thread for sensitive information:

${threadContent}

Identify any sensitive information that might require special handling before adding to a knowledge base.`;

    interface SensitivityResponse {
      isSensitive: boolean;
      score: number;
      reasoning: string;
      sensitivityTypes: string[];
    }

    try {
      const response = await openaiService.generateStructuredResponse<SensitivityResponse>(
        systemPrompt,
        userPrompt,
        'gpt-4o',
        1000
      );

      // Validate and clamp score
      const score = Math.max(0, Math.min(1, response.score));
      
      return {
        isSensitive: response.isSensitive,
        score: score,
        reasoning: response.reasoning,
        sensitivityTypes: response.sensitivityTypes || []
      };
    } catch (error) {
      console.error('[Thread Analysis] Sensitivity analysis failed:', error);
      throw new Error(`Sensitivity analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Categorize thread into user's knowledge bases
   */
  private async categorizeToKnowledgeBases(
    threadContent: string,
    threadData: ThreadData,
    knowledgeBases: KnowledgeBaseInfo[]
  ): Promise<KnowledgeBaseCategorization> {
    const kbDescriptions = knowledgeBases.map(kb => 
      `- ${kb.name} (ID: ${kb.id}): ${kb.description || 'No description available'}`
    ).join('\n');

    const systemPrompt = `You are an AI assistant that categorizes email threads into appropriate knowledge bases.

Your task is to determine which knowledge base(s) best fit the content and context of an email thread.

CATEGORIZATION GUIDELINES:
1. Content Matching: Look for topical overlap with KB names/descriptions
2. Project/Team Alignment: Match team names, project codes, or department references
3. Subject Matter: Technical topics, business areas, client names
4. Contextual Clues: Email domains, participant roles, mentioned tools/systems

SCORING METHODOLOGY (0.0 to 1.0):
- 0.0-0.2: No relevant connection
- 0.3-0.4: Weak connection (tangential mention)
- 0.5-0.6: Moderate connection (some relevant content)
- 0.7-0.8: Strong connection (clearly relevant)
- 0.9-1.0: Perfect match (exact fit for KB topic)

IMPORTANT NOTES:
- A thread can match multiple KBs if content spans multiple areas
- Only suggest matches with score >= 0.5
- If no good matches exist, explain why in noMatchReason
- Consider the user's role and typical communication patterns

Return a JSON object with this exact structure:
{
  "matches": [
    {
      "knowledgeBaseId": "kb-id",
      "knowledgeBaseName": "KB Name",
      "matchScore": 0.85,
      "reasoning": "Explanation of why this KB matches"
    }
  ],
  "reasoning": "Overall reasoning for the categorization decisions",
  "noMatchReason": "If no matches, explain why (otherwise null)"
}`;

    const userPrompt = `Please categorize this email thread into the most appropriate knowledge base(s):

EMAIL THREAD:
${threadContent}

USER'S OWNED KNOWLEDGE BASES (only KBs the user owns and can add content to):
${kbDescriptions}

Determine which knowledge base(s) best fit this thread's content and provide detailed reasoning.`;

    interface KBCategorizationResponse {
      matches: Array<{
        knowledgeBaseId: string;
        knowledgeBaseName: string;
        matchScore: number;
        reasoning: string;
      }>;
      reasoning: string;
      noMatchReason?: string;
    }

    try {
      const response = await openaiService.generateStructuredResponse<KBCategorizationResponse>(
        systemPrompt,
        userPrompt,
        'gpt-4o',
        1500
      );

      // Validate and filter matches
      const validMatches = (response.matches || [])
        .filter(match => match.matchScore >= 0.5) // Only include decent matches
        .map(match => ({
          ...match,
          matchScore: Math.max(0, Math.min(1, match.matchScore)) // Clamp score
        }))
        .sort((a, b) => b.matchScore - a.matchScore); // Sort by score descending

      return {
        matches: validMatches,
        reasoning: response.reasoning,
        noMatchReason: validMatches.length === 0 ? 
          (response.noMatchReason || "No knowledge bases found with sufficient relevance (score >= 0.5)") : 
          undefined
      };
    } catch (error) {
      console.error('[Thread Analysis] KB categorization failed:', error);
      throw new Error(`Knowledge base categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get user's owned knowledge bases for categorization
   * Only returns KBs the user owns (not shared ones) since they can only add content to their own KBs
   */
  private async getUserKnowledgeBases(userId: string): Promise<KnowledgeBaseInfo[]> {
    try {
      const { data: knowledgeBases, error } = await this.admin.rpc('get_user_owned_knowledge_bases', {
        p_user_id: userId
      });

      if (error) {
        console.error('[Thread Analysis] Failed to get user owned knowledge bases:', error);
        return [];
      }

      return (knowledgeBases || []).map((kb: any) => ({
        id: kb.id,
        name: kb.name,
        description: `${kb.name} knowledge base` // Simple description for now
      }));
    } catch (error) {
      console.error('[Thread Analysis] Error fetching owned knowledge bases:', error);
      return [];
    }
  }

  /**
   * Create analysis record in database
   */
  private async createAnalysisRecord(
    userId: string,
    threadData: ThreadData,
    threadContent: string
  ): Promise<string> {
    const { data: analysisId, error } = await this.admin.rpc('upsert_gmail_thread_analysis', {
      p_user_id: userId,
      p_thread_id: threadData.threadId,
      p_thread_content: threadContent,
      p_thread_subject: threadData.subject,
      p_thread_participants: threadData.participants,
      p_message_count: threadData.emails.length
    });

    if (error) {
      throw new Error(`Failed to create analysis record: ${error.message}`);
    }

    // Also store structured participants as JSON (best-effort)
    try {
      // Convert "Name <email>" strings to objects { name, email }
      const participantsJson = (threadData.participants || []).map(p => {
        const match = p.match(/^(.*)<([^>]+)>/);
        if (match) {
          return { name: match[1].trim().replace(/\"/g, ''), email: match[2].trim() };
        }
        return { name: null, email: p };
      });

      await this.admin
        .from('gmail_thread_analysis')
        .update({ participants_json: participantsJson })
        .eq('id', analysisId);
    } catch (e) {
      console.warn('[Thread Analysis] Failed to update participants_json:', e);
    }

    return analysisId;
  }

  /**
   * Update analysis results in database
   */
  private async updateAnalysisResults(
    analysisId: string,
    relevance: RelevanceAnalysis,
    sensitivity: SensitivityAnalysis,
    kbCategorization: KnowledgeBaseCategorization
  ): Promise<void> {
    const { error } = await this.admin.rpc('update_gmail_thread_analysis_results', {
      p_analysis_id: analysisId,
      p_is_relevant: relevance.isRelevant,
      p_relevance_score: relevance.score,
      p_relevance_reasoning: relevance.reasoning,
      p_is_sensitive: sensitivity.isSensitive,
      p_sensitivity_score: sensitivity.score,
      p_sensitivity_reasoning: sensitivity.reasoning,
      p_matching_knowledge_bases: JSON.stringify(kbCategorization.matches),
      p_kb_categorization_reasoning: kbCategorization.reasoning
    });

    if (error) {
      throw new Error(`Failed to update analysis results: ${error.message}`);
    }
  }

  /**
   * Mark analysis as failed
   */
  private async markAnalysisFailed(analysisId: string, errorMessage: string): Promise<void> {
    await this.admin.rpc('mark_gmail_thread_analysis_failed', {
      p_analysis_id: analysisId,
      p_error_message: errorMessage
    });
  }

  /**
   * Get analysis results for a user
   */
  async getUserThreadAnalyses(userId: string, relevantOnly: boolean = false): Promise<any[]> {
    const { data: analyses, error } = await this.admin.rpc('get_user_gmail_thread_analyses', {
      p_user_id: userId,
      p_relevant_only: relevantOnly
    });

    if (error) {
      throw new Error(`Failed to get user thread analyses: ${error.message}`);
    }

    return analyses || [];
  }
}

// Export singleton instance
export const threadAnalysisService = new ThreadAnalysisService(); 