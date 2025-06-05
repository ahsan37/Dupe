import { graphlit } from './client';
import { handleGraphlitError } from './utils';
import { GraphlitCitation, GraphlitConversationInput } from '@/lib/types/graphlit';

/**
 * Create a conversation with collections filter and optional specification, then prompt it with a question
 * Returns the response with citations
 */
export async function createConversationAndPrompt(
  collectionIds: string[],
  question: string,
  specificationId?: string,
  conversationName = "Dupe Response"
): Promise<{
  conversationId: string;
  response: string;
  citations: GraphlitCitation[];
  tokens: number;
  completionTime: string;
}> {
  try {
    console.log(`Creating conversation with ${collectionIds.length} collections${specificationId ? ` and specification ${specificationId}` : ''}`);
    
    // Create conversation with collections filter and optional specification
    const conversationInput: GraphlitConversationInput = {
      name: conversationName,
      filter: {
        collections: collectionIds.map(id => ({ id }))
      }
    };
    
    // Add model specification if provided
    if (specificationId) {
      conversationInput.specification = { id: specificationId };
    }
    
    const conversationResponse = await graphlit.createConversation(conversationInput);
    if (!conversationResponse?.createConversation?.id) {
      throw new Error('Failed to create conversation - no conversation ID returned');
    }

    const conversationId = conversationResponse.createConversation.id;
    console.log(`Created conversation: ${conversationId}`);

    // Prompt the conversation with the question
    const promptResponse = await graphlit.promptConversation(question, conversationId);
    if (!promptResponse?.promptConversation) {
      throw new Error('Failed to prompt conversation - no response returned');
    }

    const { conversation, message } = promptResponse.promptConversation;
    if (!conversation?.id) {
      throw new Error('Failed to get conversation ID from prompt response');
    }
    if (!message?.message) {
      throw new Error('Failed to get response message from conversation');
    }

    console.log(`Conversation prompted successfully. Tokens used: ${message.tokens}`);

    return {
      conversationId: conversation.id,
      response: message.message,
      citations: (message.citations || []) as GraphlitCitation[],
      tokens: message.tokens || 0,
      completionTime: message.completionTime || 'PT0S'
    };

  } catch (error: unknown) {
    handleGraphlitError(error, 'conversation');
    throw error;
  }
}

/**
 * Simple prompt conversation function for when conversation already exists
 */
export async function promptExistingConversation(
  conversationId: string,
  question: string
): Promise<{
  response: string;
  citations: GraphlitCitation[];
  tokens: number;
  completionTime: string;
}> {
  try {
    console.log(`Prompting existing conversation: ${conversationId}`);
    
    const promptResponse = await graphlit.promptConversation(question, conversationId);
    if (!promptResponse?.promptConversation?.message) {
      throw new Error('Failed to get response from existing conversation');
    }

    const { message } = promptResponse.promptConversation;
    if (!message.message) {
      throw new Error('Message content is empty');
    }

    return {
      response: message.message,
      citations: (message.citations || []) as GraphlitCitation[],
      tokens: message.tokens || 0,
      completionTime: message.completionTime || 'PT0S'
    };

  } catch (error: unknown) {
    handleGraphlitError(error, 'conversation prompting');
    throw error;
  }
} 