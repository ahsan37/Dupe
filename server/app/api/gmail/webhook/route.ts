import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { gmailService } from '@/lib/services/email/gmail-service';

export async function OPTIONS() {
  return handleOptionsRequest();
}

/**
 * POST /api/gmail/webhook
 * 
 * Receives Gmail push notifications from Google Cloud Pub/Sub
 * This is called whenever a user's Gmail mailbox changes
 * 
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
    console.log('[Gmail Webhook] Processing notification:', notificationId)
    
    // Extract email address and history ID from message data
    const { emailAddress, historyId } = messageData
    
    if (!emailAddress || !historyId) {
      console.error('[Gmail Webhook] Invalid message data:', messageData)
      return
    }

    console.log(`[Gmail Webhook] Processing history changes for ${emailAddress}, historyId: ${historyId}`)

    const admin = createSupabaseAdminClient()

    // Find the user and Gmail connection for this email address
    const { data: connections, error: connectionError } = await admin
      .from('gmail_connections')
      .select('user_id')
      .eq('email', emailAddress)
      .eq('sync_enabled', true)
      .limit(1)

    if (connectionError || !connections || connections.length === 0) {
      console.error('[Gmail Webhook] No active Gmail connection found for:', emailAddress)
      return
    }

    const userId = connections[0].user_id

    // Get the last processed history ID for this user
    const lastHistoryId = await gmailService.getLastHistoryId(userId)
    
    if (!lastHistoryId) {
      console.log('[Gmail Webhook] No previous history ID found, skipping processing for safety')
      return
    }

    console.log(`[Gmail Webhook] Processing history from ${lastHistoryId} to ${historyId}`)

    // Process Gmail history with enhanced tracking
    const result = await gmailService.processGmailHistory(
      userId,
      lastHistoryId,
      historyId.toString()
    )

    if (result.success) {
      console.log(`[Gmail Webhook] Successfully processed: ${result.sentEmails.length} sent emails, ${result.trackedResponses.length} tracked responses`)
      
      // Log summary of processed items
      if (result.sentEmails.length > 0) {
        console.log('[Gmail Webhook] Sent emails processed:')
        result.sentEmails.forEach((email, idx) => {
          console.log(`  ${idx + 1}. Thread: ${email.threadId}, Subject: ${email.subject}`)
        })
      }
      
      if (result.trackedResponses.length > 0) {
        console.log('[Gmail Webhook] Tracked responses processed:')
        result.trackedResponses.forEach((response, idx) => {
          console.log(`  ${idx + 1}. Thread: ${response.threadId}, From: ${response.newMessage.from}`)
        })
      }

      // Update the last processed history ID
      await gmailService.updateLastHistoryId(userId, historyId.toString())
    } else {
      console.error('[Gmail Webhook] Failed to process history:', result.error)
    }

  } catch (error) {
    console.error('[Gmail Webhook] Error processing notification:', error)
  }
} 