import { embeddingService } from '@/lib/services/embeddings';
import type { EmbeddingPoint } from '@/lib/types/clustering';
import type { ExtractedContent } from '@/lib/types/auto-onboarding';



export class ClusteringEmbeddingService {
  private static readonly DEFAULT_BATCH_SIZE = 100;
  private static readonly MAX_CONCURRENT_BATCHES = 3;


  async generateEmbeddings(
    content: ExtractedContent[], 
    batchSize: number = ClusteringEmbeddingService.DEFAULT_BATCH_SIZE
  ): Promise<EmbeddingPoint[]> {
    console.log(`[clustering-embedding-service] Generating embeddings for ${content.length} content chunks...`);
    
    if (content.length === 0) {
      return [];
    }

    try {
      const texts = content.map(item => item.content);
      
      if (texts.length <= batchSize) {
        const embeddings = await this.generateEmbeddingBatch(texts);
        return this.createEmbeddingPoints(content, embeddings);
      }
      
      const batches: string[][] = [];
      for (let i = 0; i < texts.length; i += batchSize) {
        batches.push(texts.slice(i, i + batchSize));
      }
      
      const allEmbeddings: number[][] = [];
      
      for (let i = 0; i < batches.length; i += ClusteringEmbeddingService.MAX_CONCURRENT_BATCHES) {
        const concurrentBatches = batches.slice(i, i + ClusteringEmbeddingService.MAX_CONCURRENT_BATCHES);
        
        const batchPromises = concurrentBatches.map((batch, batchIndex) => 
          this.generateEmbeddingBatch(batch, i + batchIndex + 1)
        );
        
        const batchResults = await Promise.all(batchPromises);
        
        for (const batchEmbeddings of batchResults) {
          allEmbeddings.push(...batchEmbeddings);
        }
        
        if (i + ClusteringEmbeddingService.MAX_CONCURRENT_BATCHES < batches.length) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      console.log(`[clustering-embedding-service] Generated ${allEmbeddings.length} total embeddings`);
      return this.createEmbeddingPoints(content, allEmbeddings);

    } catch (error) {
      console.error('[clustering-embedding-service] Embedding generation failed:', error);
      throw new Error(`Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }




  private async generateEmbeddingBatch(texts: string[], batchNumber?: number): Promise<number[][]> {
    try {
      const embeddings = await embeddingService.generateDenseEmbeddings(texts);
      return embeddings;
    } catch (error) {
      console.error(`[clustering-embedding-service] Batch ${batchNumber || ''} failed:`, error);
      throw error;
    }
  }


// adds context to the embedddings 
  private createEmbeddingPoints(content: ExtractedContent[], embeddings: number[][]): EmbeddingPoint[] {
    const embeddingPoints: EmbeddingPoint[] = [];
    
    content.forEach((item, index) => {
      if (index < embeddings.length) {
        const embeddingPoint: EmbeddingPoint = {
          id: item.id, 
          vector: embeddings[index],
          metadata: {
            originalId: item.id, 
            content: item.content.substring(0, 8000), 
            subjects: this.extractSubjects(item.content),
            source: `Gmail Thread: ${item.title}`,
            dupeId: item.dupeId
          }
        };
        
        embeddingPoints.push(embeddingPoint);
      }
    });

    console.log(`[clustering-embedding-service] Created ${embeddingPoints.length} EmbeddingPoints`);

    return embeddingPoints;
  }

  /**
   * Extract subject lines from combined email content
   * Handles the format: "Subject\nBody\n\n---\n\nRe: Subject\nBody..."
   */
  private extractSubjects(combinedContent: string): string[] {
    const subjects: string[] = [];
    
    // Split by email separator
    const emailBlocks = combinedContent.split('\n\n---\n\n');
    
    for (const block of emailBlocks) {
      // Get first line as subject (before first \n)
      const lines = block.trim().split('\n');
      if (lines.length > 0) {
        const subject = lines[0].trim();
        if (subject && subject.length > 0) {
          subjects.push(subject);
        }
      }
    }
    
    return subjects;
  }
}

