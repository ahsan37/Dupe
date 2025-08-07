import OpenAI from 'openai';

/**
 * Dedicated OpenAI service for clustering operations
 * Handles structured JSON responses needed for cluster analysis
 */
export class ClusteringOpenAIService {
  private openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  /**
   * Generate structured JSON response from OpenAI for clustering operations
   * Used for cluster naming, summarization, merge analysis, etc.
   */
  async generateStructuredResponse<T>(
    systemPrompt: string, 
    userPrompt: string,
    model: string = 'gpt-4o',
    maxTokens: number = 4096
  ): Promise<T> {
    try {
      const completion = await this.openai.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: maxTokens,
        temperature: 0.1, // Low temperature for consistent structured output
        response_format: { type: 'json_object' }
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No content received from OpenAI');
      }

      return JSON.parse(content) as T;
    } catch (error) {
      console.error('[ClusteringOpenAI] Error generating structured response:', error);
      throw error;
    }
  }
}
