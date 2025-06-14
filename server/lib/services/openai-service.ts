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
  metadata?: {
    tokens_used?: number;
    generation_time_ms?: number;
    ai_model?: string;
  };
  error?: string;
}

export class OpenAIService {
  private client: OpenAI;
  private config: OpenAIConfig;

  constructor(config?: Partial<OpenAIConfig>) {
    this.config = {
      apiKey: process.env.OPENAI_API_KEY || '',
      model: config?.model || 'gpt-4o',
      temperature: config?.temperature || 0.3,
      maxTokens: config?.maxTokens || 2048
    };

    if (!this.config.apiKey) {
      throw new Error('OpenAI API key is required. Set OPENAI_API_KEY environment variable.');
    }

    this.client = new OpenAI({
      apiKey: this.config.apiKey,
    });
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
    }
  ): Promise<GenerateResponseResult> {
    const startTime = Date.now();

    if (citations.length === 0) {
      return {
        answer: "I couldn't find any relevant information in your knowledge bases to answer this question. Try adding more content or rephrasing your question.",
        tokensUsed: 0,
        model: this.config.model,
        generationTime: Date.now() - startTime
      };
    }

    // Optimize citations for token efficiency - limit to top 6 and truncate long text
    const optimizedCitations = citations
      .slice(0, 6) // Limit to top 6 citations for speed
      .map(citation => ({
        ...citation,
        text: citation.text.length > 400 ? citation.text.substring(0, 400) + '...' : citation.text
      }));

    console.log(`Processing ${optimizedCitations.length} citations (from ${citations.length} total) for OpenAI`);

    // Prepare context from citations
    const context = this.formatCitationsAsContext(optimizedCitations);
    
    // Create optimized system prompt
    const personaPreamble = options?.dupeName
      ? `You are an AI assistant for ${options.dupeName}. When answering, speak on their behalf.`
      : `You are an AI assistant that answers questions based on provided context from knowledge bases.`;

    const systemPrompt = `${personaPreamble}

Guidelines:
- Answer the question using ONLY the information provided in the context.
- Be accurate and specific in your responses.
- If the context doesn't contain enough information, say so clearly.
- Use a clear, helpful tone.
- Always reference information as coming from ${options?.dupeName || 'the dupe'} (e.g., "According to ${options?.dupeName || 'the dupe'}...", "Based on ${options?.dupeName || 'the dupe'}...")
- Never use generic phrases like "According to the information from the provided context"
- If multiple sources provide different information, acknowledge this.
- Keep responses well-structured and easy to read.
- Write like you're sending a text message (1-3 sentences max)
- IMPORTANT: When referencing information from the sources, include citation numbers in square brackets like [1], [2], [3] etc. The numbers should correspond to the source numbers in the context below.
- Use citations naturally in your response, for example: "The research shows that AI improves efficiency [1]" or "According to the study [2], users prefer..."

Context from knowledge bases:
${context}`;

    console.log("Constructed OpenAI System Prompt:", systemPrompt);

    const userPrompt = `Question: ${question}

Please provide a comprehensive answer based on the context provided above.`;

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

 
  private formatCitationsAsContext(citations: Citation[]): string {
    return citations
      .map((citation, index) => {
        const source = citation.source?.title || 
          `Knowledge Base ${citation.source?.kbId || 'Unknown'}`;
        
        // For RRF scores, show rank instead of confusing percentages
        const rank = index + 1;
        const scoreDisplay = citation.score > 0.1 ? 
          `${(citation.score * 100).toFixed(1)}%` : 
          `Rank ${rank}`;
        
        return `[Source ${index + 1}] (${scoreDisplay}) - ${source}:
${citation.text.trim()}`;
      })
      .join('\n\n---\n\n');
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
    },
    onChunk?: (chunk: StreamChunk) => void
  ): Promise<void> {
    const startTime = Date.now();

    if (citations.length === 0) {
      if (onChunk) {
        onChunk({
          type: 'complete',
          content: "I couldn't find any relevant information in your knowledge bases to answer this question. Try adding more content or rephrasing your question.",
          metadata: {
            tokens_used: 0,
            generation_time_ms: Date.now() - startTime,
            ai_model: this.config.model
          }
        });
      }
      return;
    }

    // Optimize citations for token efficiency - limit to top 6 and truncate long text
    const optimizedCitations = citations
      .slice(0, 6) // Limit to top 6 citations for speed
      .map(citation => ({
        ...citation,
        text: citation.text.length > 400 ? citation.text.substring(0, 400) + '...' : citation.text
      }));

    console.log(`Processing ${optimizedCitations.length} citations (from ${citations.length} total) for OpenAI streaming`);

    // Prepare context from citations
    const context = this.formatCitationsAsContext(optimizedCitations);
    
    // Create optimized system prompt
    const personaPreamble = options?.dupeName
      ? `You are an AI assistant for ${options.dupeName}. When answering, speak on their behalf.`
      : `You are an AI assistant that answers questions based on provided context from knowledge bases.`;

    const systemPrompt = `${personaPreamble}

Guidelines:
- Answer the question using ONLY the information provided by the dupe.
- Be accurate and specific in your responses.
- If the dupe doesn't contain enough information, say so clearly.
- Use a clear, helpful tone.
- Never use generic phrases like "According to the information from the provided context"
- If multiple sources provide different information, acknowledge this.
- Keep responses well-structured and easy to read.
- Write like you're sending a text message (1-3 sentences max)
- ALWAYS ALWAYS ALWAYS reference information as coming from ${options?.dupeName || 'the dupe'} (e.g., "According to ${options?.dupeName || 'the dupe'}...", "Based on ${options?.dupeName || 'the dupe'}...")
- IMPORTANT: When referencing information from the sources, include citation numbers in square brackets like [1], [2], [3] etc. The numbers should correspond to the source numbers in the context below.
- Use citations naturally in your response, for example: "The research shows that AI improves efficiency [1]" or "According to the study [2], users prefer..."

Context from knowledge bases:
${context}`;

    const userPrompt = `Question: ${question}

Please provide a comprehensive answer based on the context provided above.`;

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
