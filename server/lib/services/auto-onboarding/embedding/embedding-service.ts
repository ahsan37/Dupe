/**
 * Embedding Service for Auto-Onboarding
 * 
 * Simple approach for Shackleton email testing:
 * - One thread = One chunk
 * - Combine all emails in thread with date, subject, full_text
 * - Generate embeddings using existing Voyage integration
 */

import { pineconeService } from '@/lib/services/pinecone/pinecone-service';
import type { EmbeddingPoint } from '@/lib/types/clustering';
import type { ExtractedContent } from '@/lib/types/auto-onboarding';

interface ShackletonEmail {
  id: string;
  subject: string;
  from: string;
  to?: string[];
  cc?: string[];
  date: string;
  snippet?: string;
  full_text?: string;
}

interface ShackletonEmailThread {
  threadId: string;
  subject: string;
  participants: string[];
  lastEmailDate: string;
  emails: ShackletonEmail[];
}

export class EmbeddingService {
  private static readonly DEFAULT_BATCH_SIZE = 100;
  private static readonly MAX_CONCURRENT_BATCHES = 3;

  static chunkShackletonEmailsByThread(
    emailData: ShackletonEmailThread[], 
    userId: string, 
    dupeId: string
  ): ExtractedContent[] {
    console.log(`📧 Chunking ${emailData.length} Shackleton email threads...`);
    
    const extractedContent: ExtractedContent[] = [];
    
    for (const thread of emailData) {
      const emailSections: string[] = [];
      
      // Add each email in chronological order - only subject, date, and full_text
      const sortedEmails = thread.emails.sort((a, b) => 
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      
      sortedEmails.forEach((email, index) => {
        if (index > 0) {
          emailSections.push(''); 
        }
        
        emailSections.push(`SUBJECT: ${email.subject}`);
        emailSections.push(`DATE: ${email.date}`);
        emailSections.push(''); 
        
        const content = email.full_text || email.snippet || '';
        emailSections.push(content.trim());
      });
      
      const chunkText = emailSections.join('\n');
      
      extractedContent.push({
        id: `shackleton-thread-${thread.threadId}`,
        userId,
        dupeId,
        serviceType: 'gmail',
        sourceId: thread.threadId,
        content: chunkText,
        title: thread.subject,
        metadata: {
          extractedAt: new Date().toISOString(),
          contentType: 'email_thread',
          size: chunkText.length,
          confidence: 1.0,
          threadId: thread.threadId,
          emailCount: thread.emails.length,
          participants: thread.participants.join(', '),
          lastEmailDate: thread.lastEmailDate
        }
      });
    }
    
    console.log(`Created ${extractedContent.length} thread chunks`);
    
    const totalEmails = emailData.reduce((sum, thread) => sum + thread.emails.length, 0);
    const avgEmailsPerThread = totalEmails / emailData.length;
    const contentLengths = extractedContent.map(item => item.content.length);
    const avgContentLength = contentLengths.reduce((sum, len) => sum + len, 0) / contentLengths.length;
    
    console.log(`Chunking stats:`);
    console.log(`   • ${emailData.length} threads → ${extractedContent.length} chunks`);
    console.log(`   • ${totalEmails} total emails (avg ${avgEmailsPerThread.toFixed(1)} per thread)`);
    console.log(`   • Average chunk length: ${Math.round(avgContentLength)} characters`);
    
    return extractedContent;
  }


  async generateEmbeddings(
    content: ExtractedContent[], 
    batchSize: number = EmbeddingService.DEFAULT_BATCH_SIZE
  ): Promise<EmbeddingPoint[]> {
    console.log(`Generating embeddings for ${content.length} content chunks...`);
    console.log(`Using batch size: ${batchSize}, max concurrent: ${EmbeddingService.MAX_CONCURRENT_BATCHES}`);
    
    if (content.length === 0) {
      return [];
    }

    try {
      const texts = content.map(item => item.content);
      
      if (texts.length <= batchSize) {
        console.log(`Small dataset (${texts.length} items), processing in single batch...`);
        const embeddings = await this.generateEmbeddingBatch(texts);
        return this.createEmbeddingPoints(content, embeddings);
      }

      console.log(`Large dataset detected, processing in batches of ${batchSize}...`);
      
      const batches: string[][] = [];
      for (let i = 0; i < texts.length; i += batchSize) {
        batches.push(texts.slice(i, i + batchSize));
      }
      
      console.log(`Created ${batches.length} batches`);

      const allEmbeddings: number[][] = [];
      
      for (let i = 0; i < batches.length; i += EmbeddingService.MAX_CONCURRENT_BATCHES) {
        const concurrentBatches = batches.slice(i, i + EmbeddingService.MAX_CONCURRENT_BATCHES);
        
        console.log(`Processing batches ${i + 1}-${Math.min(i + concurrentBatches.length, batches.length)} of ${batches.length}...`);
        
        const batchPromises = concurrentBatches.map((batch, batchIndex) => 
          this.generateEmbeddingBatch(batch, i + batchIndex + 1)
        );
        
        const batchResults = await Promise.all(batchPromises);
        
        for (const batchEmbeddings of batchResults) {
          allEmbeddings.push(...batchEmbeddings);
        }
        
        if (i + EmbeddingService.MAX_CONCURRENT_BATCHES < batches.length) {
          console.log('Pausing briefly between batch groups...');
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      console.log(`Generated ${allEmbeddings.length} total embeddings`);
      return this.createEmbeddingPoints(content, allEmbeddings);

    } catch (error) {
      console.error('Embedding generation failed:', error);
      throw new Error(`Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async generateEmbeddingBatch(texts: string[], batchNumber?: number): Promise<number[][]> {
    const batchLabel = batchNumber ? ` (batch ${batchNumber})` : '';
    console.log(`   Calling Voyage AI for ${texts.length} texts${batchLabel}...`);
    
    try {
      const embeddings = await pineconeService.generateDenseEmbeddings(texts);
      console.log(`   Received ${embeddings.length} embeddings${batchLabel}`);
      return embeddings;
    } catch (error) {
      console.error(`   Batch failed${batchLabel}:`, error);
      throw error;
    }
  }

  private createEmbeddingPoints(content: ExtractedContent[], embeddings: number[][]): EmbeddingPoint[] {
    console.log(`Creating EmbeddingPoints from ${content.length} content items and ${embeddings.length} embeddings...`);
    
    const embeddingPoints: EmbeddingPoint[] = [];
    
    content.forEach((item, index) => {
      if (index < embeddings.length) {
        const embeddingPoint: EmbeddingPoint = {
          id: item.id, // Use the original content ID
          vector: embeddings[index],
          metadata: {
            originalId: item.id, // Keep a record of the original ID
            content: item.content.substring(0, 500), 
            source: `Gmail Thread: ${item.title}`,
            userId: item.userId,
            dupeId: item.dupeId
          }
        };
        
        embeddingPoints.push(embeddingPoint);
      }
    });

    console.log(`Created ${embeddingPoints.length} EmbeddingPoints`);
    console.log('Sample EmbeddingPoint:');
    if (embeddingPoints.length > 0) {
      const sample = embeddingPoints[0];
      console.log(`   • ID: ${sample.id}`);
      console.log(`   • Vector length: ${sample.vector.length}`);
      console.log(`   • Source: ${sample.metadata.source}`);
      console.log(`   • Content preview: "${sample.metadata.content.substring(0, 100)}..."`);
    }

    return embeddingPoints;
  }
}

