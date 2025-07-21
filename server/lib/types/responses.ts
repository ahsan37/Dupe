// // Response and conversation related type definitions

// import type { GraphlitCitation, GraphlitConversationResponse } from './graphlit';

// export interface GetDupeResponseRequest {
//     kb_ids: string[];
//     question: string;
//     ai_model_id?: string; // Optional AI model ID
// }

// // Re-export for backward compatibility
// export type { GraphlitCitation, GraphlitConversationResponse };

// export interface GetDupeResponseResult {
//     success: true;
//     conversation_id: string;
//     response: string;
//     citations: GraphlitCitation[];
//     tokens_used: number;
//     completion_time: string;
//     accessible_kb_count: number;
//     total_kb_count: number;
//     ai_model_used?: string; // Name of the AI model used
// }

// export interface GetDupeResponseError {
//     success: false;
//     error: string;
//     accessible_kb_count?: number;
//     total_kb_count?: number;
// } 