/**
 * OpenAI Service
 * 
 * Purpose: Generate intelligent responses from Pinecone search results
 * - Use OpenAI's GPT models to process retrieved context
 * - Create well-structured, accurate responses
 * - Handle token counting and cost estimation
 */

import OpenAI from 'openai/index.mjs';
import type { Citation } from '@/lib/types/pinecone';
import { getDupeDisplayNames } from '@/lib/services/supabase';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

interface OpenAIConfig {
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

interface GenerateResponseResult {
  answer: string;
  tokensUsed: number;
  model: string;
  generationTime: number;
}

interface StreamChunk {
  type: 'chunk' | 'complete' | 'error';
  content?: string;
  error?: string;
  metadata?: {
    tokens_used: number;
    generation_time_ms: number;
    ai_model: string;
  };
}

export class OpenAIService {
  private client: OpenAI;
  private config: OpenAIConfig;

  constructor(config?: Partial<OpenAIConfig>) {
    this.config = {
      apiKey: process.env.OPENAI_API_KEY || '',
      model: config?.model || 'gpt-4o',
      temperature: config?.temperature || 0.3,
      maxTokens: config?.maxTokens || 4096 // Increased default for modern models
    };

    if (!this.config.apiKey) {
      throw new Error('OpenAI API key is required. Set OPENAI_API_KEY environment variable.');
    }

    this.client = new OpenAI({
      apiKey: this.config.apiKey,
    });
  }

  /**
   * Clean dupe name by removing "Dupe" from the end
   */
  private cleanDupeName(dupeName?: string): string {
    if (!dupeName) return 'the dupe';
    
    // Remove "Dupe" from the end if it exists (case insensitive)
    const cleaned = dupeName.replace(/\s+Dupe$/i, '').trim();
    return cleaned || 'the dupe';
  }

  /**
   * Get dupe names efficiently for citations
   * This creates a map of dupeId -> display name for fast lookup
   */
  private async getDupeNamesForCitations(citations: Citation[], dupeNameMap?: Map<string, string>): Promise<Map<string, string>> {
    // If a map is provided, use it directly. This is the most efficient path.
    if (dupeNameMap) {
      console.log('[OpenAI Service] Using pre-fetched dupe name map.');
      return dupeNameMap;
    }

    // --- Fallback Path (should not be used in normal streaming flow) ---
    console.warn('[OpenAI Service] No dupeNameMap provided. Falling back to fetching from Supabase.');
    const dupeIds = new Set<string>();
    
    citations.forEach(citation => {
      if (citation.source?.dupeId) {
        dupeIds.add(citation.source.dupeId);
      }
    });

    if (dupeIds.size === 0) {
      return new Map();
    }

    try {
      const supabaseClient = createSupabaseAdminClient();
      const fetchedMap = await getDupeDisplayNames(Array.from(dupeIds), supabaseClient);
      
      console.log(`[OpenAI Service] Retrieved ${fetchedMap.size} dupe names via fallback.`);
      return fetchedMap;
      
    } catch (error) {
      console.error('[OpenAI Service] Fallback fetch failed. Using generated names.', error);
      
      const fallbackMap = new Map<string, string>();
      dupeIds.forEach(dupeId => {
        const shortId = dupeId.split('-')[0];
        fallbackMap.set(dupeId, `User ${shortId}`);
      });
      
      return fallbackMap;
    }
  }

