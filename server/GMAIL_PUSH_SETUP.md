# Gmail Push Notifications with Enhanced Thread Tracking & AI Analysis

This guide explains how to set up real-time Gmail push notifications to capture sent emails, track entire conversation threads automatically, and analyze them with AI for business relevance and knowledge base categorization.

## Architecture Overview

```
User sends email → Gmail → Google Cloud Pub/Sub → Your webhook → Database → Thread Tracking → AI Analysis
User receives reply → Gmail → Google Cloud Pub/Sub → Your webhook → Database → Response Capture → AI Analysis
```

### Enhanced Thread Tracking & Analysis Flow:
1. **User sends email** → Creates tracked thread + captures sent email with full context
2. **Others reply in thread** → Webhook captures responses in tracked threads automatically  
3. **Full conversation monitoring** → Every future email in tracked threads is captured
4. **AI-Powered Analysis** → LLM analyzes threads for relevance, sensitivity, and KB categorization
5. **Thread lifecycle management** → Database tracks participants, activity, analysis results

## Current Implementation

✅ **Enhanced Watch Setup**: Monitors SENT + INBOX for comprehensive tracking  
✅ **Thread Participation Tracking**: Auto-tracks threads when we send emails  
✅ **Response Capture**: Captures all replies in threads we participate in  
✅ **Full Thread Context**: Complete conversation history with participants  
✅ **AI Thread Analysis**: LLM-powered relevance, sensitivity, and KB categorization
✅ **Database Schema**: Advanced tracking with thread activities, metadata, and analysis results
✅ **Frontend Integration**: Complete OAuth flow + debug tools + analysis viewing
✅ **Real-time Notifications**: Push notifications via Google Cloud Pub/Sub  

## Key Features

### 🎯 **Smart Thread Tracking**
- **Auto-enrollment**: Send an email → Thread automatically tracked forever
- **Response monitoring**: All future emails in tracked threads captured
- **Participant tracking**: Complete list of everyone in the conversation
- **Activity logging**: Detailed log of sent/received messages

### 🤖 **AI-Powered Thread Analysis**
- **Business Relevance Detection**: Determines if threads should be included in user's Dupe
- **Sensitivity Analysis**: Identifies personal/confidential information requiring special handling
- **Knowledge Base Categorization**: Automatically suggests which KB(s) threads belong to
- **Structured Analysis**: Detailed scoring (0.0-1.0) and reasoning for each analysis type

### 📊 **Thread Analytics**
- **Message counts**: Track conversation length and activity
- **Participant analysis**: See who's involved in each thread
- **Timeline tracking**: First sent date, last activity, etc.
- **Activity types**: Distinguish between sent vs received messages
- **Analysis results**: View relevance scores, sensitivity flags, KB matches

### 🔍 **Debug & Monitoring**
- **Tracked threads view**: See all threads being monitored
- **Thread analyses view**: Review AI analysis results with scores and reasoning
- **Activity logs**: Detailed history of thread events
- **Test processing**: Manual trigger for testing
- **Watch status**: Monitor push notification health

## Database Schema

### Enhanced Tables
```sql
-- Core thread tracking (RLS enabled - users can only access their own data)
tracked_gmail_threads (user_id, thread_id, subject, participants[], first_sent_date, last_activity, message_count)

-- Detailed activity log (RLS enabled - access via tracked thread ownership)
gmail_thread_activities (tracked_thread_id, message_id, from_email, to_emails[], activity_type, activity_date)

-- AI analysis results (RLS enabled - users can only access their own analyses)
gmail_thread_analysis (user_id, thread_id, is_relevant, relevance_score, is_sensitive, sensitivity_score, matching_knowledge_bases[], analysis_status)

-- Original notification system
gmail_watch_requests, gmail_push_notifications, gmail_history_events
```

### Security & Data Protection

🔒 **Row Level Security (RLS) Enabled**: All Gmail thread tables have RLS policies ensuring users can only access their own data:

- **tracked_gmail_threads**: Users can SELECT/INSERT/UPDATE/DELETE only threads where `user_id = auth.uid()`
- **gmail_thread_activities**: Users can SELECT/INSERT only activities for threads they own
- **gmail_thread_analysis**: Users can SELECT/INSERT/UPDATE/DELETE only analyses where `user_id = auth.uid()`

