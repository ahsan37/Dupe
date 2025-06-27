/**
 * Gmail-Specific Text Processing Utilities
 * 
 * Purpose: Specialized text processing for Gmail threads
 * - Removes quoted/duplicate content from email replies
 * - Formats threads for optimal knowledge base ingestion
 * - Leverages existing text-processing utilities
 * - Handles Gmail-specific patterns and structure
 */

import { estimateTokenCount, chunkText, preprocessText } from './text-processing';
import type { GmailEmail, ExtractedEmailContent } from '@/lib/types/gmail';

/**
 * Extract text content from Gmail email (local implementation)
 */
function extractEmailText(email: GmailEmail): ExtractedEmailContent {
  const headers = email.payload.headers;
  const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
  const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender';
  const date = headers.find(h => h.name === 'Date')?.value || new Date(parseInt(email.internalDate)).toISOString();

  let text = '';

  // Extract text from email body
  if (email.payload.body?.data) {
    text = Buffer.from(email.payload.body.data, 'base64').toString('utf-8');
  } else if (email.payload.parts) {
    for (const part of email.payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        text += Buffer.from(part.body.data, 'base64').toString('utf-8');
      }
    }
  }

  if (!text.trim()) {
    text = email.snippet;
  }

  return {
    subject,
    from,
    text: text.trim(),
    date
  };
}

export interface GmailThread {
  threadId: string;
  subject: string;
  participants: string[];
  lastEmailDate: string;
  emails: GmailEmail[];
}

export interface ProcessedGmailThread {
  content: string;
  strategy: 'full_thread' | 'email_chunks' | 'smart_chunks';
  totalTokens: number;
  chunks: string[];
  metadata: {
    threadId: string;
    subject: string;
    participants: string[];
    emailCount: number;
    lastEmailDate: string;
    emailIds: string[];
    hasQuotedContent: boolean;
    cleaningApplied: boolean;
  };
}

/**
 * Remove quoted content from email text
 * Handles common email reply patterns
 */
export function removeQuotedContent(emailText: string): string {
  const lines = emailText.split('\n');
  const cleanLines: string[] = [];
  let inQuotedSection = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();

    // Detect start of quoted content (various patterns)
    const quotePatterns = [
      /^On .* wrote:$/,           // "On [date] [name] wrote:"
      /^On .* at .* wrote:$/,     // "On [date] at [time] [name] wrote:"
      /^From: .*/,                // "From: email@domain.com"
      /^Sent: .*/,                // "Sent: date/time"
      /^To: .*/,                  // "To: email@domain.com"
      /^Subject: .*/,             // "Subject: Re: ..."
      /^Date: .*/,                // "Date: [date]"
      /^.*<.*@.*> wrote:$/,       // "Name <email@domain.com> wrote:"
    ];

    // Check if this line starts a quoted section
    const isQuoteStart = quotePatterns.some(pattern => pattern.test(trimmedLine));
    
    if (isQuoteStart) {
      inQuotedSection = true;
      continue;
    }

    // Skip quoted lines (lines starting with >)
    if (trimmedLine.startsWith('>')) {
      inQuotedSection = true;
      continue;
    }

    // If we're in a quoted section and hit empty lines, we might be done
    if (inQuotedSection && trimmedLine === '') {
      // Look ahead to see if there's more content
      const hasMoreContent = lines.slice(i + 1).some(l => l.trim() && !l.trim().startsWith('>'));
      if (!hasMoreContent) {
        break; // Stop here, rest is quoted
      }
      continue;
    }

    // If we were in a quoted section but now have non-quoted content, reset
    if (inQuotedSection && trimmedLine && !trimmedLine.startsWith('>')) {
      // Check if this looks like a signature or footer
      if (trimmedLine.match(/^(Best|Regards|Thanks|Sincerely|Cheers)/i)) {
        cleanLines.push(line);
        continue;
      }
      inQuotedSection = false;
    }

    // Keep lines that aren't in quoted sections
    if (!inQuotedSection) {
      cleanLines.push(line);
    }
  }

  return cleanLines.join('\n').trim();
}

