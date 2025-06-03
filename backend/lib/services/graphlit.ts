import { Graphlit } from "graphlit-client";

export const graphlit = new Graphlit(
  process.env.GRAPHLIT_ORGANIZATION_ID!,
  process.env.GRAPHLIT_ENVIRONMENT_ID!,
  process.env.GRAPHLIT_JWT_SECRET!,
  undefined, // ownerId
  undefined, // userId
  process.env.GRAPHLIT_API_URI!
);

/**
 * Ensure that there is a collection in Graphlit associated with the knowledge base.
 * If the ID passed in is null, create a new collection with the given name.
 * 
 * @param graphlitCollectionName - Should be in format kb_{kb_id}
 * @param knowledgeBaseGraphlitCollectionId - Existing collection ID (may be null)
 * @returns The Graphlit collection ID
 */
export async function ensureCollection(
  graphlitCollectionName: string, 
  knowledgeBaseGraphlitCollectionId?: string
): Promise<string> {
  if (knowledgeBaseGraphlitCollectionId) {
    return knowledgeBaseGraphlitCollectionId;
  }
  
  console.log(`Creating new collection: ${graphlitCollectionName}`);
  const response = await graphlit.createCollection({ name: graphlitCollectionName });

  if (response && response.createCollection && response.createCollection.id) {
    console.log(`Created collection with ID: ${response.createCollection.id}`);
    return response.createCollection.id;
  } else {
    console.error('Failed to create collection. Response structure:', JSON.stringify(response, null, 2));
    throw new Error('Could not find collection ID in the expected structure of CreateCollectionMutation.');
  }
}

/**
 * Directly upload file to Graphlit using base64 encoding
 * 
 * @param file - The file to upload
 * @param sanitizedFileName - Sanitized filename
 * @param graphlitCollectionId - Graphlit collection ID
 * @returns Graphlit content ID
 */
export async function ingestFileToGraphlit(
  file: File,
  sanitizedFileName: string,
  graphlitCollectionId: string
): Promise<string> {
  console.log(`Ingesting file to Graphlit: ${sanitizedFileName}`);
  
  try {
    // Convert file to base64 for direct upload
    const fileBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(fileBuffer).toString('base64');
    
    // Call graphlit-client with individual parameters (correct format)
    const clientResponse = await graphlit.ingestEncodedFile(
      sanitizedFileName,    // name parameter
      base64Data,          // data parameter
      file.type || 'application/octet-stream', // mimeType parameter
      undefined,           // fileCreationDate (optional)
      undefined,           // fileModifiedDate (optional)
      undefined,           // id (optional)
      false,               // isSynchronous (optional)
      undefined,           // workflow (optional)
      [{ id: graphlitCollectionId }], // collections (optional)
      undefined,           // observations (optional)
      undefined            // correlationId (optional)
    );
    
    if (!clientResponse?.ingestEncodedFile?.id) {
      throw new Error('Graphlit ingestion failed - no content ID returned');
    }
    
    console.log(`Graphlit ingestion successful: ${clientResponse.ingestEncodedFile.id}`);
    return clientResponse.ingestEncodedFile.id;
    
  } catch (error: unknown) {
    console.error(`Graphlit ingestion failed:`, error);
    
    // Extract detailed error information if available
    if (error && typeof error === 'object' && 'networkError' in error) {
      const apolloError = error as { networkError?: { result?: { errors?: unknown[] } } };
      if (apolloError.networkError?.result?.errors) {
        console.error('Graphlit API Error Details:', JSON.stringify(apolloError.networkError.result.errors, null, 2));
      }
    }
    
    if (error && typeof error === 'object' && 'graphQLErrors' in error) {
      const apolloError = error as { graphQLErrors?: unknown[] };
      if (apolloError.graphQLErrors && apolloError.graphQLErrors.length > 0) {
        console.error('GraphQL Errors:', JSON.stringify(apolloError.graphQLErrors, null, 2));
      }
    }
    
    throw error;
  }
}

/**
 * Create a conversation with collections filter and prompt it with a question
 * Returns the response with citations
 */
export async function createConversationAndPrompt(
  collectionIds: string[],
  question: string,
  conversationName = "Dupe Response"
): Promise<{
  conversationId: string;
  response: string;
  citations: any[];
  tokens: number;
  completionTime: string;
}> {
  try {
    console.log(`Creating conversation with ${collectionIds.length} collections`);
    
    // Create conversation with collections filter
    const conversationResponse = await graphlit.createConversation({
      name: conversationName,
      filter: {
        collections: collectionIds.map(id => ({ id }))
      }
    });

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
      citations: message.citations || [],
      tokens: message.tokens || 0,
      completionTime: message.completionTime || 'PT0S'
    };

  } catch (error: unknown) {
    console.error('Graphlit conversation error:', error);
    
    // Extract detailed error information if available
    if (error && typeof error === 'object' && 'networkError' in error) {
      const apolloError = error as { networkError?: { result?: { errors?: unknown[] } } };
      if (apolloError.networkError?.result?.errors) {
        console.error('Graphlit API Error Details:', JSON.stringify(apolloError.networkError.result.errors, null, 2));
      }
    }
    
    if (error && typeof error === 'object' && 'graphQLErrors' in error) {
      const apolloError = error as { graphQLErrors?: unknown[] };
      if (apolloError.graphQLErrors && apolloError.graphQLErrors.length > 0) {
        console.error('GraphQL Errors:', JSON.stringify(apolloError.graphQLErrors, null, 2));
      }
    }
    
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
  citations: any[];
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
      citations: message.citations || [],
      tokens: message.tokens || 0,
      completionTime: message.completionTime || 'PT0S'
    };

  } catch (error: unknown) {
    console.error('Error prompting existing conversation:', error);
    throw error;
  }
} 