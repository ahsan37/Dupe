/**
 * Token Counter Service
 * 
 * Purpose: Accurate token counting for OpenAI embeddings
 * - Uses tiktoken with cl100k_base encoding for perfect accuracy
 * - Matches exactly with OpenAI's tokenization
 * - Lightweight and fast local tokenization
 */

import { Tiktoken, getEncoding } from 'js-tiktoken';
import { PINECONE_CONFIG } from '@/lib/config/pinecone';

class TokenCounterService {
  private tokenizer: Tiktoken;
  private model: string;

  constructor() {
    this.tokenizer = getEncoding('cl100k_base'); // Perfect for OpenAI models
    this.model = PINECONE_CONFIG.denseEmbedding.model;
  }

  /**
   * Count tokens in a text string using tiktoken
   */
  countTokens(text: string): number {
    if (!text || typeof text !== 'string') {
      return 0;
    }

    try {
      const tokens = this.tokenizer.encode(text);
      return tokens.length;
    } catch (error) {
      throw new Error(`Token counting failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Count tokens for multiple texts efficiently
   */
  countTokensBatch(texts: string[]): number[] {
    return texts.map(text => this.countTokens(text));
  }

  /**
   * Get total token count for multiple texts
   */
  getTotalTokenCount(texts: string[]): number {
    const counts = this.countTokensBatch(texts);
    return counts.reduce((sum, count) => sum + count, 0);
  }

  /**
   * Check if a text would exceed token limits
   */
  wouldExceedLimit(text: string, maxTokens: number): boolean {
    const tokenCount = this.countTokens(text);
    return tokenCount > maxTokens;
  }

  /**
   * Get tokenizer info for debugging
   */
  getTokenizerInfo(): { initialized: boolean; model: string; provider: string; encoding: string } {
    return {
      initialized: true,
      model: this.model,
      provider: 'openai',
      encoding: 'cl100k_base'
    };
  }

  /**
   * Set a different model for token counting
   */
  setModel(model: string): void {
    this.model = model;
  }

  /**
   * Clean up resources
   */
  dispose(): void {
  }
}

// Export singleton instance
export const tokenCounter = new TokenCounterService();

// Export the class for testing
export { TokenCounterService };