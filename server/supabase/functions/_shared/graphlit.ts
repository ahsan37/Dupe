import { Graphlit } from "graphlit-client";

export const graphlit = new Graphlit(
  Deno.env.get('GRAPHLIT_ORGANIZATION_ID')!,
  Deno.env.get('GRAPHLIT_ENVIRONMENT_ID')!,
  Deno.env.get('GRAPHLIT_JWT_SECRET')!,
  undefined, // ownerId
  undefined, // userId
  Deno.env.get('GRAPHLIT_API_URI')!
);

/**
 * This function is an extra layer of defense to ensure that there is a collection in graphlit 
 * associated with the knowledge base. We pass in the name of the collection and the graphlit_collection_id 
 * retrieved from the associated knowledge base in the knowledge_bases table. If the ID passed in is null, that
 * means there is no associated collection in graphlit and we need to create one with the name.
 * 
 * @param graphlitCollectionName the name should always be of the format kb_{$kb_id}
 * @param knowledgeBaseGraphlitCollectionId the graphlit_collection_id of the knowledge base (may be null)
 * @returns the graphlit_collection_id of the collection in graphlit
 */
export async function ensureCollection(graphlitCollectionName: string, knowledgeBaseGraphlitCollectionId?: string) {
  if (knowledgeBaseGraphlitCollectionId)
    {
        return knowledgeBaseGraphlitCollectionId;
    }
  
  const response = await graphlit.createCollection({ name: graphlitCollectionName });

  // The type is CreateCollectionMutation. Let's try accessing createCollection directly.
  if (response && response.createCollection && response.createCollection.id) {
    return response.createCollection.id;
  } else {
    console.error('Failed to create or retrieve collection ID. Response structure:', JSON.stringify(response, null, 2));
    throw new Error('Could not find collection ID in the expected structure of CreateCollectionMutation.');
  }
}
