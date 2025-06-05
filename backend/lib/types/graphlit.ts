// Graphlit-specific type definitions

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

export interface GraphlitConversationInput {
    name: string;
    filter: {
        collections: Array<{ id: string }>;
    };
    specification?: { id: string };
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