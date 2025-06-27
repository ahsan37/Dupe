/**
 * Test Gmail Text Processing
 * 
 * Fetches Gmail threads from last 2 months and processes them
 * Shows what the content would look like before embedding
 */

const fetch = require('node-fetch');

// Your Supabase JWT token (get a fresh one)
const AUTH_TOKEN = 'eyJhbGciOiJIUzI1NiIsImtpZCI6Ikp1OERaNWpYZ3laZzFxQ2EiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJodHRwczovL2d1cHV2aGd1dXJ1amhndGZueXFkLnN1cGFiYXNlLmNvL2F1dGgvdjEiLCJzdWIiOiI5MGRkYzQwYi1hZGJkLTQ3Y2EtODlmOC01ZTZlN2U5ZGM2YTUiLCJhdWQiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjoxNzUwOTkzMDc5LCJpYXQiOjE3NTA5ODk0NzksImVtYWlsIjoiYWhzYW53YXNlZW0xMTIwQGdtYWlsLmNvbSIsInBob25lIjoiIiwiYXBwX21ldGFkYXRhIjp7InByb3ZpZGVyIjoiZW1haWwiLCJwcm92aWRlcnMiOlsiZW1haWwiXX0sInVzZXJfbWV0YWRhdGEiOnsiZGlzcGxheV9uYW1lIjoiQWhzYW4gV2FzZWVtIiwiZW1haWwiOiJhaHNhbndhc2VlbTExMjBAZ21haWwuY29tIiwiZW1haWxfdmVyaWZpZWQiOnRydWUsInBob25lX3ZlcmlmaWVkIjpmYWxzZSwic3ViIjoiOTBkZGM0MGItYWRiZC00N2NhLTg5ZjgtNWU2ZTdlOWRjNmE1In0sInJvbGUiOiJhdXRoZW50aWNhdGVkIiwiYWFsIjoiYWFsMSIsImFtciI6W3sibWV0aG9kIjoicGFzc3dvcmQiLCJ0aW1lc3RhbXAiOjE3NTA5ODk0Nzl9XSwic2Vzc2lvbl9pZCI6IjM0NWM0ODkxLTNmZjEtNDNmYi04MzJhLWFlODk3NDQ5MTgyMSIsImlzX2Fub255bW91cyI6ZmFsc2V9.zf-RxzXc0pbvPg52JKFjuBV2hmCYelOCVn8Yl7ThdoE';

const SERVER_URL = 'http://localhost:3000';

// Mock implementation of our processing functions for testing
// (In real usage, these would be imported from the TypeScript files)

function estimateTokenCount(text) {
  const words = text.trim().split(/\s+/).length;
  const characters = text.length;
  return Math.max(Math.ceil(words * 1.3), Math.ceil(characters / 4));
}

function removeQuotedContent(emailText) {
  const lines = emailText.split('\n');
  const cleanLines = [];
  let inQuotedSection = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();

    // Detect start of quoted content
    const quotePatterns = [
      /^On .* wrote:$/,
      /^On .* at .* wrote:$/,
      /^From: .*/,
      /^Sent: .*/,
      /^To: .*/,
      /^Subject: .*/,
      /^Date: .*/,
      /^.*<.*@.*> wrote:$/,
    ];

    const isQuoteStart = quotePatterns.some(pattern => pattern.test(trimmedLine));
    
    if (isQuoteStart) {
      inQuotedSection = true;
      continue;
    }

    if (trimmedLine.startsWith('>')) {
      inQuotedSection = true;
      continue;
    }

    if (inQuotedSection && trimmedLine === '') {
      const hasMoreContent = lines.slice(i + 1).some(l => l.trim() && !l.trim().startsWith('>'));
      if (!hasMoreContent) {
        break;
      }
      continue;
    }

    if (inQuotedSection && trimmedLine && !trimmedLine.startsWith('>')) {
      if (trimmedLine.match(/^(Best|Regards|Thanks|Sincerely|Cheers)/i)) {
        cleanLines.push(line);
        continue;
      }
      inQuotedSection = false;
    }

    if (!inQuotedSection) {
      cleanLines.push(line);
    }
  }

  return cleanLines.join('\n').trim();
}

