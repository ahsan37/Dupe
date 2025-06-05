// Knowledge Base related type definitions

export interface ValidatedFormData {
    file: File;
    kb_ids: string[];
    sanitizedFileName: string;
}

export interface ValidatedTextData {
    text: string;
    kb_ids: string[];
    title?: string;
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