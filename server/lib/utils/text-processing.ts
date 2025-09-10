/**
 * Simplified Text Processing Utilities
 * 
 * Purpose: Clean, simple text processing that leverages LangChain
 * - Token counting using tiktoken
 * - Text chunking via LangChain's RecursiveCharacterTextSplitter
 * - Simple preprocessing and validation
 * - Vector ID generation
 */

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { tokenCounter } from '@/lib/services/embeddings/token-counter';
import { PINECONE_CONFIG } from '@/lib/config/pinecone';

// Re-export token counter for convenience
export function countTokens(text: string): number {
  return tokenCounter.countTokens(text);
}

// Generate unique vector IDs
export function generateVectorId(): string {
  return `vec_${crypto.randomUUID()}`;
}

// Chunking result interface
export interface ChunkingResult {
  chunks: string[];
  totalTokens: number;
  oversizedChunks: Array<{
    index: number;
    estimatedTokens: number;
    preview: string;
  }>;
}

/**
 * Simple, reliable chunking using LangChain's RecursiveCharacterTextSplitter
 * Let LangChain handle all the complexity - it's battle-tested
 */
export async function chunkText(
  text: string,
  sourceType?: string,
  options: {
    maxTokens?: number;
    overlapPercent?: number;
    minTokens?: number;
    preserveStructure?: boolean;
  } = {}
): Promise<ChunkingResult> {
  const config = {
    maxTokens: options.maxTokens || PINECONE_CONFIG.chunking.maxChunkTokens,
    overlapPercent: options.overlapPercent || PINECONE_CONFIG.chunking.overlapPercent,
    minTokens: options.minTokens || PINECONE_CONFIG.chunking.minChunkTokens,
  };

  const totalTokens = countTokens(text);
  if (totalTokens <= config.maxTokens) {
    return {
      chunks: [text.trim()],
      totalTokens,
      oversizedChunks: []
    };
  }

  // Use conservative character estimate to avoid oversized chunks
  const avgCharsPerToken = 3.5;
  const targetChunkSize = Math.floor(config.maxTokens * avgCharsPerToken);
  const overlapSize = Math.floor(targetChunkSize * (config.overlapPercent / 100));

  // Let LangChain handle everything - use its smart defaults
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: targetChunkSize,
    chunkOverlap: overlapSize,
    // LangChain has great default separators, no need to customize
  });

  try {
    const documents = await splitter.createDocuments([text]);
    const chunks = documents
      .map(doc => doc.pageContent.trim())
      .filter(chunk => chunk.length > 0);

    if (chunks.length === 0) {
      return {
        chunks: [text.trim()],
        totalTokens,
        oversizedChunks: []
      };
    }

    // Simple token validation - let LangChain handle the hard stuff
    const chunkTokenCounts = await tokenCounter.countTokensBatch(chunks);
    
    // Identify any chunks that are still oversized (rare with good character estimate)
    const oversizedChunks = chunks
      .map((chunk, index) => ({
        index,
        estimatedTokens: chunkTokenCounts[index],
        chunk
      }))
      .filter(item => item.estimatedTokens > config.maxTokens)
      .map(item => ({
        index: item.index,
        estimatedTokens: item.estimatedTokens,
        preview: item.chunk.substring(0, 100) + '...'
      }));

    const estimatedTotalTokens = chunkTokenCounts.reduce((sum, tokens) => sum + tokens, 0);

    console.log(`📄 Chunked ${sourceType || 'text'} document:`, {
      originalTokens: totalTokens,
      chunks: chunks.length,
      avgTokensPerChunk: Math.round(estimatedTotalTokens / chunks.length),
      oversizedChunks: oversizedChunks.length,
    });

    return {
      chunks,
      totalTokens: estimatedTotalTokens,
      oversizedChunks
    };

  } catch (error) {
    console.error('LangChain chunking failed:', error);
    return {
      chunks: [text.trim()],
      totalTokens,
      oversizedChunks: totalTokens > config.maxTokens ? [{
        index: 0,
        estimatedTokens: totalTokens,
        preview: text.substring(0, 100) + '...'
      }] : []
    };
  }
}

/**
 * Simple text validation for embedding
 */
export async function validateTextForEmbedding(text: string): Promise<{
  valid: boolean;
  errors: string[];
  warnings: string[];
}> {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Basic validation
  if (!text || typeof text !== 'string') {
    errors.push('Text must be a non-empty string');
    return { valid: false, errors, warnings };
  }

  if (text.trim().length === 0) {
    errors.push('Text cannot be empty or only whitespace');
    return { valid: false, errors, warnings };
  }

  // Token count validation
  const tokenCount = countTokens(text);
  const maxTokens = PINECONE_CONFIG.denseEmbedding.maxTokens;

  if (tokenCount > maxTokens * 10) { // Very large texts
    warnings.push(`Text is very large (${tokenCount} tokens). Consider chunking.`);
  }

  if (text.length < 10) {
    warnings.push('Text is very short - may not provide meaningful embeddings');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Simple text preprocessing with structure preservation
 */
export function preprocessText(text: string, preserveStructure: boolean = true): string {
  if (preserveStructure) {
    // Gentle cleaning that preserves structure
    return text
      .replace(/\r\n/g, '\n') // Normalize line endings
      .replace(/\t/g, '  ') // Convert tabs to spaces
      .replace(/[ ]{3,}/g, '  ') // Reduce excessive spaces
      .replace(/\n{4,}/g, '\n\n\n') // Limit excessive newlines
      .trim();
  } else {
    // Aggressive cleaning
    return text
      .replace(/\s+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
}
