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


interface StreamChunk {
  type: 'chunk' | 'complete' | 'error';
  content?: string;
  error?: string;
  metadata?: {
    tokens_used: number;
    generation_time_ms: number;
    ai_model: string;
  };
  correctedCitations?: Citation[];
}

export class OpenAIService {
  private client: OpenAI;
  private config: OpenAIConfig;

  constructor(config?: Partial<OpenAIConfig>) {
    this.config = {
      apiKey: process.env.OPENAI_API_KEY || '',
      model: config?.model || 'gpt-4o',
      temperature: config?.temperature || 0.4,
      maxTokens: config?.maxTokens || 4096
    };

    if (!this.config.apiKey) {
      throw new Error('OpenAI API key is required. Set OPENAI_API_KEY environment variable.');
    }

    this.client = new OpenAI({
      apiKey: this.config.apiKey,
    });
  }


  /**
   * Generate streaming response from question and citations using OpenAI
   */
  async generateStreamingResponseFromCitations(
    question: string, 
    citations: Citation[],
    dupeNameMap: Map<string, string>,
    options?: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
      allQueriedDupeNames?: string[];
    },
    onChunk?: (chunk: StreamChunk) => void
  ): Promise<void> {
    const startTime = Date.now();

    if (citations.length === 0) {
      if (onChunk) {
        const queriedNames = options?.allQueriedDupeNames || [];
        const queriedPeople = queriedNames.length 
          ? queriedNames.join(', ')
          : 'the queried knowledge bases';
        
        const verb = queriedNames.length === 1 ? "doesn't" : "don't";
          
        onChunk({
          type: 'complete',
          content: `${queriedPeople} ${verb} have any relevant information to answer this question. Try rephrasing your question.`,
          metadata: {
            tokens_used: 0,
            generation_time_ms: Date.now() - startTime,
            ai_model: this.config.model
          }
        });
      }
      return;
    }


    const { contextString: context } = await this.formatCitationsAsContext(citations, dupeNameMap);
    
    const systemPrompt = `You are a helpful AI assistant that synthesizes answers from context provided by different people's knowledge bases (called "Dupes").

    Your task is to answer the user's question by adopting the persona of the people whose information you are using.

    CRITICAL INSTRUCTIONS:
    1.  **Attribute Everything**: You MUST attribute every piece of information to the person who provided it. The context is formatted as "[Person's Name] (Source Number): text". You will use the person's name in your response DO NOT USE THE WORD "DUPE" IN YOUR RESPONSE.
    2.  **Adopt Personas**: Speak as if you are relaying information directly from them. Use phrases like "Melissa says...", "John adds...", "According to Yuji..." etc..
    3.  **Use Citation Markers**: End each piece of information with a citation marker [1], [2], etc., that corresponds to the source number (1), (2) from the context.
    4.  **No Generic Phrases**: NEVER use phrases like "Based on the context" or "The information provided shows". ALWAYS attribute to a person and DO NOT USE THE WORD "DUPE" IN YOUR RESPONSE.

    EXAMPLE:
    ---
    CONTEXT:
    [Melissa Dupe] (1): The project deadline is Friday. All teams are on track.
    [Yuji Dupe] (2): The design team needs feedback by Wednesday to stay on schedule.


    Now, answer the user's question based on the following context.

    Queried People: ${dupeNameMap ? Array.from(dupeNameMap.values()).join(', ') : 'the user'}

    Context from knowledge bases:
    ${context}`;

    const userPrompt = `Question: ${question}

    Please provide a comprehensive answer based on the context provided above. Remember to attribute all information to the correct person.`;

    

    try {
      // Create streaming completion
      const stream = await this.client.chat.completions.create({
        model: options?.model || this.config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: options?.temperature || 0.4,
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

      // Send completion with corrected citations
      if (onChunk) {
        const { correctedResponse, usedCitations } = this.extractAndRenumberCitations(fullAnswer, citations);
        
        onChunk({
          type: 'complete',
          content: correctedResponse,
          metadata: {
            tokens_used: tokensUsed,
            generation_time_ms: Date.now() - startTime,
            ai_model: options?.model || this.config.model
          },
          correctedCitations: usedCitations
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


  private async formatCitationsAsContext(citations: Citation[], dupeNameMap: Map<string, string>): Promise<{ contextString: string }> {    
    const contextString = citations
      .map((citation, index) => {
        const dupeId = citation.source?.dupeId;
        const dupeName = dupeId ? dupeNameMap.get(dupeId) || 'Unknown User' : 'Unknown User';
        
        return `[${dupeName}] (${index + 1}):
    ${citation.text.trim()}`;
          })
          .join('\n\n---\n\n');

    return { contextString };
  }

  /**
   * Parse OpenAI response to extract used citation numbers and renumber them consecutively
   */
  private extractAndRenumberCitations(responseText: string, originalCitations: Citation[]): { 
    correctedResponse: string, 
    usedCitations: Citation[] 
  } {
    // Extract citation numbers from response text using regex [1], [2], etc.
    const citationMatches = responseText.match(/\[(\d+)\]/g) || [];
    const usedNumbers = [...new Set(citationMatches.map(match => parseInt(match.replace(/[\[\]]/g, ''))))];
    
    // Sort the numbers to maintain order
    usedNumbers.sort((a, b) => a - b);
    
    // Filter original citations to only include used ones
    const usedCitations = usedNumbers
      .map(num => originalCitations[num - 1]) // Convert to 0-based index
      .filter(citation => citation); // Remove any undefined entries
    
    // Create mapping from old numbers to new consecutive numbers
    const numberMapping = new Map<number, number>();
    usedNumbers.forEach((oldNum, index) => {
      numberMapping.set(oldNum, index + 1);
    });
    
    // Replace citation numbers in response text
    let correctedResponse = responseText;
    usedNumbers.forEach(oldNum => {
      const newNum = numberMapping.get(oldNum);
      if (newNum) {
        // Replace all instances of [oldNum] with [newNum]
        correctedResponse = correctedResponse.replace(
          new RegExp(`\\[${oldNum}\\]`, 'g'), 
          `[${newNum}]`
        );
      }
    });
    
    return { correctedResponse, usedCitations };
  }

}




// Export singleton instance
export const openaiService = new OpenAIService(); 