🛡️ **Function Security**: All Supabase functions use `SECURITY DEFINER` with proper user validation:
- Service role authentication required
- User ID validation on all operations
- Access control through RLS policies
- No cross-user data access possible

### Advanced Functions
```sql
-- Thread management
add_tracked_thread() -- Auto-add when sending emails
record_thread_activity() -- Log sent/received messages
get_tracked_threads() -- Retrieve user's tracked threads
is_thread_tracked() -- Check if thread is being monitored

-- AI Analysis management  
upsert_gmail_thread_analysis() -- Create/update analysis records
update_gmail_thread_analysis_results() -- Store LLM analysis results
get_user_gmail_thread_analyses() -- Retrieve analysis results
```

## API Endpoints

### Enhanced Endpoints
- `GET /api/gmail/tracked-threads` - View tracked threads
- `GET /api/gmail/thread-analysis` - View AI analysis results
- `POST /api/gmail/test-processing` - Test enhanced processing (sent + responses + analysis)

### Core Endpoints
- `POST /api/gmail/auth` - Get OAuth URL
- `POST /api/gmail/callback` - Complete OAuth flow
- `GET /api/gmail/connection` - Check connection status
- `DELETE /api/gmail/connection` - Disconnect Gmail

### Watch Management
- `GET /api/gmail/watch` - Get watch status
- `POST /api/gmail/watch` - Setup enhanced watch (SENT + INBOX)
- `DELETE /api/gmail/watch` - Stop watch
- `POST /api/gmail/renew-watches` - Renew expiring watches

### Processing & Debug
- `POST /api/gmail/webhook` - Receive push notifications
- `POST /api/gmail/test-processing` - Manual enhanced processing
- `GET /api/gmail/renew-watches` - Check expiring watches

## How Enhanced Thread Analysis Works

### 1. **Email Thread Capture** (Existing Functionality)
```javascript
// User sends email or receives response in tracked thread
→ Gmail API detects change
→ Webhook processes message
→ Thread data extracted and stored
→ Full conversation context maintained
```

### 2. **AI Analysis Pipeline** (NEW)
```javascript
// After thread data is captured:
→ ThreadAnalysisService.analyzeThread() triggered
→ Step 1: Business Relevance Analysis (LLM)
→ Step 2: Sensitivity Detection (LLM) 
→ Step 3: Knowledge Base Categorization (LLM)
→ Results stored in gmail_thread_analysis table
```

### 3. **Relevance Analysis**
```javascript
// Determines if thread should be included in user's Dupe
Criteria:
- Business/professional content vs personal conversations
- Knowledge value for future reference
- Learning opportunities and expertise sharing
- Relationship building and networking

Output:
{
  isRelevant: true/false,
  score: 0.85, // 0.0-1.0 confidence score
  reasoning: "Detailed explanation of decision"
}
```

### 4. **Sensitivity Analysis**
```javascript
// Identifies personal/confidential information
Criteria:
- Personal information (SSN, addresses, phone numbers)
- Financial information (accounts, salaries, financial plans)
- Health information (medical records, insurance)
- Legal/confidential business information
- Authentication credentials

Output:
{
  isSensitive: true/false,
  score: 0.65, // 0.0-1.0 sensitivity level
  reasoning: "What makes this thread sensitive",
  sensitivityTypes: ["financial", "personal"]
}
```

### 5. **Knowledge Base Categorization**
```javascript
// Matches threads to user's owned knowledge bases (not shared ones)
Process:
- Fetches user's owned knowledge bases only (user can only add content to these)
- LLM analyzes thread content vs KB names/descriptions
- Suggests best matching owned KBs with confidence scores
- Only suggests matches with score >= 0.5

Output:
{
  matches: [
    {
      knowledgeBaseId: "kb-123",
      knowledgeBaseName: "Project Alpha",
      matchScore: 0.92,
      reasoning: "Thread discusses Project Alpha requirements"
    }
  ],
  reasoning: "Overall categorization logic",
  noMatchReason: "If no matches found"
}
```

## Frontend Integration Features

### Enhanced Debug Tools
- **"View Tracked Threads"**: See all monitored conversations
- **"View Thread Analyses"**: Review AI analysis results with detailed breakdowns
- **"Test Processing"**: Manually process recent history (sent + responses + analysis)
- **"Watch Status"**: Verify push notifications are working
- **"Refresh Status"**: Update connection information

