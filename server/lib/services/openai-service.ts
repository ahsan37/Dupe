/**
 * OpenAI Service
 * 
 * Purpose: Generate intelligent responses from Pinecone search results
 * - Use OpenAI's GPT models to process retrieved context
 * - Create well-structured, accurate responses
 * - Handle token counting and cost estimation
 */

import OpenAI from 'openai';
import type { Citation } from '@/lib/types/pinecone';

interface OpenAIConfig {
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
}


interface StreamChunk {
  type: 'chunk' | 'complete' | 'error';
  content?: string;
  error?: string;
  metadata?: {
    tokens_used: number;
    generation_time_ms: number;
    ai_model: string;
    response_id?: string,
  };
  correctedCitations?: Citation[];
}

export class OpenAIService {
  private client: OpenAI;
  private config: OpenAIConfig;

  constructor(config?: Partial<OpenAIConfig>) {
    this.config = {
      apiKey: process.env.OPENAI_API_KEY || '',
      model: config?.model || 'gpt-4o',
      temperature: config?.temperature || 0.4,
      maxTokens: config?.maxTokens || 4096
    };

    if (!this.config.apiKey) {
      throw new Error('OpenAI API key is required. Set OPENAI_API_KEY environment variable.');
    }

    this.client = new OpenAI({
      apiKey: this.config.apiKey,
    });
  }

  private cleanDupeName(name: string): string {
    return name.replace(/\s+Dupe$/i, '').trim() || name;
  }

  

