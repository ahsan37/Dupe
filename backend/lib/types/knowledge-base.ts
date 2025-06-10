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
    visibility: string;
    created_at: string;
    document_count: number;
    is_own: boolean;
    is_connected: boolean;
    access_type: string;
    owner_dupe_id: string;
    owner_user_id: string;
    owner_display_name: string;
    owner_avatar_url: string;
    permission: string | null;
} 