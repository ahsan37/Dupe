// Response and conversation related type definitions

export interface GetDupeResponseRequest {
    kb_ids: string[];
    question: string;
    ai_model_id?: string; // Optional AI model ID
}

export interface GraphlitCitation {
    content: {
        id: string;
    };
    index: number;
    text: string;
    startTime?: string;
    endTime?: string;
    pageNumber?: number;
}

export interface GraphlitConversationResponse {
    conversation: {
        id: string;
    };
    message: {
        role: string;
        author?: string;
        message: string;
        citations?: GraphlitCitation[];
        tokens: number;
        completionTime: string;
        timestamp?: string;
    };
    messageCount: number;
}

export interface GetDupeResponseResult {
    success: true;
    conversation_id: string;
    response: string;
    citations: GraphlitCitation[];
    tokens_used: number;
    completion_time: string;
    accessible_kb_count: number;
    total_kb_count: number;
    ai_model_used?: string; // Name of the AI model used
}

export interface GetDupeResponseError {
    success: false;
    error: string;
    accessible_kb_count?: number;
    total_kb_count?: number;
} 