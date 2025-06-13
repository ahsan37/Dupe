import { graphlit } from './client';
import { AIModelConfig } from '@/lib/constants/ai-models';
import { handleGraphlitError } from './utils';

// Cache for storing created specification IDs to avoid recreating them
const specificationCache = new Map<string, string>();

/**
 * Create or get cached Graphlit specification based on AI model configuration
 */
export async function ensureGraphlitSpecification(
  aiModelConfig: AIModelConfig
): Promise<string> {
  // Check cache first
  const cacheKey = aiModelConfig.id;
  if (specificationCache.has(cacheKey)) {
    const cachedId = specificationCache.get(cacheKey)!;
    console.log(`Using cached Graphlit specification: ${cachedId} for model: ${aiModelConfig.name}`);
    return cachedId;
  }

  try {
    console.log(`Creating Graphlit specification: ${aiModelConfig.name}`);
    
    // Prepare the OpenAI configuration
    const openAIConfig = aiModelConfig.serviceType === 'OPEN_AI' ? {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      model: aiModelConfig.openaiModel as any, // Graphlit SDK enum type, cast needed for compatibility
      temperature: aiModelConfig.temperature,
      probability: aiModelConfig.probability,
      completionTokenLimit: aiModelConfig.completionTokenLimit,
      ...(aiModelConfig.openaiModel === 'CUSTOM' && {
        key: aiModelConfig.customApiKey,
        modelName: aiModelConfig.customModelName
      })
    } : undefined;

    // Create new specification
    const response = await graphlit.createSpecification({
      name: aiModelConfig.name,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      type: 'COMPLETION' as any, // Graphlit SDK SpecificationTypes enum
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      serviceType: aiModelConfig.serviceType as any, // Graphlit SDK ModelServiceTypes enum
      systemPrompt: aiModelConfig.systemPrompt,
      openAI: openAIConfig
    });
    
    if (!response?.createSpecification?.id) {
      throw new Error('Failed to create Graphlit specification - no specification ID returned');
    }
    
    const specificationId = response.createSpecification.id;
    
    // Cache the specification ID
    specificationCache.set(cacheKey, specificationId);
    
    console.log(`Created and cached Graphlit specification: ${specificationId} for model: ${aiModelConfig.name}`);
    return specificationId;

  } catch (error: unknown) {
    handleGraphlitError(error, 'specification');
    throw error;
  }
}

/**
 * Delete a Graphlit specification and remove from cache
 */
export async function deleteGraphlitSpecification(specificationId: string, modelId?: string): Promise<void> {
  try {
    console.log(`Deleting Graphlit specification: ${specificationId}`);
    
    const response = await graphlit.deleteSpecification(specificationId);
    
    if (!response?.deleteSpecification?.id) {
      throw new Error('Failed to delete Graphlit specification');
    }
    
    // Remove from cache if modelId is provided
    if (modelId) {
      specificationCache.delete(modelId);
    }
    
    console.log(`Deleted Graphlit specification: ${specificationId}`);
    
  } catch (error: unknown) {
    handleGraphlitError(error, 'specification deletion');
    throw error;
  }
}

/**
 * Clear the specification cache (useful for testing or when models change)
 */
export function clearSpecificationCache(): void {
  specificationCache.clear();
  console.log('Cleared Graphlit specification cache');
} 