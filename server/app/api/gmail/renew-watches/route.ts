import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { gmailService } from '@/lib/services/email/gmail-service';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/gmail/renew-watches
 * 
 * Scheduled task to renew expiring Gmail watches
 * This should be called periodically (e.g., daily) by a cron job
 * 
 * NOTE: In production, you should protect this endpoint with a secret token
 */
export async function POST(req: NextRequest) {
  try {
    console.log('[Gmail Watch Renewal] Starting scheduled watch renewal...');

    // Optional: Verify cron secret to prevent unauthorized access
    const cronSecret = req.headers.get('x-cron-secret');
    const expectedSecret = process.env.CRON_SECRET;
    
    if (expectedSecret && cronSecret !== expectedSecret) {
      console.error('[Gmail Watch Renewal] Invalid cron secret');
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Renew expiring watches
    const result = await gmailService.renewExpiringWatches();

    console.log(`[Gmail Watch Renewal] Completed: ${result.renewed} renewed, ${result.errors.length} errors`);

    if (result.errors.length > 0) {
      console.error('[Gmail Watch Renewal] Errors encountered:', result.errors);
    }

    return NextResponse.json(
      { 
        success: true,
        renewed_count: result.renewed,
        error_count: result.errors.length,
        errors: result.errors,
        message: `Renewal completed: ${result.renewed} watches renewed`
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Watch Renewal] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to renew watches'
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * GET /api/gmail/renew-watches
 * 
 * Get information about watches that need renewal (for debugging)
 */
export async function GET(req: NextRequest) {
  try {
    console.log('[Gmail Watch Renewal] Checking for expiring watches...');

    // Optional: Verify admin access for debugging endpoint
    const debugSecret = req.headers.get('x-debug-secret');
    const expectedSecret = process.env.DEBUG_SECRET || process.env.CRON_SECRET;
    
    if (expectedSecret && debugSecret !== expectedSecret) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Get expiring watches without renewing them
    const admin = createSupabaseAdminClient();
    const { data: expiringWatches, error } = await admin.rpc('get_expiring_gmail_watches');

    if (error) {
      return NextResponse.json(
        { 
          success: false,
          error: error.message
        },
        { status: 500, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { 
        success: true,
        expiring_watches: expiringWatches || [],
        count: expiringWatches?.length || 0,
        message: `Found ${expiringWatches?.length || 0} watches that need renewal`
      },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Watch Renewal GET] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get expiring watches'
      },
      { status: 500, headers: corsHeaders }
    );
  }
} 