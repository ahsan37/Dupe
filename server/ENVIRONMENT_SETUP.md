# Environment Setup for Gmail Integration

## Required Environment Variables

Create a `.env.local` file in the `server` directory with the following variables:

```bash
# Google OAuth Configuration (for Gmail integration)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5173/gmail/callback

# Google Cloud Pub/Sub Configuration (for Gmail push notifications)
GOOGLE_PUBSUB_TOPIC_NAME=projects/your-project-id/topics/gmail-notifications

# Webhook Security (optional but recommended)
CRON_SECRET=your-secure-random-string-for-cron-jobs
DEBUG_SECRET=your-secure-random-string-for-debug-endpoints

# Supabase Configuration (you should already have these)
SUPABASE_URL=your-supabase-url
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

## Setup Steps

### 1. Google Cloud Console Setup

1. **Create/Select Project**: Go to [Google Cloud Console](https://console.cloud.google.com)
2. **Enable APIs**:
   - Gmail API
   - Google Cloud Pub/Sub API

3. **Create OAuth Credentials**:
   - Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client IDs"
   - Application type: "Web application"
   - Authorized redirect URIs: `http://localhost:5173/gmail/callback`
   - Copy the Client ID and Client Secret

4. **Create Pub/Sub Topic**:
   - Go to Pub/Sub → Topics → Create Topic
   - Name: `gmail-notifications` (or your preferred name)
   - Update `GOOGLE_PUBSUB_TOPIC_NAME` with the full topic path

5. **Grant Gmail API Permission**:
   - Go to IAM & Admin → IAM
   - Add `gmail-api-push@system.gserviceaccount.com` with "Pub/Sub Publisher" role

### 2. Frontend Configuration

The frontend is already configured to use `http://localhost:5173/gmail/callback` as the OAuth redirect URI.

### 3. Test the Integration

1. Start your backend server: `npm run dev` (from server directory)
2. Start your frontend: `npm run dev` (from client directory)
3. Go to Integrations page
4. Click "Connect Gmail"
5. Complete OAuth flow
6. Check console for Gmail watch setup and push notification status

### 4. Webhook Endpoint

Your webhook endpoint will be available at:
- **Local development**: `http://localhost:3000/api/gmail/webhook`
- **Production**: `https://yourdomain.com/api/gmail/webhook`

⚠️ **Important**: For production, make sure to:
- Use HTTPS for the webhook endpoint
- Add proper authentication to the webhook (verify requests from Google)
- Set up proper error handling and logging

## Testing the Setup

Once configured, you can test the Gmail integration:

1. **Connect Gmail**: Use the Connect button in the Integrations page
2. **Test Processing**: Click "Test Processing" to manually check for sent emails
3. **Check Watch Status**: Click "Watch Status" to verify push notifications are active
4. **Send a Test Email**: Send an email from your connected Gmail account
5. **Check Logs**: Look at your server console for webhook notifications

## Troubleshooting

### Common Issues:

1. **OAuth Error**: Check redirect URI matches exactly
2. **Permission Denied**: Ensure Gmail API is enabled and credentials are correct
3. **Watch Setup Failed**: Check Pub/Sub topic exists and permissions are set
4. **Webhook Not Receiving**: Verify topic subscription is configured correctly

### Debug Endpoints:

- `GET /api/gmail/connection` - Check connection status
- `GET /api/gmail/watch` - Check watch status
- `POST /api/gmail/test-processing` - Manually trigger history processing 