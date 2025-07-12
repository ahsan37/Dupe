# Gmail OAuth Setup Guide

This guide will help you set up Google OAuth credentials for Gmail authentication.

## Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the **Gmail API**:
   - Go to APIs & Services → Library
   - Search for "Gmail API"
   - Click on it and press "Enable"

## Step 2: Create OAuth 2.0 Credentials

1. Go to **APIs & Services → Credentials**
2. Click **"+ CREATE CREDENTIALS"** → **"OAuth 2.0 Client IDs"**
3. Choose **"Web application"**
4. Give it a name (e.g., "Dupe Gmail Integration")
5. Add these **Authorized redirect URIs**:
   ```
   http://localhost:3000/api/gmail/callback
   https://developers.google.com/oauthplayground
   ```
6. Click **"CREATE"**
7. Copy the **Client ID** and **Client Secret**

## Step 3: Configure Environment Variables

Add these variables to your `server/.env.local` file:

```bash
# Google OAuth Credentials
GOOGLE_CLIENT_ID=your_client_id_here
GOOGLE_CLIENT_SECRET=your_client_secret_here
GOOGLE_REDIRECT_URI=http://localhost:3000/api/gmail/callback

# Your existing variables
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
PINECONE_API_KEY=your_pinecone_api_key
OPENAI_API_KEY=your_openai_api_key
```

## Step 4: Run the Gmail Authentication Setup

Once you have the environment variables set up, run:

```bash
cd server
npm run setup:gmail-auth
```

This will:
1. Generate the OAuth URL
2. Open your browser for authorization
3. Prompt you to paste the authorization code
4. Save the connection to your database
5. Verify everything works

## Step 5: Test the Connection

After successful setup, test the connection:

```bash
npm run check:gmail
```

## Step 6: Run the Clustering Test

Once Gmail is connected, run the clustering test:

```bash
npm run test:gmail-clustering
```

## Troubleshooting

### "redirect_uri_mismatch" Error
- Make sure your redirect URI in Google Cloud Console matches exactly: `http://localhost:3000/api/gmail/callback`
- The URI is case-sensitive

### "invalid_client" Error
- Check that your `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are correct
- Make sure there are no extra spaces or quotes

### "access_denied" Error
- Make sure you're granting all the requested permissions
- Try the process again with a different Google account if needed

### Environment Variables Not Found
- Make sure your `.env.local` file is in the `server/` directory
- Check that variable names match exactly (case-sensitive)
- Restart your terminal after adding environment variables

## OAuth Playground Alternative

If you have trouble with the direct OAuth flow, you can use Google's OAuth Playground:

1. Go to [OAuth 2.0 Playground](https://developers.google.com/oauthplayground)
2. Click the settings gear (top right)
3. Check "Use your own OAuth credentials"
4. Enter your Client ID and Client Secret
5. In the left panel, find "Gmail API v1"
6. Select the scopes you need:
   - `https://www.googleapis.com/auth/gmail.modify`
   - `https://www.googleapis.com/auth/userinfo.email`
7. Click "Authorize APIs"
8. Follow the authorization flow
9. Get the authorization code and use it with the setup script

## Next Steps

Once Gmail authentication is working:
1. The clustering test should run successfully
2. You can adjust clustering parameters as needed
3. Integrate the results into your knowledge base creation flow 