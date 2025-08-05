import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/gmail/webhook
 * 
 * Receives Gmail push notifications from Google Cloud Pub/Sub
 * This is called whenever a user's Gmail mailbox changes
 * 9
 * TODO: Make sure we turn on auth (on the google cloud subscription) eventually for requests we receive to the webhook so we know they are legit
 */
export async function POST(req: NextRequest) {
  try {
    console.log('[Gmail Webhook] Received push notification');
    
    // Parse the Pub/Sub message
    const body = await req.json();
    
    if (!body.message || !body.message.data) {
      console.error('[Gmail Webhook] Invalid notification format:', body);
      return NextResponse.json(
        { error: 'Invalid notification format' },
        { status: 400, headers: corsHeaders }
      );
    }

    // Decode the base64url-encoded message data
    const messageData = JSON.parse(
      Buffer.from(body.message.data, 'base64').toString('utf-8')
    );

    console.log('[Gmail Webhook] Decoded message:', messageData);

    // Validate required fields
    if (!messageData.emailAddress || !messageData.historyId) {
      console.error('[Gmail Webhook] Missing required fields:', messageData);
      return NextResponse.json(
        { error: 'Missing required fields in notification' },
        { status: 400, headers: corsHeaders }
      );
    }

    // Store the notification in database
    const admin = createSupabaseAdminClient();
    
    const { data: notificationId, error } = await admin.rpc('store_gmail_push_notification', {
      p_message_id: body.message.messageId,
      p_publish_time: new Date(body.message.publishTime).toISOString(),
      p_email_address: messageData.emailAddress,
      p_history_id: parseInt(messageData.historyId)
    });

    if (error) {
      console.error('[Gmail Webhook] Failed to store notification:', error);
      return NextResponse.json(
        { error: 'Failed to store notification' },
        { status: 500, headers: corsHeaders }
      );
    }

    console.log(`[Gmail Webhook] Stored notification ${notificationId} for ${messageData.emailAddress}`);

    // Process the notification asynchronously (don't block the webhook response)
    // Note: In a production environment, you might want to use a queue system
    setImmediate(() => {
      processGmailNotification(notificationId, messageData).catch(error => {
        console.error('[Gmail Webhook] Error processing notification:', error);
      });
    });

    // Acknowledge the notification
    return NextResponse.json(
      { success: true, message: 'Notification received' },
      { status: 200, headers: corsHeaders }
    );

  } catch (error: unknown) {
    console.error('[Gmail Webhook] Request failed:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process webhook'
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * Process Gmail notification asynchronously
 */
async function processGmailNotification(notificationId: string, messageData: any) {
  try {
    console.log(`[Gmail Webhook] Processing notification ${notificationId}`);
    
    const admin = createSupabaseAdminClient();
    
    // Get the notification details with user info
    const { data: notifications, error: fetchError } = await admin
      .from('gmail_push_notifications')
      .select('*, user_id')
      .eq('id', notificationId)
      .single();

    if (fetchError || !notifications || !notifications.user_id) {
      throw new Error(`Failed to fetch notification or no user found: ${fetchError?.message}`);
    }

    console.log(`[Gmail Webhook] Processing for user ${notifications.user_id}`);

    // TODO: Here you would normally:
    // 1. Get the user's Gmail tokens
    // 2. Use Gmail History API to get what actually changed
    // 3. Filter for sent emails
    // 4. Extract email data and store it where you want
    // 
    // For now, we'll just mark as processed since you don't want 
    // the email content storage implemented yet

    // Mark notification as processed
    const { error: markError } = await admin.rpc('mark_gmail_notification_processed', {
      p_notification_id: notificationId,
      p_error_message: null
    });

    if (markError) {
      throw new Error(`Failed to mark notification as processed: ${markError.message}`);
    }

    console.log(`[Gmail Webhook] Successfully processed notification ${notificationId}`);

  } catch (error) {
    console.error(`[Gmail Webhook] Error processing notification ${notificationId}:`, error);
    
    // Mark as processed with error
    const admin = createSupabaseAdminClient();
    await admin.rpc('mark_gmail_notification_processed', {
      p_notification_id: notificationId,
      p_error_message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
} 