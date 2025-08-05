# Gmail Push Notifications Setup

This guide explains how to set up real-time Gmail push notifications to capture sent emails automatically.

## Architecture Overview

```
User sends email → Gmail → Google Cloud Pub/Sub → Your webhook → Database → Processing
```

When a user sends an email:
1. Gmail detects the change and sends a notification to your Pub/Sub topic
2. Google Cloud Pub/Sub delivers the notification to your webhook endpoint
3. Your webhook stores the notification and processes it asynchronously
4. The system identifies sent emails and makes them available for processing

## Prerequisites

1. **Google Cloud Project** with Pub/Sub API enabled
2. **Gmail API** already configured (you have this)
3. **HTTPS endpoint** for webhooks (required by Google Cloud Pub/Sub)

## Step 1: Google Cloud Pub/Sub Setup

### 1.1 Create Topic

```bash
# Using gcloud CLI
gcloud pubsub topics create gmail-notifications

# Or use the Google Cloud Console
# Navigation: Cloud Pub/Sub > Topics > Create Topic
# Topic ID: gmail-notifications
```

### 1.2 Create Subscription

You can use either **Push** (recommended) or **Pull** subscription:

#### Option A: Push Subscription (Recommended)
```bash
gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint=https://yourdomain.com/api/gmail/webhook
```

#### Option B: Pull Subscription (Alternative)
```bash
gcloud pubsub subscriptions create gmail-pull-sub \
  --topic=gmail-notifications
```

### 1.3 Grant Gmail Permissions

Grant Gmail the ability to publish to your topic:

```bash
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher
```

## Step 2: Environment Variables

Add these environment variables to your `.env.local`:

```env
# Google Cloud Pub/Sub
GOOGLE_PUBSUB_TOPIC=projects/YOUR_PROJECT_ID/topics/gmail-notifications

# Optional: Secure your cron endpoints
CRON_SECRET=your-secure-random-string
DEBUG_SECRET=your-debug-secret

# Your existing Gmail API variables
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=your-redirect-uri
```

## Step 3: Webhook Endpoint

The webhook endpoint is already created at `/api/gmail/webhook`. It:

- Receives notifications from Google Cloud Pub/Sub
- Validates the notification format
- Stores notifications in the database
- Processes them asynchronously

### Webhook URL
```
https://yourdomain.com/api/gmail/webhook
```

## Step 4: Testing the System

### 4.1 Connect Gmail Account
```bash
# Use your existing Gmail connection flow
curl -X POST "https://yourdomain.com/api/gmail/auth" \
  -H "Authorization: Bearer YOUR_SUPABASE_TOKEN"
```

### 4.2 Set Up Watch
```bash
# Check if watch is active
curl -X GET "https://yourdomain.com/api/gmail/watch" \
  -H "Authorization: Bearer YOUR_SUPABASE_TOKEN"

# Start watch (should happen automatically after connection)
curl -X POST "https://yourdomain.com/api/gmail/watch" \
  -H "Authorization: Bearer YOUR_SUPABASE_TOKEN"
```

### 4.3 Send Test Email
1. Send an email from the connected Gmail account
2. Check your logs for webhook notifications
3. Verify notifications are stored in the database

### 4.4 Check Database
```sql
-- Check watch requests
SELECT * FROM gmail_watch_requests WHERE is_active = true;

-- Check notifications
SELECT * FROM gmail_push_notifications ORDER BY received_at DESC LIMIT 10;

-- Check history events
SELECT * FROM gmail_history_events ORDER BY processed_at DESC LIMIT 10;
```

## Step 5: Scheduled Watch Renewal

Gmail watches expire every 7 days and must be renewed. Set up a cron job:

### Option A: Vercel Cron Jobs
Add to `vercel.json`:
```json
{
  "crons": [
    {
      "path": "/api/gmail/renew-watches",
      "schedule": "0 2 * * *"
    }
  ]
}
```

### Option B: External Cron Service
```bash
# Daily at 2 AM
curl -X POST "https://yourdomain.com/api/gmail/renew-watches" \
  -H "x-cron-secret: your-cron-secret"
```

## API Endpoints

### Gmail Watch Management
- `GET /api/gmail/watch` - Check watch status
- `POST /api/gmail/watch` - Start watch
- `DELETE /api/gmail/watch` - Stop watch

### Webhooks & Maintenance
- `POST /api/gmail/webhook` - Receive push notifications
- `POST /api/gmail/renew-watches` - Renew expiring watches
- `GET /api/gmail/renew-watches` - Check expiring watches

## Database Tables

### gmail_watch_requests
Tracks active watch requests for users.

### gmail_push_notifications
Logs all incoming push notifications from Gmail.

### gmail_history_events
Stores processed history events (what actually changed).

## Monitoring & Debugging

### Check Watch Status
```bash
curl -X GET "https://yourdomain.com/api/gmail/watch" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Check Expiring Watches
```bash
curl -X GET "https://yourdomain.com/api/gmail/renew-watches" \
  -H "x-debug-secret: your-debug-secret"
```

### Logs to Monitor
- `[Gmail Watch]` - Watch setup/renewal
- `[Gmail Webhook]` - Incoming notifications
- `[Gmail Callback]` - Auto-setup on connection

## Troubleshooting

### Common Issues

1. **Webhook not receiving notifications**
   - Verify HTTPS endpoint is accessible
   - Check Pub/Sub subscription configuration
   - Ensure Gmail permissions are granted

2. **Watch setup fails**
   - Verify `GOOGLE_PUBSUB_TOPIC` environment variable
   - Check Gmail API permissions
   - Ensure tokens are valid

3. **Notifications not processed**
   - Check `gmail_push_notifications` table
   - Verify user_id mapping in notifications
   - Review error_message field

### Debug Commands
```bash
# Test webhook locally (use ngrok for HTTPS)
ngrok http 3000
# Update subscription endpoint to ngrok URL

# Check Gmail API quotas
# Google Cloud Console > APIs & Services > Quotas

# Verify Pub/Sub permissions
gcloud pubsub topics get-iam-policy gmail-notifications
```

## Next Steps

This implementation provides the infrastructure for capturing Gmail notifications. To complete the system:

1. **Process History Events**: Use Gmail History API to get actual email changes
2. **Filter Sent Emails**: Identify which changes are sent emails
3. **Extract Email Data**: Get email content, threads, participants
4. **Store in Knowledge Base**: Save processed emails where you want them

The notification processing function in `/api/gmail/webhook/route.ts` includes TODOs for these next steps. 