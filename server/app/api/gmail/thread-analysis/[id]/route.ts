import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * GET /api/gmail/thread-analysis/[id]
 * Returns structured thread details (participants, emails) using normalized tables.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id: analysisId } = await params;
    const admin = createSupabaseAdminClient();

    // Get analysis to find thread_id
    const { data: analysis, error: analysisErr } = await admin
      .from('gmail_thread_analysis')
      .select('id, user_id, thread_id, thread_subject, participants_json, message_count')
      .eq('id', analysisId)
      .single();

    if (analysisErr || !analysis) {
      return NextResponse.json(
        { error: 'Thread analysis not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    if (analysis.user_id !== user.id) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: corsHeaders }
      );
    }

    // Get normalized thread and messages
    const { data: thread } = await admin
      .from('gmail_threads')
      .select('id, subject, participants_json, message_count, last_email_date')
      .eq('user_id', user.id)
      .eq('thread_id', analysis.thread_id)
      .single();

    if (thread) {
      const { data: messages } = await admin
        .from('gmail_messages')
        .select('gmail_message_id, is_sent, from_name, from_email, to_emails, date, subject, text_clean, snippet')
        .eq('thread_ref', thread.id)
        .order('date', { ascending: true });

      return NextResponse.json(
        {
          success: true,
          analysisId: analysis.id,
          threadId: analysis.thread_id,
          subject: thread.subject || analysis.thread_subject || 'No Subject',
          participants: thread.participants_json || analysis.participants_json || [],
          messageCount: thread.message_count || analysis.message_count || (messages?.length || 0),
          emails: (messages || []).map(m => ({
            id: m.gmail_message_id,
            from: m.from_name ? `${m.from_name} <${m.from_email}>` : m.from_email,
            to: Array.isArray(m.to_emails) && m.to_emails.length > 0
              ? m.to_emails.map((t: any) => (t.name ? `${t.name} <${t.email}>` : t.email)).join(', ')
              : 'Unknown',
            date: m.date,
            subject: m.subject || '',
            content: m.text_clean || '',
            direction: m.is_sent ? 'SENT BY USER' : 'RECEIVED'
          }))
        },
        { status: 200, headers: corsHeaders }
      );
    }

    // Fallback: normalized data missing, return minimal info
    return NextResponse.json(
      {
        success: true,
        analysisId: analysis.id,
        threadId: analysis.thread_id,
        subject: analysis.thread_subject || 'No Subject',
        participants: analysis.participants_json || [],
        messageCount: analysis.message_count || 0,
        emails: []
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    console.error('[Gmail Thread Analysis by ID] Request failed:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to fetch thread details' },
      { status: 500, headers: corsHeaders }
    );
  }
} 