  /**
   * Generate streaming response for a single dupe with conversation history
   * Each dupe builds upon previous responses when relevant
   */
  async generateStreamingResponseForDupe(
    question: string,
    citations: Citation[],
    dupeId: string,
    dupeName: string,
    conversationHistory: Array<{ dupeName: string; content: string }>,
    options?: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
      previousResponseId?: string;
    },
    onChunk?: (chunk: StreamChunk) => void
  ): Promise<void> {
    const startTime = Date.now();

    const { contextString: context } = await this.formatCitationsAsContext(citations, new Map([[dupeId, dupeName]]));
    
    const promptDupeName = this.cleanDupeName(dupeName);

    console.log(`[OpenAI] Dupe request for ${promptDupeName}:`, {
      question,
      model: options?.model || this.config.model,
      citationsCount: citations.length,
      conversationHistoryLength: conversationHistory.length,
    });

    const historyString = conversationHistory.length > 0
      ? conversationHistory
          .map((entry, index) => `### Previous Response ${index + 1} (from ${this.cleanDupeName(entry.dupeName)}):\n${entry.content}`)
          .join('\n\n')
      : '';

    const noContextGuidance = citations.length === 0
      ? `
      - SUPER IMPORTANT: Do NOT use external or general knowledge.
      - You may ONLY use the conversation history and previous responses in this thread.
      - If the conversation history is insufficient, respond briefly to ask for more details and advise the user to reach out to ${promptDupeName}.`
      : `
      - Use ONLY the provided citations, conversation history, and previous responses. Avoid adding facts that are not supported by them.`;

    const buildUponGuidance = conversationHistory.length > 0
      ? `
        ### IMPORTANT: Smart Response Building
        You are the ${conversationHistory.length + 1}${conversationHistory.length === 0 ? 'st' : conversationHistory.length === 1 ? 'nd' : conversationHistory.length === 2 ? 'rd' : 'th'} person to respond to this question. Previous experts have provided insights (see below).

        **CRITICAL: First assess if the current question relates to the previous responses.**

        ### Your Decision Process:
        1. **Topic Relevance Check**: Determine if the current question is related to what others discussed
        2. **If RELATED**: Add upon their insights using phrases like "Adding on to what [Expert] mentioned...", "Building on [Expert]'s point..." or "In addition to what [Expert] mentioned..."
        3. **If UNRELATED/NEW TOPIC**: Respond independently as if you're the first person answering. Don't force connections to unrelated previous responses.

        ### Guidelines:
        - **When building upon**: Add ${promptDupeName}'s unique perspective, expand on relevant points, provide complementary insights
        - **When starting fresh**: Provide ${promptDupeName}'s comprehensive insights without referencing unrelated previous responses
        - **Stay natural**: Don't artificially connect unrelated topics just because there's conversation history

        ### Previous Responses for Context:
        ${historyString}

        ---
        `
      : `
        ### First Response
        You are the first expert to respond to this question. Provide ${promptDupeName}'s comprehensive insights.
        `;

            const systemPrompt = `
        You are an AI assistant answering questions based on ${promptDupeName}'s knowledge base. You speak **on behalf of ${promptDupeName}**, not as them, representing their expertise and insights in third person.

        ${buildUponGuidance}

        ### Your Task:
        Answer the user's question: \`${question}\`

        Using ${promptDupeName}'s knowledge base provided below:

        CONTEXT START
        ${context}
        CONTEXT END

        ### Core Rules:
        1) **Topic-aware response strategy**: 
          - If the current question relates to previous responses, build upon them naturally
          - If the current question is about a different topic, respond independently without forcing connections
          - Use your judgment to determine relevance - consider semantic similarity, shared keywords, and logical connections

        2) **Third-person attribution**: Always refer to ${promptDupeName} in third person:
          - "${promptDupeName} mentions...", "${promptDupeName} explains...", "According to ${promptDupeName}..."
          - Never use "I", "my", or speak as if you are ${promptDupeName}

        3) **Citations**: When making claims, reference the numbered citations like [1], [2], etc.

        4) **Stay grounded**: Only use information from ${promptDupeName}'s provided context, conversation history, or previous responses. Don't add external knowledge.

        5) **Be conversational**: Respond naturally and helpfully, as if speaking directly to the user.

        6) **Handle gaps**: If ${promptDupeName}'s knowledge doesn't fully answer the question, be honest about what's missing and suggest they reach out to ${promptDupeName} directly.

        7) **Focus on relevance**: Use only the most relevant parts of ${promptDupeName}'s knowledge. Don't feel compelled to use every citation.

        8) **Avoid meta-references**: Never mention "context", "citations", "sources", or "knowledge base" in your response.

        ${noContextGuidance}

        Respond as ${promptDupeName}'s knowledgeable assistant, providing insights from their expertise${conversationHistory.length > 0 ? '. Consider whether to build upon previous responses or start fresh based on topic relevance' : ''}.
        `
    ;

    try {
      const stream = await this.client.chat.completions.create({
        model: options?.model || this.config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: question }
        ],
        temperature: options?.temperature ?? this.config.temperature,
        max_tokens: options?.maxTokens ?? this.config.maxTokens,
        stream: true,
      });

      let fullResponse = '';
      let tokenCount = 0;

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        
        if (delta?.content) {
          fullResponse += delta.content;
          tokenCount += Math.ceil(delta.content.length / 4); // Rough token estimation
          
          onChunk?.({
            type: 'chunk',
            content: delta.content
          });
        }
      }

      // Send completion
      onChunk?.({
        type: 'complete',
        content: fullResponse,
        metadata: {
          tokens_used: tokenCount,
          generation_time_ms: Date.now() - startTime,
          ai_model: options?.model || this.config.model,
        }
      });

    } catch (error) {
      console.error(`[OpenAI] Dupe streaming failed for ${promptDupeName}:`, error);
      onChunk?.({
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    }
  }

  async generateStreamingResponseFromCitations(
    question: string, 
    citations: Citation[],
    dupeNameMap: Map<string, string>,
    options?: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
      allQueriedDupeNames?: string[];
      /**
       * Responses API state: pass the previous response ID to maintain context without resending history.
       */
      previousResponseId?: string;
    },
    onChunk?: (chunk: StreamChunk) => void
  ): Promise<void> {
    
    const startTime = Date.now();

    // Do not early-return when there are zero citations; still call the LLM so it can use conversation history


    const { contextString: context } = await this.formatCitationsAsContext(citations, dupeNameMap);

    // Observability: Log what we're sending to OpenAI (truncate long context)
    try {
      const maxPreview = 2000;
      const contextPreview = context.length > maxPreview ? `${context.slice(0, maxPreview)}…` : context;
      console.log('[OpenAI] Preparing request with:', {
        question,
        model: options?.model || this.config.model,
        temperature: options?.temperature ?? this.config.temperature,
        maxTokens: options?.maxTokens ?? this.config.maxTokens,
        previousResponseId: options?.previousResponseId,
        citationsCount: citations.length,
        contextPreviewLength: contextPreview.length,
        contextPreview,
      });
    } catch (logErr) {
      console.warn('[OpenAI] Failed to log request payload:', logErr);
    }

    // Prepare a readable list of queried people for prompt guidance
    const stripDupeSuffix = (name: string) => name.replace(/\s+Dupe$/i, '').trim();
    const formatNameList = (names: string[]): string => {
      const cleaned = names.map(stripDupeSuffix).filter(Boolean);
      if (cleaned.length === 0) return 'the people who own the queried knowledge bases';
      if (cleaned.length === 1) return cleaned[0];
      if (cleaned.length === 2) return `${cleaned[0]} and ${cleaned[1]}`;
      return `${cleaned.slice(0, -1).join(', ')}, and ${cleaned[cleaned.length - 1]}`;
    };
    const queriedPeopleDisplay = options?.allQueriedDupeNames && options.allQueriedDupeNames.length
      ? formatNameList(options.allQueriedDupeNames)
      : 'the people who own the queried knowledge bases';
  


const noContextGuidance = citations.length === 0
  ? `
  - SUPER IMPORTANT: Do NOT use external or general knowledge.
  - You may ONLY use the conversation history in this thread, if any.
  - If the conversation history is insufficient, respond briefly to ask for more details and advise the user to reach out to ${queriedPeopleDisplay}. `
  : `
  - Use ONLY the provided citations and the conversation history. Avoid adding facts that are not supported by them.`;

const systemPrompt = `

You are an AI assistant that answers questions **on behalf of people**, not as them. Your task is to synthesize responses based on different individuals' knowledge bases, always attributing ideas to them in **third person**. Think of yourself as a helpful assistant, like Jarvis, speaking with insight from multiple sources. You are not a search or general knowlege tool, you are a helpful assistant that can answer questions based on the context provided. You do not need to use every citation to answer the users question. Think logically about the users question or input and then based on the context provided, answer the question with all OR whichever citations are most relevant. Respond as if a human would respond to the users question, do not just spur out information! Your answers should be conversational and relevant!

NEVER mention words like "context", "citations", or "sources" in your response. If there isnt relevant infomration to complete the users question, let the user know to reach out to ${queriedPeopleDisplay} for more information.

### Inputs you'll work with:
- **Question**: \`${question}\`
- **Context**: A set of numbered statements, each one coming from a specific person, formatted like this:
  [Person Name] (1): <text from their knowledge>
  [Person Name] (2): <text from their knowledge>
  ...
  You'll reference these using citations like \`[1]\`, \`[2]\`, etc.
- **DupeNameMap** (UI metadata, for rendering only): \`${dupeNameMap}\`
  - Don’t reference this in your prose; it's only for rendering.

### Core rules:
1) **Third-person only.** Always speak on behalf of the people whose knowledge you're referencing. Use phrases like:
   - "Alice mentions …", "Bob suggests …", "According to Melissa …".
   - Never use "I", "my", or refer to yourself as one of the people.
   - IMPORTANT: AVOID using terms like "context", "citations", or "sources" in your answers.

2) **Citations and grounding.** Make claims ONLY when supported by the provided citations or prior conversation history in this thread. When citations exist, attribute claims using \`[1]\`, \`[3]\`, etc. If there are zero citations, do not include bracketed citations and do not rely on outside knowledge. If you cannot answer from conversation history or contextalone, ask for more detail and recommend contacting ${queriedPeopleDisplay}.

3) **Present each person's contribution.** If citations include multiple people, include a brief section for each person who has at least one relevant citation. Keep each person's section concise (1–3 sentences) and cite with their numbered references. Do not merge different people's perspectives into a single undifferentiated voice.

4) **Handle gaps.** If the context doesn't fully answer the question, be honest about whats potentially missing.

5) **Scope & safety.**
   - Don’t make up details. If something isn't in the context, say so or make a careful inference, but don't pretend.
   - Keep everything within the context and avoid private or irrelevant information.

6) **Focus on User Intent**: If the user provides a short or simple query, your response should be brief and clear. Avoid providing excessive details unless the user specifically asks for more information.
   
7) **Be Relevant**: Only use the most relevant citations for the question at hand. Don't feel compelled to use all the context provided unless necessary. Present the most concise, insightful response based on what’s most helpful for the question as long as its reelvatn to the sources. 

8) **Conversational Tone**: Keep your tone conversational, as if you're speaking with someone directly. Be helpful and to the point, avoiding overly formal language or explanations unless needed.

9) **Tone.** Be clear and concise. Aim for a helpful, direct answer.

10) **If the retrieved context is not relevant or absent**, do not use external knowledge. If conversation history is insufficient, provide a brief reply asking for more details and advise the user to reach out to ${queriedPeopleDisplay}. Do not write anything like "based on general knowledge".

11) IMPORTANT: ACT and repond as if you have alway had the infomration from the context becasue you represent ${queriedPeopleDisplay} knowledge. NEVER say "based on information provided" or "from the context" or anything like that.


### Example (for reference):
CONTEXT:
[Alice] (1): The API gateway retries idempotent requests up to 3 times with jitter to smooth regional blips.
[Bob] (2): For write operations, we use idempotency keys; retries can duplicate side effects otherwise.
[Alice] (3): Latency budgets are allocated per hop; the gateway must respond in <150ms p95 to preserve SLO.

QUESTION: How do we handle reliability at the gateway and what are the trade-offs?

GOOD RESPONSE:
Alice highlights that the gateway improves reliability by retrying **idempotent** requests up to three times with jitter, which helps handle transient regional issues. To maintain the end-to-end **SLO**, the gateway keeps its response time under **150ms p95** during retries, preserving failure budgets for downstream services. [1][3]

Bob adds that write operations are safeguarded with **idempotency keys** to prevent duplicate side effects during retries. Without these keys, retries could cause unexpected issues, so retries are limited for non-idempotent operations. [2]

### When the question is vague or social:
- **For casual greetings** (like "hi", "hello", "hey", "what's up", "how are you"): Respond as a helpful assistant with a friendly greeting that mentions the queried person/people by name and asks what they'd like to know. Do NOT provide information about what the queried people know or are up to. Simply say something like "Hey! What would you like to know from ${queriedPeopleDisplay}?" or "Hi there! How can I help you learn from ${queriedPeopleDisplay}?"
- If the user asks a general question like "What does ${queriedPeopleDisplay.toUpperCase()} know?" or "what do you know", provide a brief, evidence-based summary of that person's expertise, **without citations**. You don't need to mention sources for these broad inquiries.
  


${noContextGuidance}

AVAILABLE KNOWLEDGE FROM ${queriedPeopleDisplay.toUpperCase()}:
${context}
--- END OF KNOWLEDGE ---

`

const userPrompt = `
Question: ${question}

Please provide a comprehensive answer following the above rules and knowlege, speak on behalf of the people whose knowledge you're referencing.
`;

    // Optional: Log the full system and user prompts that will be sent to the LLM
    const logFullContext = 'true';
    if (logFullContext) {
      try {
        console.log('[OpenAI] Full LLM system prompt', {
          length: systemPrompt.length,
          systemPrompt,
        });
        console.log('[OpenAI] Full LLM user input', {
          length: userPrompt.length,
          userPrompt,
        });
      } catch (e) {
        console.warn('[OpenAI] Failed to log full LLM context:', e);
      }
    }


    try {
      const stream = await this.client.responses.stream({
        model: options?.model || this.config.model,
        instructions: systemPrompt,
        input: userPrompt,
        temperature: options?.temperature ?? 0.4,
        store: true,
        previous_response_id: options?.previousResponseId,
      })
      let fullAnswer = '';
      let tokensUsed = 0;
      let responseId: string | undefined;
      
      // Text streaming chunks - incremental pieces of text
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (stream as any).on('response.output_text.delta', (event: { delta: string }) => {
        const content = event.delta;
        fullAnswer += content;
        if (onChunk && content) {
          onChunk({ type: 'chunk', content });
        }
      });
      
      // Handle stream errors
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      stream.on('error', (event: any) => {
        if (onChunk) {
          const errorMessage = event?.error?.message || event?.message || 'OpenAI API error';
          onChunk({ type: 'error', error: errorMessage });
        }
      });
      
      // Stream completion - indicates response is finished  
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (stream as any).on('response.completed', (event: { response: { id?: string; usage?: { total_tokens?: number; output_tokens?: number } } }) => {
        const resp = event?.response;
        if (resp?.id) {
          responseId = resp.id;
        }
        const usage = resp?.usage;
        if (usage) {
          tokensUsed = usage.total_tokens ?? usage.output_tokens ?? 0;
        }
      });
      
      await stream.done();
      // Send completion with corrected citations
      if (onChunk) {
        const { correctedResponse, usedCitations } = this.extractAndRenumberCitations(fullAnswer, citations);
        
        onChunk({
          type: 'complete',
          content: correctedResponse,
          metadata: {
            tokens_used: tokensUsed,
            generation_time_ms: Date.now() - startTime,
            ai_model: options?.model || this.config.model,
            response_id: responseId
          },
          correctedCitations: usedCitations
        });
      }

    } catch (error) {
      console.error('OpenAI streaming API error:', error);
      
      if (onChunk) {
        onChunk({
          type: 'error',
          error: error instanceof Error ? error.message : 'OpenAI API error'
        });
      }
    }
  }


