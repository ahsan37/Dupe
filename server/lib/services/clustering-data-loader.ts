import * as fs from 'fs';
import * as path from 'path';
import { GmailService } from './gmail-service';
import type { ExtractedContent } from '@/lib/types/auto-onboarding';

export interface ClusteringDataItem {
  id: string;
  title: string;
  content: string;
  source: 'gmail' | 'test-data';
  metadata?: {
    from?: string;
    to?: string[];
    date?: string;
    threadId?: string;
    participants?: string[];
  };
}

export interface LoadDataResult {
  success: boolean;
  data: ClusteringDataItem[];
  error?: string;
  sourceInfo: {
    source: 'gmail' | 'test-data';
    totalItems: number;
    timeRange?: string;
  };
}

export class ClusteringDataLoader {
  private gmailService: GmailService;

  constructor() {
    this.gmailService = new GmailService();
  }

  async loadGmailData(userId: string): Promise<LoadDataResult> {
    try {
      console.log(`[clustering-data-loader.ts] Loading Gmail data for user ${userId}...`);
            const hasConnection = await this.gmailService.hasGmailConnected(userId);
      if (!hasConnection) {
        return {
          success: false,
          data: [],
          error: 'No Gmail connection found. Please connect Gmail first.',
          sourceInfo: {
            source: 'gmail',
            totalItems: 0
          }
        };
      }
      const tokens = await this.gmailService.getValidGmailTokens(userId);
      if (!tokens) {
        return {
          success: false,
          data: [],
          error: 'Gmail tokens are invalid. Please reconnect Gmail.',
          sourceInfo: {
            source: 'gmail',
            totalItems: 0
          }
        };
      }

      console.log(`[clustering-data-loader.ts] Fetching Gmail threads...`);
      const threads = await this.gmailService.getThreadsFromLastMonth(tokens.accessToken, tokens.refreshToken);
      
      if (threads.length === 0) {
        return {
          success: false,
          data: [],
          error: 'No Gmail threads found. Make sure you have email conversations from the last 60 days.',
          sourceInfo: {
            source: 'gmail',
            totalItems: 0,
            timeRange: 'last 60 days'
          }
        };
      }

      console.log(`[clustering-data-loader.ts] Processing ${threads.length} Gmail threads...`);
      
      const clusteringData: ClusteringDataItem[] = threads.map(thread => {
        const combinedText = thread.emails
          .map(email => {
            const extracted = this.gmailService.extractEmailText(email);
            return `${extracted.subject}\n${extracted.text}`;
          })
          .join('\n\n---\n\n');

        return {
          id: thread.threadId,
          title: thread.subject,
          content: combinedText,
          source: 'gmail',
          metadata: {
            threadId: thread.threadId,
            participants: thread.participants,
            date: thread.lastEmailDate
          }
        };
      });

      console.log(`[clustering-data-loader.ts] Successfully loaded ${clusteringData.length} Gmail threads`);
      
      return {
        success: true,
        data: clusteringData,
        sourceInfo: {
          source: 'gmail',
          totalItems: clusteringData.length,
          timeRange: 'last 60 days'
        }
      };

    } catch (error) {
      console.error('[ClusteringDataLoader] Gmail data loading failed:', error);
      return {
        success: false,
        data: [],
        error: error instanceof Error ? error.message : 'Unknown error loading Gmail data',
        sourceInfo: {
          source: 'gmail',
          totalItems: 0
        }
      };
    }
  }

  async loadTestData(): Promise<LoadDataResult> {
    try {
      console.log(`[clustering-data-loader.ts] Loading Shackleton test data...`);
              const testDataPath = path.join(process.cwd(), 'lib', 'utils', 'shackleton-s-month-threads.json');
      
      if (!fs.existsSync(testDataPath)) {
        return {
          success: false,
          data: [],
          error: `Test data file not found: ${testDataPath}`,
          sourceInfo: {
            source: 'test-data',
            totalItems: 0
          }
        };
      }

      const rawData = fs.readFileSync(testDataPath, 'utf-8');
      const testThreads = JSON.parse(rawData) as Array<{
        threadId: string;
        subject: string;
        emails: Array<{
          subject: string;
          full_text: string;
        }>;
        participants: string[];
        lastEmailDate: string;
      }>;

      console.log(`[clustering-data-loader.ts] Found ${testThreads.length} test threads`);

      const clusteringData: ClusteringDataItem[] = testThreads.map(thread => {
        const combinedText = thread.emails
          .map((email) => `${email.subject}\n${email.full_text}`)
          .join('\n\n---\n\n');

        return {
          id: thread.threadId,
          title: thread.subject,
          content: combinedText,
          source: 'test-data',
          metadata: {
            threadId: thread.threadId,
            participants: thread.participants,
            date: thread.lastEmailDate
          }
        };
      });

      console.log(`[clustering-data-loader.ts] Successfully loaded ${clusteringData.length} test threads`);
      
      return {
        success: true,
        data: clusteringData,
        sourceInfo: {
          source: 'test-data',
          totalItems: clusteringData.length,
          timeRange: 'Shackleton email archive'
        }
      };

    } catch (error) {
      console.error('[ClusteringDataLoader] Test data loading failed:', error);
      return {
        success: false,
        data: [],
        error: error instanceof Error ? error.message : 'Unknown error loading test data',
        sourceInfo: {
          source: 'test-data',
          totalItems: 0
        }
      };
    }
  }

  async loadData(source: 'gmail' | 'test-data', userId?: string): Promise<LoadDataResult> {
    switch (source) {
      case 'gmail':
        if (!userId) {
          return {
            success: false,
            data: [],
            error: 'User ID is required for Gmail data loading',
            sourceInfo: {
              source: 'gmail',
              totalItems: 0
            }
          };
        }
        return this.loadGmailData(userId);
      
      case 'test-data':
        return this.loadTestData();
      
      default:
        return {
          success: false,
          data: [],
          error: `Unknown data source: ${source}`,
          sourceInfo: {
            source: source,
            totalItems: 0
          }
        };
    }
  }

 
  convertToExtractedContent(data: ClusteringDataItem[], dupeId: string): ExtractedContent[] {
    return data.map(item => ({
      id: item.id,
      content: item.content,
      dupeId: dupeId,
      serviceType: 'gmail' as const, 
      title: item.title
    }));
  }
} 