/**
 * Format Gmail thread for knowledge base ingestion
 * Creates clean, searchable content while preserving conversation flow
 */
export function formatGmailThread(thread: GmailThread): {
  content: string;
  hasQuotedContent: boolean;
  cleaningApplied: boolean;
} {
  let hasQuotedContent = false;
  let cleaningApplied = false;

  // Header section with thread metadata
  const sections = [
    `CONVERSATION: ${thread.subject}`,
    `PARTICIPANTS: ${thread.participants.join(', ')}`,
    `EMAILS: ${thread.emails.length}`,
    `THREAD ID: ${thread.threadId}`,
    '',
    '--- CONVERSATION THREAD ---',
    ''
  ];

  // Sort emails chronologically
  const sortedEmails = thread.emails.sort((a, b) => 
    parseInt(a.internalDate) - parseInt(b.internalDate)
  );

  // Process each email
  sortedEmails.forEach((email, index) => {
    // Extract email content using existing utility
    const extracted = extractEmailText(email);
    
    // Check for quoted content before cleaning
    const originalText = extracted.text;
    if (originalText.includes('>') || originalText.includes('wrote:')) {
      hasQuotedContent = true;
    }

    // Remove quoted content to avoid redundancy
    const cleanedText = removeQuotedContent(originalText);
    
    if (cleanedText.length < originalText.length * 0.8) {
      cleaningApplied = true;
    }

    // Add email to thread
    sections.push(`EMAIL ${index + 1}:`);
    sections.push(`From: ${extracted.from}`);
    sections.push(`Date: ${extracted.date}`);
    if (extracted.subject !== thread.subject) {
      sections.push(`Subject: ${extracted.subject}`);
    }
    sections.push('');
    
    // Use cleaned text or fallback to original if cleaning removed too much
    const finalText = cleanedText.length > 20 ? cleanedText : originalText;
    sections.push(finalText);
    sections.push('');
    sections.push('---');
    sections.push('');
  });

  return {
    content: sections.join('\n'),
    hasQuotedContent,
    cleaningApplied
  };
}

/**
 * Process Gmail thread for knowledge base ingestion
 * Decides optimal chunking strategy based on content size and structure
 */
export async function processGmailThread(thread: GmailThread): Promise<ProcessedGmailThread> {
  // Format the thread content
  const { content, hasQuotedContent, cleaningApplied } = formatGmailThread(thread);
  
  // Preprocess using existing utility
  const cleanContent = preprocessText(content, true); // preserve structure
  const totalTokens = estimateTokenCount(cleanContent);

  // Create base metadata
  const metadata = {
    threadId: thread.threadId,
    subject: thread.subject,
    participants: thread.participants,
    emailCount: thread.emails.length,
    lastEmailDate: thread.lastEmailDate,
    emailIds: thread.emails.map(e => e.id),
    hasQuotedContent,
    cleaningApplied
  };

  // Strategy 1: Small threads - keep as single chunk (most common)
  if (totalTokens <= 2000) {
    return {
      content: cleanContent,
      strategy: 'full_thread',
      totalTokens,
      chunks: [cleanContent],
      metadata
    };
  }

  // Strategy 2: Medium threads - chunk by email boundaries
  if (totalTokens <= 4000 && thread.emails.length <= 10) {
    const emailChunks = await chunkByEmailBoundaries(thread);
    return {
      content: cleanContent,
      strategy: 'email_chunks',
      totalTokens,
      chunks: emailChunks,
      metadata
    };
  }

  // Strategy 3: Large threads - use sophisticated chunking with larger chunks for emails
  const chunkResult = await chunkText(cleanContent, 'email', {
    maxTokens: 800,        // Larger chunks for email conversations
    overlapPercent: 5,     // Less overlap since emails are sequential
    minTokens: 100,        // Reasonable minimum for email content
    preserveStructure: true // Keep email boundaries when possible
  });

  return {
    content: cleanContent,
    strategy: 'smart_chunks',
    totalTokens: chunkResult.totalTokens,
    chunks: chunkResult.chunks,
    metadata
  };
}