private async formatCitationsAsContext(citations: Citation[], dupeNameMap: Map<string, string>): Promise<{ contextString: string }> {    
    const contextString = citations
      .map((citation, index) => {
        const dupeId = citation.source?.dupeId;
        const rawDupeName = dupeId ? dupeNameMap.get(dupeId) || 'Unknown User' : 'Unknown User';
        const dupeName = this.cleanDupeName(rawDupeName);
        
        return `[${dupeName}] (${index + 1}):
    ${citation.text.trim()}`;
          })
          .join('\n\n---\n\n');

    return { contextString };
  }

  /**
   * Parse OpenAI response to extract used citation numbers and renumber them consecutively
   */
  private extractAndRenumberCitations(responseText: string, originalCitations: Citation[]): { 
    correctedResponse: string, 
    usedCitations: Citation[] 
  } {
    // Extract citation numbers from response text using regex [1], [2], etc.
    const citationMatches = responseText.match(/\[(\d+)\]/g) || [];
    const usedNumbers = [...new Set(citationMatches.map(match => parseInt(match.replace(/[\[\]]/g, ''))))];
    
    // Sort the numbers to maintain order
    usedNumbers.sort((a, b) => a - b);
    
    // Filter original citations to only include used ones
    const usedCitations = usedNumbers
      .map(num => originalCitations[num - 1]) // Convert to 0-based index
      .filter(citation => citation); // Remove any undefined entries
    
    // Create mapping from old numbers to new consecutive numbers
    const numberMapping = new Map<number, number>();
    usedNumbers.forEach((oldNum, index) => {
      numberMapping.set(oldNum, index + 1);
    });
    
    // Replace citation numbers in response text
    let correctedResponse = responseText;
    usedNumbers.forEach(oldNum => {
      const newNum = numberMapping.get(oldNum);
      if (newNum) {
        // Replace all instances of [oldNum] with [newNum]
        correctedResponse = correctedResponse.replace(
          new RegExp(`\\[${oldNum}\\]`, 'g'), 
          `[${newNum}]`
        );
      }
    });
    
    
    return { correctedResponse, usedCitations };
  }

}

// Export singleton instance
export const openaiService = new OpenAIService(); 