### Real-time Status Monitoring
- **Thread count**: Number of conversations being tracked
- **Analysis statistics**: Relevant threads, sensitive threads, KB matches
- **Activity indicators**: Recent responses in tracked threads  
- **Push notification status**: Green dot when active
- **Error handling**: Clear messages for troubleshooting

## Testing the Enhanced System

### 1. **Connect Gmail**
- Go to Integrations page → Click "Connect Gmail"
- Complete OAuth flow
- Verify "Push notifications enabled" appears

### 2. **Send Test Email**
```bash
# Send an email from your connected Gmail account
# Check server console for:
📧 SENT EMAIL WITH THREAD CONTEXT:
Thread ID: abc123
Subject: Your test subject
Participants: you@gmail.com, recipient@email.com

[Thread Analysis] Triggering analysis for thread: abc123
[Thread Analysis] Completed analysis for thread abc123:
  relevant: true, sensitive: false, kbMatches: 1
```

### 3. **Trigger Response**
```bash
# Have someone reply to your test email
# Check server console for:
📬 RESPONSE IN TRACKED THREAD:
Thread ID: abc123
New message from: recipient@email.com
Updated thread has 2 total messages

[Thread Analysis] Analysis queued for thread: abc123
```

### 4. **View Analysis Results**
- Click "View Thread Analyses" button
- Check console for detailed analysis information
- See relevance scores, sensitivity flags, KB categorization

### 5. **Test Manual Processing**
- Click "Test Processing" button
- Checks for new sent emails AND responses in tracked threads
- Triggers AI analysis for all processed threads
- Console shows results: "Successfully processed: X sent emails, Y tracked responses"

## Expected Console Output

### When You Send an Email + Analysis:
```
[Gmail History] Found sent email: 18f2a3b4c5 in thread 18f2a3b4c5d6e7f8
📧 SENT EMAIL WITH THREAD CONTEXT:
Thread ID: 18f2a3b4c5d6e7f8
Subject: Re: Meeting follow-up
Participants: user@gmail.com, colleague@company.com

[Thread Analysis] Triggering analysis for thread: 18f2a3b4c5d6e7f8
[Thread Analysis] Found 3 knowledge bases for user
[Thread Analysis] Completed analysis for thread 18f2a3b4c5d6e7f8:
  relevant: true, sensitive: false, kbMatches: 1
```

### When Someone Replies + Analysis:
```
[Gmail History] Found response in tracked thread: 19g3h4i5j6 in thread 18f2a3b4c5d6e7f8  
📬 RESPONSE IN TRACKED THREAD:
Thread ID: 18f2a3b4c5d6e7f8
Subject: Re: Meeting follow-up
New message from: colleague@company.com

[Thread Analysis] Analysis queued for thread: 18f2a3b4c5d6e7f8
[Thread Analysis] Completed analysis for thread 18f2a3b4c5d6e7f8:
  relevant: true, sensitive: false, kbMatches: 2
```

### Analysis Results Structure:
```json
{
  "analyses": [
    {
      "id": "analysis-uuid",
      "threadId": "18f2a3b4c5d6e7f8",
      "subject": "Re: Meeting follow-up",
      "relevance": {
        "isRelevant": true,
        "score": 0.92,
        "reasoning": "Thread contains substantive business discussion about project requirements and next steps"
      },
      "sensitivity": {
        "isSensitive": false,
        "score": 0.15,
        "reasoning": "General business communication with no sensitive information detected"
      },
      "knowledgeBaseCategorization": {
        "matches": [
          {
            "knowledgeBaseId": "kb-project-alpha",
            "knowledgeBaseName": "Project Alpha",
            "matchScore": 0.89,
            "reasoning": "Thread discusses Project Alpha requirements and timeline"
          }
        ],
        "reasoning": "Thread content strongly matches Project Alpha knowledge base"
      }
    }
  ],
  "stats": {
    "total": 15,
    "relevant": 12,
    "sensitive": 2,
    "withKBMatches": 8
  }
}
```

The enhanced system now provides comprehensive email thread tracking with intelligent AI analysis that automatically categorizes your business communications! 🚀 