  /**
   * Generate response from question and citations using OpenAI
   */
  async generateResponseFromCitations(
    question: string, 
    citations: Citation[],
    options?: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
      useStreaming?: boolean;
      dupeName?: string;
    },
    dupeNameMap?: Map<string, string>
  ): Promise<GenerateResponseResult> {
    const startTime = Date.now();

    if (citations.length === 0) {
      const cleanedDupeName = this.cleanDupeName(options?.dupeName);
      return {
        answer: `${cleanedDupeName} doesn't have any relevant information to answer this question. Try adding more content or rephrasing your question.`,
        tokensUsed: 0,
        model: this.config.model,
        generationTime: Date.now() - startTime
      };
    }

    const optimizedCitations = citations
      .slice(0, 6) // Limit to top 6 citations for speed
      .map(citation => ({
        ...citation,
        text: citation.text // Keep full text without truncation
      }));

    console.log(`Processing ${optimizedCitations.length} citations (from ${citations.length} total) for OpenAI`);

    const { contextString: context } = await this.formatCitationsAsContext(optimizedCitations, dupeNameMap);
    
    const cleanedDupeName = this.cleanDupeName(options?.dupeName);
    
    const personaPreamble = options?.dupeName
      ? `You are an AI assistant for ${cleanedDupeName}. When answering, speak on their behalf.`
      : `You are an AI assistant that answers questions based on provided context from knowledge bases.`;

    const systemPrompt = `${personaPreamble}

CRITICAL REQUIREMENT: Every single response MUST begin with "${cleanedDupeName} says" or reference ${cleanedDupeName} in the opening phrase.

Guidelines:
- Answer the question using ONLY the information provided in the context.
- Be accurate and specific in your responses.
- If the context doesn't contain enough information, still reference ${cleanedDupeName}: "${cleanedDupeName} doesn't have specific information about this topic."
- Use a clear, helpful tone and write like you're sending a text message.
- MANDATORY FORMAT: Start every response with one of these patterns:
  • "${cleanedDupeName} says [your answer]..."
  • "${cleanedDupeName} mentions that [your answer]..."
  • "According to ${cleanedDupeName}, [your answer]..."
  • "${cleanedDupeName} explains that [your answer]..."
- Never use generic phrases like "Based on the provided context" or "The information shows"
- If multiple sources provide different information, acknowledge this while referencing ${cleanedDupeName}
- IMPORTANT: Include citation numbers in square brackets [1], [2], [3] that correspond to the source numbers below
- Example format: "${cleanedDupeName} says the research shows AI improves efficiency [1] and users prefer automated systems [2]."

Context from knowledge bases:
${context}`;

    console.log("Constructed OpenAI System Prompt:", systemPrompt);

    const userPrompt = `Question: ${question}

Please provide a comprehensive answer based on the context provided above.`;

    console.log('\n🔍 === OPENAI REQUEST DETAILS (NON-STREAMING) ===');
    console.log('📝 Question:', question);
    console.log('🤖 Model:', options?.model || this.config.model);
    console.log('🌡️ Temperature:', options?.temperature || 0.5);
    console.log('📊 Max Tokens:', Math.min(options?.maxTokens || this.config.maxTokens, 500));
    console.log('👤 Dupe Name:', options?.dupeName || 'Not specified');
    console.log('🧹 Cleaned Dupe Name:', cleanedDupeName);
    console.log('📚 Citations Count:', optimizedCitations.length);
    
    const finalDupeNameMap = await this.getDupeNamesForCitations(optimizedCitations, dupeNameMap);
    
    console.log('\n📖 Citations being sent to OpenAI:');
    optimizedCitations.forEach((citation, index) => {
      const dupeId = citation.source?.dupeId;
      const dupeName = dupeId ? finalDupeNameMap.get(dupeId) || 'Unknown User' : 'Unknown User';
      
      console.log(`\n[${index + 1}] Citation ${index + 1}:`);
      console.log('  Dupe ID:', dupeId || 'Unknown');
      console.log('  Dupe Name:', dupeName);
      console.log('  KB ID:', citation.source?.kbId || 'Unknown');
      console.log('  Text Preview:', citation.text.substring(0, 200) + (citation.text.length > 200 ? '...' : ''));
    });

    // Log the full prompts being sent to OpenAI
    console.log('\n💬 System Prompt:');
    console.log('='.repeat(50));
    console.log(systemPrompt);
    console.log('='.repeat(50));
    
    console.log('\n❓ User Prompt:');
    console.log('='.repeat(50));
    console.log(userPrompt);
    console.log('='.repeat(50));

    // Log the exact messages array being sent to OpenAI
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];
    
    console.log('\n📤 Full OpenAI Request:');
    console.log('='.repeat(50));
    console.log(JSON.stringify({
      model: options?.model || this.config.model,
      messages: messages,
      temperature: options?.temperature || 0.5,
      max_tokens: Math.min(options?.maxTokens || this.config.maxTokens, 500),
      stream: true,
      stream_options: { include_usage: true }
    }, null, 2));
    console.log('='.repeat(50));
    console.log('🔍 === END OPENAI REQUEST DETAILS (NON-STREAMING) ===\n');

