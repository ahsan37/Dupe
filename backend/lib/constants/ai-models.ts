/**
 * Hardcoded AI Model configurations
 * These replace the database-stored AI models for simplicity
 */

export interface AIModelConfig {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  serviceType: 'OPEN_AI' | 'ANTHROPIC' | 'AZURE_OPEN_AI' | 'MISTRAL' | 'GROQ' | 'DEEPSEEK' | 'REPLICATE';
  openaiModel: string;
  temperature: number;
  probability: number;
  completionTokenLimit: number;
  customApiKey?: string;
  customModelName?: string;
  isDefault: boolean;
  graphlitSpecificationId: string; // Pre-created Graphlit specification ID
}

export const AI_MODELS: AIModelConfig[] = [
  {
    id: 'default-gpt4',
    name: 'Default GPT-4',
    description: 'General purpose AI assistant with balanced responses',
    systemPrompt: 'You are a helpful AI assistant. Provide accurate, concise, and well-structured responses based on the knowledge provided to you. Always cite your sources when possible. If you don\'t know the answer based on the knowledge provided, say so. Never make up information.',
    serviceType: 'OPEN_AI',
    openaiModel: 'GPT4O_128K',
    temperature: 0.3,
    probability: 0.95,
    completionTokenLimit: 2048,
    isDefault: true,
    graphlitSpecificationId: 'c17f3806-4973-4243-ae8b-301ea6ff673d'
  },
  {
    id: 'analytical-gpt4',
    name: 'Analytical GPT-4',
    description: 'Focused on detailed analysis and technical responses',
    systemPrompt: 'You are an analytical AI assistant specializing in detailed technical analysis. Break down complex topics into clear, structured explanations. Provide step-by-step reasoning and highlight key insights. Always cite your sources.',
    serviceType: 'OPEN_AI',
    openaiModel: 'GPT4O_128K',
    temperature: 0.3,
    probability: 0.95,
    completionTokenLimit: 3072,
    isDefault: false,
    graphlitSpecificationId: 'c6a3a269-75fb-4e11-98e7-3f60068720b2'
  },
  {
    id: 'creative-gpt4',
    name: 'Creative GPT-4',
    description: 'Optimized for creative and conversational responses',
    systemPrompt: 'You are a creative and engaging AI assistant. Provide thoughtful, nuanced responses that encourage exploration of ideas. Use a conversational tone while maintaining accuracy. Draw connections between concepts and offer multiple perspectives when appropriate.',
    serviceType: 'OPEN_AI',
    openaiModel: 'GPT4O_128K',
    temperature: 0.9,
    probability: 0.9,
    completionTokenLimit: 2048,
    isDefault: false,
    graphlitSpecificationId: 'd2029436-9b50-4bdf-b743-d2b4ddb730ef'
  }
];

/**
 * Get AI model by ID
 */
export function getAIModelById(modelId: string): AIModelConfig | null {
  return AI_MODELS.find(model => model.id === modelId) || null;
}

/**
 * Get the default AI model
 */
export function getDefaultAIModel(): AIModelConfig {
  const defaultModel = AI_MODELS.find(model => model.isDefault);
  if (!defaultModel) {
    throw new Error('No default AI model configured');
  }
  return defaultModel;
}

/**
 * Get all available AI models
 */
export function getAllAIModels(): AIModelConfig[] {
  return AI_MODELS;
} 