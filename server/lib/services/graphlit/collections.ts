import { graphlit } from './client';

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