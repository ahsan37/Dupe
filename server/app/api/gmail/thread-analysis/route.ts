import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { threadAnalysisService } from '@/lib/services/email/thread-analysis-service';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/gmail/thread-analysis
 * 
 * Get Gmail thread analysis results for the authenticated user
 * Shows relevance, sensitivity, and knowledge base categorization results
 * Note: KB categorization only considers user's owned knowledge bases (not shared ones)
 */
export async function GET(req: NextRequest) {
  try {
    const authToken = extractAuthToken(req);
    if (!authToken) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { user } = await authenticateUserAndGetClient(authToken);
    if (!user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Get query parameters
    const { searchParams } = new URL(req.url);
    const relevantOnly = searchParams.get('relevant_only') === 'true';

    console.log(`[Gmail Thread Analysis] Fetching analyses for user ${user.id}, relevantOnly: ${relevantOnly}`);

    // Get thread analyses from service
    const analyses = await threadAnalysisService.getUserThreadAnalyses(user.id, relevantOnly);

    // Fetch last-email details from normalized tables to avoid frontend parsing
    const admin = createSupabaseAdminClient();

    // Build a map of thread_id -> last email info
    const threadIds = analyses.map((a: any) => a.thread_id).filter(Boolean);
    const lastEmailByThread: Record<string, { fromName: string | null; fromEmail: string; snippet: string; date: string } | undefined> = {};

    if (threadIds.length > 0) {
      // Get thread rows for these ids
      const { data: threads } = await admin
        .from('gmail_threads')
        .select('id, thread_id')
        .eq('user_id', user.id)
        .in('thread_id', Array.from(new Set(threadIds)));

      const threadRefById: Record<string, string> = {};
      (threads || []).forEach((t: any) => { threadRefById[t.thread_id] = t.id; });

      // For each thread, fetch the last message (date desc)
      for (const tid of Object.keys(threadRefById)) {
        const { data: lastMsgs } = await admin
          .from('gmail_messages')
          .select('from_name, from_email, text_clean, date')
          .eq('thread_ref', threadRefById[tid])
          .order('date', { ascending: false })
          .limit(1);

        const m = lastMsgs?.[0];
        if (m) {
          const words = (m.text_clean || '').trim().split(/\s+/);
          const snippet = words.length <= 20 ? (m.text_clean || '') : words.slice(0, 20).join(' ') + '...';
          lastEmailByThread[tid] = {
            fromName: m.from_name,
            fromEmail: m.from_email,
            snippet,
            date: m.date
          };
        }
      }
    }

    // Calculate stats
    const totalAnalyses = analyses.length;
    const relevantCount = analyses.filter((a: any) => a.is_relevant === true).length;
    const sensitiveCount = analyses.filter((a: any) => a.is_sensitive === true).length;
    const withKBMatches = analyses.filter((a: any) => {
      try {
        const matches = JSON.parse(a.matching_knowledge_bases || '[]');
        return Array.isArray(matches) && matches.length > 0;
      } catch {
        return false;
      }
    }).length;

    console.log(`[Gmail Thread Analysis] Found ${totalAnalyses} analyses for user`);

    return NextResponse.json(
      { 
        success: true,
        analyses: analyses.map((analysis: any) => {
          // Safely parse matching_knowledge_bases JSON
          let matches = [] as any[];
          try {
            matches = JSON.parse(analysis.matching_knowledge_bases || '[]');
            if (!Array.isArray(matches)) {
              matches = [];
            }
          } catch (error) {
            console.warn(`[Gmail Thread Analysis] Invalid JSON in matching_knowledge_bases for analysis ${analysis.id}:`, error);
            matches = [];
          }

          const lastEmail = lastEmailByThread[analysis.thread_id];

          return {
            id: analysis.id,
            threadId: analysis.thread_id,
            subject: analysis.thread_subject,
            participants: analysis.participants_json || analysis.thread_participants,
            threadContent: analysis.thread_content,
            relevance: {
              isRelevant: analysis.is_relevant,
              score: analysis.relevance_score,
              reasoning: analysis.relevance_reasoning
            },
            sensitivity: {
              isSensitive: analysis.is_sensitive,
              score: analysis.sensitivity_score,
              reasoning: analysis.sensitivity_reasoning
            },
            knowledgeBaseCategorization: {
              matches: matches,
              reasoning: analysis.kb_categorization_reasoning
            },
            analysisStatus: analysis.analysis_status,
            processedAt: analysis.processed_at,
            lastEmail: lastEmail ? {
              fromName: lastEmail.fromName,
              fromEmail: lastEmail.fromEmail,
              snippet: lastEmail.snippet,
              date: lastEmail.date
            } : null
          };
        }),
        stats: {
          total: totalAnalyses,
          relevant: relevantCount,
          sensitive: sensitiveCount,
          withKBMatches: withKBMatches
        }
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Thread Analysis] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch thread analyses'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 