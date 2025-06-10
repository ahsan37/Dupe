/**
 * Text Processing Utilities
 * 
 * Purpose: Handle all text manipulation operations:
 * - Split long texts into embeddable chunks
 * - Estimate token usage for cost tracking
 * - Validate text meets model requirements
 * - Generate unique IDs for vector records
 */

import { PINECONE_CONFIG } from '@/lib/config/pinecone';
import type { ChunkingResult } from '@/lib/types/pinecone';


export function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}

export function generateVectorId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 9);
  return `vec_${timestamp}_${random}`;
}

export function chunkText(
  text: string, 
  maxChunkSize: number = PINECONE_CONFIG.chunking.maxChunkSize,
  overlap: number = PINECONE_CONFIG.chunking.overlap
): ChunkingResult {
  
  // If text is short enough, return as single chunk
  if (text.length <= maxChunkSize) {
    return {
      chunks: [text.trim()],
      totalTokens: estimateTokenCount(text),
      oversizedChunks: []
    };
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + maxChunkSize, text.length);
    let chunk = text.slice(start, end);
    
    // Try to break at sentence boundaries to maintain semantic coherence
    if (end < text.length) {
      const sentenceEndings = ['. ', '! ', '? ', '.\n', '!\n', '?\n'];
      let bestBreak = -1;
      
      // Look for sentence endings in the last 30% of the chunk
      const searchStart = Math.floor(chunk.length * 0.7);
      
      for (const ending of sentenceEndings) {
        const lastIndex = chunk.lastIndexOf(ending, chunk.length);
        if (lastIndex > searchStart && lastIndex > bestBreak) {
          bestBreak = lastIndex + ending.length;
        }
      }
      
      if (bestBreak > 0) {
        chunk = chunk.slice(0, bestBreak);
      }
    }
    
    const trimmedChunk = chunk.trim();
    if (trimmedChunk.length >= PINECONE_CONFIG.chunking.minChunkSize) {
      chunks.push(trimmedChunk);
    }
    
    // Move start position with overlap
    start = start + chunk.length - overlap;
    
    // Prevent infinite loops
    if (start >= text.length || chunks.length > 1000) {
      break;
    }
  }

  const totalTokens = chunks.reduce((sum, chunk) => sum + estimateTokenCount(chunk), 0);

  const oversizedChunks = chunks
    .map((chunk, index) => ({
      index,
      estimatedTokens: estimateTokenCount(chunk),
      chunk
    }))
    .filter(item => item.estimatedTokens > PINECONE_CONFIG.embeddingModel.maxTokens)
    .map(item => ({
      index: item.index,
      estimatedTokens: item.estimatedTokens,
      preview: item.chunk.substring(0, 100) + '...'
    }));

  return {
    chunks: chunks.filter(chunk => chunk.length > 0),
    totalTokens,
    oversizedChunks
  };
}


export function validateTextForEmbedding(text: string): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (text.trim().length < 10) {
    errors.push('Text too short - needs at least 10 characters');
  }

  const estimatedTokens = estimateTokenCount(text);
  if (estimatedTokens > 100000) { // Very large documents
    warnings.push(`Large document (${estimatedTokens} tokens) - consider breaking into smaller pieces`);
  }

  if (!text.trim()) {
    errors.push('Text cannot be empty or whitespace only');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Clean and normalize text for better embedding quality
 */
export function preprocessText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Estimate embedding cost for text
 */
export function estimateEmbeddingCost(text: string): {
  tokens: number;
  cost: number;
} {
  const tokens = estimateTokenCount(text);
  const cost = (tokens / 1_000_000) * PINECONE_CONFIG.embeddingModel.costPer1MTokens;
  
  return {
    tokens,
    cost: Number(cost.toFixed(6)) 
  };
} 