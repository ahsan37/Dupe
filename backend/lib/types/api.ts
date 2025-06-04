// API-related type definitions

export interface ValidatedFormData {
    file: File;
    kb_ids: string[];
    sanitizedFileName: string;
}

export interface ProcessKbResult {
    kb_id: string;
    success: boolean;
    error?: string;
    graphlit_content_id?: string;
    knowledge_item_uri?: string;
    storage_path?: string;
}

export interface KnowledgeBaseData {
    id: string;
    name: string;
    graphlit_collection_id: string | null;
    dupe_id: string;
}

export interface GetDupeResponseRequest {
    kb_ids: string[];
    question: string;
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
}

export interface GetDupeResponseError {
    success: false;
    error: string;
    accessible_kb_count?: number;
    total_kb_count?: number;
} 