    try {
      // Use optimized settings for faster responses
      const stream = await this.client.chat.completions.create({
        model: options?.model || this.config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: options?.temperature || 0.5, // Lower temperature for faster, more focused responses
        max_tokens: Math.min(options?.maxTokens || this.config.maxTokens, 500), // Cap tokens for speed
        stream: true,
        stream_options: { include_usage: true }
      });

      let answer = '';
      let tokensUsed = 0;

      for await (const chunk of stream) {
        if (chunk.choices[0]?.delta?.content) {
          answer += chunk.choices[0].delta.content;
        }
        if (chunk.usage) {
          tokensUsed = chunk.usage.total_tokens;
        }

      }

      if (!answer) {
        answer = "I apologize, but I couldn't generate a response. Please try again.";
      }

      const generationTime = Date.now() - startTime;

      console.log(`OpenAI response generated in ${generationTime}ms using ${tokensUsed} tokens (model: ${options?.model || this.config.model})`);

      return {
        answer,
        tokensUsed,
        model: options?.model || this.config.model,
        generationTime
      };

    } catch (error) {
      console.error('OpenAI API error:', error);
      
      // Fallback to simple response if OpenAI fails
      const fallbackAnswer = this.generateFallbackResponse(question, optimizedCitations);
      
      return {
        answer: `${fallbackAnswer}\n\n⚠️ Note: Using fallback response due to AI service error.`,
        tokensUsed: 0,
        model: 'fallback',
        generationTime: Date.now() - startTime
      };
    }
  }

  /**
   * NEW: Generate a structured JSON response from a prompt.
   * This is a general-purpose method for getting structured data from the LLM.
   * 
   * @param systemPrompt - The system prompt to guide the model's behavior.
   * @param userPrompt - The user prompt with the specific request.
   * @param model - The OpenAI model to use (defaults to gpt-4o).
   * @param maxTokens - Maximum tokens for the response (defaults to 4096).
   * @returns A promise that resolves to the parsed JSON object.
   */
  async generateStructuredResponse<T>(
    systemPrompt: string, 
    userPrompt: string,
    model: string = 'gpt-4o',
    maxTokens: number = 4096
  ): Promise<T> {
    try {
      const response = await this.client.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2, // Low temperature for reproducibility
        max_tokens: maxTokens,
      });

      const content = response.choices[0].message.content;

      if (!content) {
        throw new Error('LLM returned empty content.');
      }

      const parsedResponse = JSON.parse(content) as T;
      
      return parsedResponse;

    } catch (error) {
      console.error('[openai-service.ts] Failed to generate structured response:', error);
      if (error instanceof SyntaxError) {
        console.error('[openai-service.ts] JSON parsing error - OpenAI returned invalid JSON');
      }
      throw new Error(`Failed to get structured response from LLM: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
 
  private async formatCitationsAsContext(citations: Citation[], dupeNameMap?: Map<string, string>): Promise<{ contextString: string, contributorNames: string[] }> {
    // --- REFACTORED: Pass the dupeNameMap to the name fetching function ---
    const finalDupeNameMap = await this.getDupeNamesForCitations(citations, dupeNameMap);
    
    const contributorNamesSet = new Set<string>();

    const contextString = citations
      .map((citation, index) => {
        const dupeId = citation.source?.dupeId;
        // --- REFACTORED: Use the resolved name map ---
        const dupeName = dupeId ? finalDupeNameMap.get(dupeId) || 'Unknown User' : 'Unknown User';
        if (dupeName && dupeName !== 'Unknown User') {
          contributorNamesSet.add(dupeName);
        }
        
        return `[${dupeName}] (${index + 1}):
${citation.text.trim()}`;
      })
      .join('\n\n---\n\n');

    return { contextString, contributorNames: Array.from(contributorNamesSet) };
  }


  private generateFallbackResponse(question: string, citations: Citation[]): string {
    const topCitations = citations.slice(0, 3);
    const relevantTexts = topCitations.map((citation, index) => 
      `[${index + 1}] ${citation.text}`
    ).join('\n\n');
    
    return `Based on your knowledge bases, here's what I found for "${question}":\n\n${relevantTexts}\n\n📊 Found ${citations.length} relevant passages.`;
  }

  /**
   * Generate streaming response from question and citations using OpenAI
   */
  async generateStreamingResponseFromCitations(
    question: string, 
    citations: Citation[],
    options?: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
      dupeName?: string;
      allQueriedDupeNames?: string[];
    },
    onChunk?: (chunk: StreamChunk) => void,
    dupeNameMap?: Map<string, string>
  ): Promise<void> {
    const startTime = Date.now();

    if (citations.length === 0) {
      const cleanedDupeName = this.cleanDupeName(options?.dupeName);
      if (onChunk) {
        onChunk({
          type: 'complete',
          content: `${cleanedDupeName} doesn't have any relevant information to answer this question. Try adding more content or rephrasing your question.`,
          metadata: {
            tokens_used: 0,
            generation_time_ms: Date.now() - startTime,
            ai_model: this.config.model
          }
        });
      }
      return;
    }

    const optimizedCitations = citations
      .slice(0, 6) // Limit to top 6 citations for speed
      .map(citation => ({
        ...citation,
        text: citation.text
      }));

    console.log(`Processing ${optimizedCitations.length} citations (from ${citations.length} total) for OpenAI streaming`);

    // --- REFACTORED: Pass the dupeNameMap to the context formatter ---
    const { contextString: context, contributorNames } = await this.formatCitationsAsContext(optimizedCitations, dupeNameMap);
    
    // --- PROMPT REFACTOR: New prompt for multi-persona response ---
    const systemPrompt = `You are a helpful AI assistant that synthesizes answers from context provided by different people's knowledge bases (called "Dupes").

Your task is to answer the user's question by adopting the persona of the people whose information you are using.

CRITICAL INSTRUCTIONS:
1.  **Attribute Everything**: You MUST attribute every piece of information to the person who provided it. The context is formatted as "[Person's Name] (Source Number): text". You will use the person's name in your response DO NOT USE THE WORD "DUPE" IN YOUR RESPONSE.
2.  **Adopt Personas**: Speak as if you are relaying information directly from them. Use phrases like "Melissa says...", "John adds...", "According to Yuji...".
3.  **Synthesize, Don't List**: If multiple people contribute, weave their information together into a coherent answer. Do not just list what each person said.
4.  **Use Citation Markers**: End each piece of information with a citation marker [1], [2], etc., that corresponds to the source number (1), (2) from the context.
5.  **Report Non-Contributors**: After your main answer, insert a blank line. Then, check if any names in the "Queried People" list are NOT in the "Contributors" list. If so, add a concluding sentence listing ONLY those non-contributing people.
6.  **No Generic Phrases**: NEVER use phrases like "Based on the context" or "The information provided shows". ALWAYS attribute to a person and DO NOT USE THE WORD "DUPE" IN YOUR RESPONSE.

EXAMPLE:
---
CONTEXT:
[Melissa Dupe] (1): The project deadline is Friday. All teams are on track.
[Yuji Dupe] (2): The design team needs feedback by Wednesday to stay on schedule.

QUERIED PEOPLE: Melissa Dupe, Yuji Dupe, Carlos Dupe
CONTRIBUTORS: Melissa Dupe, Yuji Dupe

QUESTION: What's the status of the project?

CORRECT RESPONSE FORMAT:
[Main synthesized answer from contributors with citations]
<blank line>
[Sentence about non-contributors]

CORRECT RESPONSE:
Melissa says the project deadline is this Friday and all teams are currently on track [1]. Yuji adds that the design team needs feedback by Wednesday to stay on schedule [2].

Carlos did not have any information about the status of the project.
---

Now, answer the user's question based on the following context.

Queried People: ${options?.allQueriedDupeNames?.join(', ') || 'the user'}
Contributors: ${contributorNames.join(', ') || 'None'}

Context from knowledge bases:
${context}`;

    const userPrompt = `Question: ${question}

Please provide a comprehensive answer based on the context provided above. Remember to attribute all information to the correct person.`;

    // ===== COMPREHENSIVE OPENAI REQUEST LOGGING =====
    console.log('\n🔍 === OPENAI REQUEST DETAILS ===');
    console.log('📝 Question:', question);
    console.log('🤖 Model:', options?.model || this.config.model);
    console.log('🌡️ Temperature:', options?.temperature || 0.5);
    console.log('📊 Max Tokens:', Math.min(options?.maxTokens || this.config.maxTokens, 500));
    console.log('👤 Dupe Name:', options?.dupeName || 'Not specified');
    console.log('🧹 Cleaned Dupe Name:', this.cleanDupeName(options?.dupeName));
    console.log('📚 Citations Count:', optimizedCitations.length);
    
    // REFACTORED: Use the provided dupeNameMap for logging
    const finalDupeNameMap = dupeNameMap || await this.getDupeNamesForCitations(optimizedCitations);
    
    // Log each citation
    console.log('\n📖 Citations being sent to OpenAI:');
    optimizedCitations.forEach((citation, index) => {
      const dupeId = citation.source?.dupeId;
      const dupeName = dupeId ? finalDupeNameMap.get(dupeId) || 'Unknown User' : 'Unknown User';
      
      console.log(`\n[${index + 1}] Citation ${index + 1}:`);
      console.log('  Dupe ID:', dupeId || 'Unknown');
      console.log('  Dupe Name:', dupeName);
      console.log('  KB ID:', citation.source?.kbId || 'Unknown');
      console.log('  Text Preview:', citation.text.substring(0, 200) + (citation.text.length > 200 ? '...' : ''));
    });

    // Log the full prompts being sent to OpenAI
    console.log('\n💬 System Prompt:');
    console.log('='.repeat(50));
    console.log(systemPrompt);
    console.log('='.repeat(50));
    
    console.log('\n❓ User Prompt:');
    console.log('='.repeat(50));
    console.log(userPrompt);
    console.log('='.repeat(50));

    // Log the exact messages array being sent to OpenAI
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];
    
    console.log('\n📤 Full OpenAI Request:');
    console.log('='.repeat(50));
    console.log(JSON.stringify({
      model: options?.model || this.config.model,
      messages: messages,
      temperature: options?.temperature || 0.5,
      max_tokens: Math.min(options?.maxTokens || this.config.maxTokens, 500),
      stream: true,
      stream_options: { include_usage: true }
    }, null, 2));
    console.log('='.repeat(50));
    console.log('🔍 === END OPENAI REQUEST DETAILS ===\n');

    try {
      // Create streaming completion
      const stream = await this.client.chat.completions.create({
        model: options?.model || this.config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: options?.temperature || 0.5,
        max_tokens: Math.min(options?.maxTokens || this.config.maxTokens, 500),
        stream: true,
        stream_options: { include_usage: true }
      });

      let fullAnswer = '';
      let tokensUsed = 0;

      // Stream chunks to callback
      for await (const chunk of stream) {
        if (chunk.choices[0]?.delta?.content) {
          const content = chunk.choices[0].delta.content;
          fullAnswer += content;
          
          if (onChunk) {
            onChunk({
              type: 'chunk',
              content: content
            });
          }
        }
        
        if (chunk.usage) {
          tokensUsed = chunk.usage.total_tokens;
        }
      }

      // Send completion
      if (onChunk) {
        onChunk({
          type: 'complete',
          content: fullAnswer,
          metadata: {
            tokens_used: tokensUsed,
            generation_time_ms: Date.now() - startTime,
            ai_model: options?.model || this.config.model
          }
        });
      }

      console.log(`OpenAI streaming response completed in ${Date.now() - startTime}ms using ${tokensUsed} tokens`);

    } catch (error) {
      console.error('OpenAI streaming API error:', error);
      
      if (onChunk) {
        onChunk({
          type: 'error',
          error: error instanceof Error ? error.message : 'OpenAI API error'
        });
      }
    }
  }

  /**
   * Estimate cost for a request (approximate)
   */
  // estimateCost(inputTokens: number, outputTokens: number = 500): number {
  //   const inputCostPer1K = 0.00015;  
  //   const outputCostPer1K = 0.0006;  // $0.60 per 1M tokens
    
  //   return (inputTokens / 1000 * inputCostPer1K) + (outputTokens / 1000 * outputCostPer1K);
  // }
}

// Export singleton instance
export const openaiService = new OpenAIService(); 