function extractEmailText(email) {
  // Handle the actual API format from Gmail threads endpoint
  if (email.full_text && email.from && email.date) {
    return {
      subject: email.subject || 'No Subject',
      from: email.from,
      text: email.full_text.replace(/\r\n/g, '\n').trim(),
      date: email.date
    };
  }
  
  // Fallback for raw Gmail API format
  if (email.payload?.headers) {
    const headers = email.payload.headers;
    const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
    const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender';
    const date = headers.find(h => h.name === 'Date')?.value || new Date(parseInt(email.internalDate)).toISOString();

    let text = '';

    // Extract text from email body
    if (email.payload.body?.data) {
      text = Buffer.from(email.payload.body.data, 'base64').toString('utf-8');
    } else if (email.payload.parts) {
      for (const part of email.payload.parts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          text += Buffer.from(part.body.data, 'base64').toString('utf-8');
        }
      }
    }

    if (!text.trim()) {
      text = email.snippet;
    }

    return {
      subject,
      from,
      text: text.trim(),
      date
    };
  }
  
  // Last resort fallback
  return {
    subject: email.subject || 'No Subject',
    from: email.from || 'Unknown Sender',
    text: email.snippet || '',
    date: email.date || new Date().toISOString()
  };
}

function formatGmailThread(thread) {
  let hasQuotedContent = false;
  let cleaningApplied = false;

  const sections = [
    `CONVERSATION: ${thread.subject}`,
    `PARTICIPANTS: ${thread.participants.join(', ')}`,
    `EMAILS: ${thread.emails.length}`,
    `THREAD ID: ${thread.threadId}`,
    '',
    '--- CONVERSATION THREAD ---',
    ''
  ];

  // Sort emails chronologically
  const sortedEmails = thread.emails.sort((a, b) => {
    // Handle different date formats
    const dateA = a.internalDate ? parseInt(a.internalDate) : new Date(a.date).getTime();
    const dateB = b.internalDate ? parseInt(b.internalDate) : new Date(b.date).getTime();
    return dateA - dateB;
  });

  sortedEmails.forEach((email, index) => {
    const extracted = extractEmailText(email);
    
    const originalText = extracted.text;
    if (originalText.includes('>') || originalText.includes('wrote:')) {
      hasQuotedContent = true;
    }

    const cleanedText = removeQuotedContent(originalText);
    
    if (cleanedText.length < originalText.length * 0.8) {
      cleaningApplied = true;
    }

    sections.push(`EMAIL ${index + 1}:`);
    sections.push(`From: ${extracted.from}`);
    sections.push(`Date: ${extracted.date}`);
    if (extracted.subject !== thread.subject) {
      sections.push(`Subject: ${extracted.subject}`);
    }
    sections.push('');
    
    const finalText = cleanedText.length > 20 ? cleanedText : originalText;
    sections.push(finalText);
    sections.push('');
    sections.push('---');
    sections.push('');
  });

  return {
    content: sections.join('\n'),
    hasQuotedContent,
    cleaningApplied
  };
}

function processGmailThread(thread) {
  const { content, hasQuotedContent, cleaningApplied } = formatGmailThread(thread);
  
  const totalTokens = estimateTokenCount(content);

  const metadata = {
    threadId: thread.threadId,
    subject: thread.subject,
    participants: thread.participants,
    emailCount: thread.emails.length,
    lastEmailDate: thread.lastEmailDate,
    emailIds: thread.emails.map(e => e.id),
    hasQuotedContent,
    cleaningApplied
  };

  // Strategy selection (simplified for testing)
  let strategy, chunks;
  
  if (totalTokens <= 2000) {
    strategy = 'full_thread';
    chunks = [content];
  } else if (totalTokens <= 4000 && thread.emails.length <= 10) {
    strategy = 'email_chunks';
    chunks = [`${content.substring(0, 500)}... [email chunking would be applied]`];
  } else {
    strategy = 'smart_chunks';
    chunks = [`${content.substring(0, 500)}... [smart chunking would be applied]`];
  }

  return {
    content,
    strategy,
    totalTokens,
    chunks,
    metadata
  };
}

