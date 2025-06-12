/**
 * Text Processing Utilities
 * 
 * Purpose: Advanced text manipulation using LangChain's proven splitters:
 * - RecursiveCharacterTextSplitter for intelligent chunking
 * - Structure-aware document parsing
 * - Token-based chunking with percentage overlap
 * - Enhanced cost estimation for dense + sparse embeddings
 */

import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { PINECONE_CONFIG } from '@/lib/config/pinecone';
import type { ChunkingResult } from '@/lib/types/pinecone';

// More accurate token estimation (roughly 4 characters per token for English)
export function estimateTokenCount(text: string): number {
  // More sophisticated token estimation
  // Account for word boundaries, punctuation, and common patterns
  const words = text.trim().split(/\s+/).length;
  const characters = text.length;
  
  // Use word count as primary estimate, with character fallback
  return Math.max(Math.ceil(words * 1.3), Math.ceil(characters / 4));
}

export function generateVectorId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 9);
  return `vec_${timestamp}_${random}`;
}

/**
 * Document structure detection for intelligent splitting
 */
export function detectDocumentType(text: string, sourceType?: string): 'email' | 'slack' | 'markdown' | 'code' | 'plain' {
  if (sourceType) {
    if (['email', 'slack', 'markdown', 'code'].includes(sourceType)) {
      return sourceType as 'email' | 'slack' | 'markdown' | 'code';
    }
  }
  
  // Auto-detect based on content patterns
  if (text.includes('From:') || text.includes('Subject:') || text.includes('@')) {
    return 'email';
  }
  
  if (text.includes('Channel:') || /\d{1,2}:\d{2}/.test(text)) {
    return 'slack';
  }
  
  if (text.includes('# ') || text.includes('## ') || text.includes('```')) {
    return 'markdown';
  }
  
  if (text.includes('function ') || text.includes('class ') || text.includes('import ')) {
    return 'code';
  }
  
  return 'plain';
}

/**
 * Get appropriate separators based on document type
 */
function getSeparatorsForType(docType: string): string[] {
  switch (docType) {
    case 'email':
      return [
        '\n\n', // Paragraph breaks
        '\n', // Line breaks
        '. ', // Sentence endings
        ', ', // Clause breaks
        ' ' // Word breaks
      ];
    
    case 'slack':
      return [
        '\n\n', // Message breaks
        '\n', // Line breaks
        '. ', '! ', '? ', // Sentence endings
        ', ', // Clause breaks
        ' ' // Word breaks
      ];
    
    case 'markdown':
      return [
        '\n## ', '\n### ', '\n#### ', // Headers
        '\n\n', // Paragraph breaks
        '\n- ', '\n* ', '\n1. ', // List items
        '\n', // Line breaks
        '. ', '! ', '? ', // Sentence endings
        ', ', // Clause breaks
        ' ' // Word breaks
      ];
    
    case 'code':
      return [
        '\nclass ', '\nfunction ', '\ndef ', // Function/class definitions
        '\n\n', // Logical blocks
        '\n', // Line breaks
        '; ', // Statement endings
        ', ', // Parameter separators
        ' ' // Token breaks
      ];
    
    default: // 'plain'
      return [
        '\n\n', // Paragraph breaks
        '\n', // Line breaks
        '. ', '! ', '? ', // Sentence endings
        '; ', // Clause breaks
        ', ', // Phrase breaks
        ' ' // Word breaks
      ];
  }
}