/**
 * Chunk thread by email boundaries (Strategy 2)
 * Each email becomes a separate chunk with thread context
 */
async function chunkByEmailBoundaries(thread: GmailThread): Promise<string[]> {
  const chunks: string[] = [];
  
  // Add thread context header
  const threadContext = [
    `CONVERSATION: ${thread.subject}`,
    `PARTICIPANTS: ${thread.participants.join(', ')}`,
    `THREAD ID: ${thread.threadId}`,
    ''
  ].join('\n');

  // Sort emails chronologically
  const sortedEmails = thread.emails.sort((a, b) => 
    parseInt(a.internalDate) - parseInt(b.internalDate)
  );

  // Process each email as a separate chunk
  for (let i = 0; i < sortedEmails.length; i++) {
    const email = sortedEmails[i];
    const extracted = extractEmailText(email);
    const cleanedText = removeQuotedContent(extracted.text);
    const finalText = cleanedText.length > 20 ? cleanedText : extracted.text;

    const emailChunk = [
      threadContext,
      `EMAIL ${i + 1} of ${sortedEmails.length}:`,
      `From: ${extracted.from}`,
      `Date: ${extracted.date}`,
      '',
      finalText
    ].join('\n');

    chunks.push(emailChunk);
  }

  return chunks;
}

/**
 * Validate Gmail thread for processing
 */
export function validateGmailThread(thread: GmailThread): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!thread.threadId) {
    errors.push('Thread ID is required');
  }

  if (!thread.emails || thread.emails.length === 0) {
    errors.push('Thread must contain at least one email');
  }

  if (thread.emails && thread.emails.length === 1) {
    warnings.push('Single-email thread - consider if this needs to be processed');
  }

  if (thread.emails && thread.emails.length > 50) {
    warnings.push('Very large thread - processing may be slow');
  }

  // Estimate total content size
  if (thread.emails) {
    const totalContent = thread.emails.map(e => extractEmailText(e).text).join('\n');
    const tokens = estimateTokenCount(totalContent);
    
    if (tokens > 10000) {
      warnings.push(`Large thread content (${tokens} tokens) - will use chunking`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Batch process multiple Gmail threads
 */
export async function batchProcessGmailThreads(
  threads: GmailThread[],
  options: {
    maxConcurrent?: number;
    skipValidation?: boolean;
  } = {}
): Promise<{
  processed: ProcessedGmailThread[];
  failed: Array<{ thread: GmailThread; error: string }>;
  stats: {
    totalThreads: number;
    successful: number;
    failed: number;
    totalTokens: number;
    avgTokensPerThread: number;
  };
}> {
  const maxConcurrent = options.maxConcurrent || 5;
  const processed: ProcessedGmailThread[] = [];
  const failed: Array<{ thread: GmailThread; error: string }> = [];

  // Process threads in batches
  for (let i = 0; i < threads.length; i += maxConcurrent) {
    const batch = threads.slice(i, i + maxConcurrent);
    
    const batchPromises = batch.map(async (thread) => {
      try {
        // Validate if not skipped
        if (!options.skipValidation) {
          const validation = validateGmailThread(thread);
          if (!validation.valid) {
            throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
          }
        }

        const result = await processGmailThread(thread);
        return { success: true as const, result, thread };
      } catch (error) {
        return {
          success: false as const,
          error: error instanceof Error ? error.message : 'Unknown error',
          thread
        };
      }
    });

    const batchResults = await Promise.all(batchPromises);
    
    batchResults.forEach(result => {
      if (result.success) {
        processed.push(result.result);
      } else {
        failed.push({ thread: result.thread, error: result.error });
      }
    });
  }

  // Calculate stats
  const totalTokens = processed.reduce((sum, p) => sum + p.totalTokens, 0);
  const stats = {
    totalThreads: threads.length,
    successful: processed.length,
    failed: failed.length,
    totalTokens,
    avgTokensPerThread: processed.length > 0 ? Math.round(totalTokens / processed.length) : 0
  };

  return { processed, failed, stats };
} 