async function fetchGmailThreads() {
  try {
    console.log('🔍 Fetching Gmail threads from last 2 months...\n');

    // Use GET request to fetch threads from last month
    const response = await fetch(`${SERVER_URL}/api/gmail/threads`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AUTH_TOKEN}`
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    
    if (!data.success) {
      throw new Error(`API Error: ${data.error}`);
    }

    console.log(`✅ Successfully fetched ${data.threads.length} threads\n`);
    return data.threads;

  } catch (error) {
    console.error('❌ Error fetching Gmail threads:', error.message);
    return [];
  }
}

async function testGmailProcessing() {
  console.log('🧪 Testing Gmail Text Processing - Last 60 Days (Conversations Only)\n');
  console.log('=' .repeat(80));

  // Fetch threads
  const threads = await fetchGmailThreads();
  
  if (threads.length === 0) {
    console.log('❌ No conversation threads found in the last 60 days. Check your authentication token or Gmail connection.');
    return;
  }

  console.log(`\n📊 Processing ${threads.length} Gmail conversation threads from last 60 days...\n`);

  const results = [];
  let totalOriginalTokens = 0;
  let totalProcessedTokens = 0;
  let threadsWithQuotedContent = 0;
  let threadsWithCleaning = 0;
  let evelinThreadFound = false;

  // Process each thread
  for (let i = 0; i < threads.length; i++) {
    const thread = threads[i];
    
    console.log(`\n🔄 Processing Thread ${i + 1}/${threads.length}`);
    console.log('-'.repeat(50));
    
    // Check if this thread contains emails from Evelin
    const hasEvelinEmails = thread.emails.some(email => 
      email.from && email.from.toLowerCase().includes('evelin')
    );
    
    if (hasEvelinEmails) {
      evelinThreadFound = true;
      console.log('🎯 FOUND EVELIN THREAD! This is likely the 5-email thread you were looking for.');
    }
    
    try {
      // Convert to our expected format
      const gmailThread = {
        threadId: thread.threadId,
        subject: thread.subject,
        participants: thread.participants,
        lastEmailDate: thread.lastEmailDate,
        emails: thread.emails
      };

      // Process the thread
      const processed = processGmailThread(gmailThread);
      
      // Calculate original vs processed tokens (estimate)
      const originalContent = thread.emails.map(e => e.full_text || e.snippet).join('\n');
      const originalTokens = estimateTokenCount(originalContent);
      
      totalOriginalTokens += originalTokens;
      totalProcessedTokens += processed.totalTokens;
      
      if (processed.metadata.hasQuotedContent) threadsWithQuotedContent++;
      if (processed.metadata.cleaningApplied) threadsWithCleaning++;

      results.push({
        thread: gmailThread,
        processed,
        originalTokens,
        tokenSavings: originalTokens - processed.totalTokens,
        hasEvelinEmails
      });

      // Display results for this thread
      console.log(`📧 Subject: "${processed.metadata.subject}"`);
      console.log(`👥 Participants: ${processed.metadata.participants.length}`);
      console.log(`📨 Emails: ${processed.metadata.emailCount}`);
      console.log(`🏷️  Strategy: ${processed.strategy}`);
      console.log(`🔢 Original Tokens: ${originalTokens}`);
      console.log(`🔢 Processed Tokens: ${processed.totalTokens}`);
      console.log(`💾 Token Savings: ${originalTokens - processed.totalTokens} (${Math.round((1 - processed.totalTokens/originalTokens) * 100)}%)`);
      console.log(`🧹 Had Quoted Content: ${processed.metadata.hasQuotedContent ? '✅' : '❌'}`);
      console.log(`🧽 Cleaning Applied: ${processed.metadata.cleaningApplied ? '✅' : '❌'}`);
      console.log(`📦 Chunks: ${processed.chunks.length}`);
      if (hasEvelinEmails) {
        console.log(`👩 Contains Evelin emails: ✅`);
      }

      // Show ALL individual emails in detail for Evelin threads or if requested
      if (hasEvelinEmails || processed.metadata.emailCount >= 3) {
        console.log(`\n📧 INDIVIDUAL EMAILS IN THREAD:`);
        console.log('=' .repeat(60));
        
        thread.emails.forEach((email, emailIndex) => {
          console.log(`\n--- EMAIL ${emailIndex + 1}/${thread.emails.length} ---`);
          console.log(`From: ${email.from}`);
          console.log(`Date: ${email.date}`);
          console.log(`Subject: ${email.subject}`);
          console.log(`\nFull Content:`);
          console.log(email.full_text || email.snippet);
          console.log(`--- END EMAIL ${emailIndex + 1} ---`);
        });
        console.log('=' .repeat(60));
      }

      // Show complete processed content for ALL threads (ready for embedding)
      console.log(`\n📄 COMPLETE EMBEDDING-READY CONTENT:`);
      console.log('=' .repeat(80));
      console.log(processed.content);
      console.log('=' .repeat(80));
      
      // Show individual chunks if there are multiple
      if (processed.chunks.length > 1) {
        console.log(`\n📦 INDIVIDUAL CHUNKS (${processed.chunks.length} total):`);
        processed.chunks.forEach((chunk, chunkIndex) => {
          console.log(`\n--- CHUNK ${chunkIndex + 1}/${processed.chunks.length} ---`);
          console.log(chunk);
          console.log(`--- END CHUNK ${chunkIndex + 1} ---`);
        });
      }

    } catch (error) {
      console.error(`❌ Error processing thread: ${error.message}`);
    }
  }

  // Summary statistics
  console.log('\n' + '='.repeat(80));
  console.log('📈 PROCESSING SUMMARY - LAST 60 DAYS (CONVERSATIONS ONLY)');
  console.log('='.repeat(80));
  
  console.log(`📊 Total Threads Processed: ${results.length}`);
  console.log(`📨 Total Emails: ${results.reduce((sum, r) => sum + r.processed.metadata.emailCount, 0)}`);
  console.log(`🔢 Total Original Tokens: ${totalOriginalTokens.toLocaleString()}`);
  console.log(`🔢 Total Processed Tokens: ${totalProcessedTokens.toLocaleString()}`);
  console.log(`💾 Total Token Savings: ${(totalOriginalTokens - totalProcessedTokens).toLocaleString()} (${Math.round((1 - totalProcessedTokens/totalOriginalTokens) * 100)}%)`);
  console.log(`🧹 Threads with Quoted Content: ${threadsWithQuotedContent}/${results.length} (${Math.round(threadsWithQuotedContent/results.length * 100)}%)`);
  console.log(`🧽 Threads where Cleaning Applied: ${threadsWithCleaning}/${results.length} (${Math.round(threadsWithCleaning/results.length * 100)}%)`);
  console.log(`👩 Evelin Thread Found: ${evelinThreadFound ? '✅' : '❌'}`);

  // Strategy breakdown
  const strategyBreakdown = results.reduce((acc, r) => {
    acc[r.processed.strategy] = (acc[r.processed.strategy] || 0) + 1;
    return acc;
  }, {});

  console.log(`\n🎯 Strategy Breakdown:`);
  Object.entries(strategyBreakdown).forEach(([strategy, count]) => {
    console.log(`  ${strategy}: ${count} threads (${Math.round(count/results.length * 100)}%)`);
  });

  // Show Evelin thread details if found
  const evelinThread = results.find(r => r.hasEvelinEmails);
  if (evelinThread) {
    console.log(`\n🎯 EVELIN THREAD DETAILS:`);
    console.log(`  Subject: "${evelinThread.processed.metadata.subject}"`);
    console.log(`  Emails: ${evelinThread.processed.metadata.emailCount}`);
    console.log(`  Participants: ${evelinThread.processed.metadata.participants.join(', ')}`);
    console.log(`  Thread ID: ${evelinThread.processed.metadata.threadId}`);
  }

  console.log(`\n✅ Test completed! This data is ready for embedding with optimal token usage.`);
}

// Run the test
testGmailProcessing().catch(console.error); 