/**
 * Advanced chunking using LangChain's RecursiveCharacterTextSplitter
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
    preserveStructure: options.preserveStructure ?? PINECONE_CONFIG.chunking.preserveStructure
  };

  // Convert tokens to characters (rough estimate: 1 token = 4 characters)
  const maxChunkSize = config.maxTokens * 4;
  const overlapSize = Math.floor(maxChunkSize * (config.overlapPercent / 100));

  // If text is small enough, return as single chunk
  const totalTokens = estimateTokenCount(text);
  if (totalTokens <= config.maxTokens) {
    return {
      chunks: [text.trim()],
      totalTokens,
      oversizedChunks: []
    };
  }

  // Detect document type and get appropriate separators
  const docType = detectDocumentType(text, sourceType);
  const separators = config.preserveStructure ? getSeparatorsForType(docType) : undefined;

  // Create LangChain splitter
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: maxChunkSize,
    chunkOverlap: overlapSize,
    separators: separators,
    keepSeparator: true, // Preserve separators for context
    lengthFunction: (text: string) => text.length, // Use character length
  });

  try {
    // Split the text
    const documents = await splitter.createDocuments([text]);
    const chunks = documents.map(doc => doc.pageContent.trim()).filter(chunk => chunk.length > 0);

    // Filter out chunks that are too small (in tokens)
    const validChunks = chunks.filter(chunk => estimateTokenCount(chunk) >= config.minTokens);

    // Calculate actual total tokens (accounting for overlap)
    const chunkTokens = validChunks.map(chunk => estimateTokenCount(chunk));
    const estimatedTotalTokens = Math.max(
      totalTokens,
      chunkTokens.reduce((sum, tokens) => sum + tokens, 0)
    );

    // Identify oversized chunks (chunks that might be too large for the embedding model)
    const oversizedChunks = validChunks
      .map((chunk, index) => ({
        index,
        estimatedTokens: chunkTokens[index],
        chunk
      }))
      .filter(item => item.estimatedTokens > PINECONE_CONFIG.denseEmbedding.maxTokens * 0.9) // 90% of max
      .map(item => ({
        index: item.index,
        estimatedTokens: item.estimatedTokens,
        preview: item.chunk.substring(0, 100) + '...'
      }));

    console.log(`📄 Chunked ${docType} document:`, {
      originalTokens: totalTokens,
      chunks: validChunks.length,
      avgTokensPerChunk: Math.round(estimatedTotalTokens / validChunks.length),
      oversizedChunks: oversizedChunks.length,
      separatorsUsed: separators?.slice(0, 3) || ['default']
    });

    return {
      chunks: validChunks,
      totalTokens: estimatedTotalTokens,
      oversizedChunks
    };

  } catch (error) {
    console.error('Error in text chunking:', error);
    
    // Fallback: return original text as single chunk
    return {
      chunks: [text.trim()],
      totalTokens,
      oversizedChunks: totalTokens > PINECONE_CONFIG.denseEmbedding.maxTokens ? [{
        index: 0,
        estimatedTokens: totalTokens,
        preview: text.substring(0, 100) + '...'
      }] : []
    };
  }
}

/**
 * Enhanced validation for structured content
 */
export function validateTextForEmbedding(text: string, sourceType?: string): {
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
  
  if (estimatedTokens > PINECONE_CONFIG.denseEmbedding.maxTokens) {
    warnings.push(`Large document (${estimatedTokens} tokens) will be chunked for processing`);
  }

  if (estimatedTokens > 100000) {
    warnings.push(`Very large document (${estimatedTokens} tokens) - consider breaking into smaller documents`);
  }

  if (!text.trim()) {
    errors.push('Text cannot be empty or whitespace only');
  }

  // Structure-specific validation
  const docType = detectDocumentType(text, sourceType);
  if (docType === 'email' && !text.includes('@')) {
    warnings.push('Email content detected but no email addresses found');
  }
  
  if (docType === 'code' && text.length < 50) {
    warnings.push('Code content detected but text is very short');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Enhanced text preprocessing with structure preservation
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

/**
 * Estimate embedding cost for both dense and sparse
 */
export function estimateEmbeddingCost(text: string): {
  dense: { tokens: number; cost: number };
  sparse: { tokens: number; cost: number };
  total: { tokens: number; cost: number };
} {
  const tokens = estimateTokenCount(text);
  
  const denseCost = (tokens / 1_000_000) * PINECONE_CONFIG.denseEmbedding.costPer1MTokens;
  const sparseCost = 0; // Pinecone sparse embeddings are typically free
  
  return {
    dense: {
      tokens,
      cost: Number(denseCost.toFixed(6))
    },
    sparse: {
      tokens,
      cost: Number(sparseCost.toFixed(6))
    },
    total: {
      tokens: tokens * 2, // Both dense and sparse
      cost: Number(denseCost.toFixed(6))
    }
  };
} 