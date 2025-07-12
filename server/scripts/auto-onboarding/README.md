# Gmail Clustering Test Instructions

This guide will help you test the clustering pipeline with your Gmail data.

## Prerequisites

1. **Gmail Connection**: Make sure you have Gmail connected to your Dupe account through the app
2. **Environment Variables**: Ensure your `.env.local` file has all required API keys:
   - `PINECONE_API_KEY`
   - `OPENAI_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

## Step 1: Get Your User ID

You'll need your user ID to run the test. You can get it by:

1. **From Supabase Dashboard**: Go to your Supabase project → Authentication → Users, and copy your user ID
2. **From Browser**: Open your app, go to browser dev tools → Console, and run:
   ```javascript
   // If you have auth context available
   console.log('User ID:', user.id);
   ```

## Step 2: Set Up the Clustering Service

The clustering pipeline requires a Python microservice to be running. 

### Check if it's already running:
```bash
cd server
npm run setup:clustering
```

### Start the clustering service (if not running):
```bash
# Open a new terminal window
cd cluster-service

# Install dependencies (first time only)
pip install -r requirements.txt

# Start the service
python run.py
```

The service will start on `http://localhost:8001`. You can verify it's working by visiting `http://localhost:8001/docs`.

## Step 3: Run the Gmail Clustering Test

### Option A: Using Environment Variable (Recommended)
```bash
cd server
export TEST_USER_ID="your-user-id-here"
npm run test:gmail-clustering
```

### Option B: Edit the Script Directly
1. Open `server/scripts/auto-onboarding/test-gmail-pipeline.ts`
2. Replace `'YOUR_USER_ID_HERE'` with your actual user ID
3. Run:
```bash
cd server
npm run test:gmail-clustering
```

## What the Test Does

The test will:

1. **Fetch Gmail Data**: Load your Gmail conversation threads from the last 60 days
2. **Generate Embeddings**: Create 1024-dimensional embeddings using Voyage AI
3. **Dimensionality Reduction**: Use UMAP to reduce embeddings to 12 dimensions for clustering
4. **Clustering**: Use HDBSCAN to group similar email threads
5. **AI Analysis**: Use OpenAI to name and summarize each cluster
6. **Noise Analysis**: Analyze unclustered emails to see if they belong in any cluster

## Expected Output

The test will show you:
- How many Gmail threads were processed
- How many clusters were found
- What each cluster represents (with AI-generated names and summaries)
- Which emails were classified as "noise" (don't fit into any cluster)
- Overall clustering accuracy

Results are saved to `gmail-clustering-results.json` for further analysis.

## Troubleshooting

### "No Gmail connection found"
- Make sure you've connected Gmail through the Dupe app
- Check that your user ID is correct

### "Clustering service is not available"
- Make sure the Python service is running on port 8001
- Run `npm run setup:clustering` to check status

### "No Gmail threads found"
- Make sure you have email conversations (not just single emails)
- The test looks for threads with multiple emails from the last 60 days

### API Rate Limits
- The test respects API rate limits for both Voyage AI and OpenAI
- If you hit limits, the test will pause and retry

## Next Steps

Once the test works with your Gmail data, you can:
1. Adjust clustering parameters in the HDBSCAN config
2. Modify the UMAP reduction settings
3. Test with different date ranges
4. Integrate the results into knowledge base creation 