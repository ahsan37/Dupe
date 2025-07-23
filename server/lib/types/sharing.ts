/**
 * Sharing System Type Definitions
 * 
 * Purpose: Define all TypeScript interfaces for the share groups functionality
 */

// Database record types
export interface ShareGroup {
    id: string;
    dupe_id: string;
    created_by: string;
    label: string;
    created_at: string;
    expires_at: string | null;
    is_active: boolean;
}

export interface ShareGroupKB {
    share_group_id: string;
    knowledge_base_id: string;
    created_at: string;
}

export interface ShareLink {
    id: string;
    share_group_id: string;
    slug: string;
    password_hash: string | null;
    created_at: string;
    last_accessed_at: string | null;
    access_count: number;
    revoked_at: string | null;
}

export interface ShareEmail {
    id: string;
    share_group_id: string;
    email: string;
    user_id: string | null;
    status: 'pending' | 'accepted' | 'revoked';
    invitation_token: string;
    created_at: string;
    accepted_at: string | null;
    revoked_at: string | null;
}

export interface ShareDomain {
    id: string;
    share_group_id: string;
    domain: string;
    created_at: string;
}

// API Request types
export interface CreateShareGroupRequest {
    kb_ids: string[];
    label?: string;
    expires_at?: string;
    create_link?: boolean;
    link_password?: string;
    custom_slug?: string;
    emails?: string[];
    domains?: string[];
}

// API Response types
export interface CreateShareGroupResponse {
    success: boolean;
    data?: {
        share_group_id: string;
        link_slug?: string;
        kb_count: number;
        email_count: number;
        domain_count: number;
        expires_at: string | null;
    };
    error?: string;
}

export interface ShareLinkInfo {
    slug: string;
    has_password: boolean;
    access_count: number;
    created_at: string;
    last_accessed_at: string | null;
}

export interface ShareEmailInfo {
    email: string;
    status: 'pending' | 'accepted' | 'revoked';
    created_at: string;
    accepted_at: string | null;
}

export interface ShareDomainInfo {
    domain: string;
    created_at: string;
}

export interface ShareGroupDetails {
    id: string;
    label: string;
    created_at: string;
    expires_at: string | null;
    is_active: boolean;
    kb_count: number;
    knowledge_bases: Array<{
        id: string;
        name: string;
    }>;
    links: ShareLinkInfo[];
    emails: ShareEmailInfo[];
    domains: ShareDomainInfo[];
}

// Service operation results
export interface ShareGroupCreationResult {
    success: boolean;
    data?: {
        share_group_id: string;
        link_slug?: string;
        link_id?: string;
        kb_count: number;
        email_count: number;
        domain_count: number;
    };
    error?: string;
}

// Request type for updating share groups
export interface UpdateShareGroupRequest {
    label?: string;
    expires_at?: string | null;
    add_kb_ids?: string[];
    remove_kb_ids?: string[];
    add_emails?: string[];
    remove_emails?: string[];
    add_domains?: string[];
    remove_domains?: string[];
    create_link?: boolean;
    link_password?: string;
    custom_slug?: string;
}

// Response type for update operations
export interface UpdateShareGroupResponse {
    success: boolean;
    data?: {
        share_group_id: string;
        updated_fields: string[];
        kb_count: number;
        email_count: number;
        domain_count: number;
        link_count: number;
    };
    error?: string;
}

// Response type for revoke operations
export interface RevokeShareGroupResponse {
    success: boolean;
    data?: {
        share_group_id: string;
        revoked_at: string;
        revoked_links: number;
        revoked_emails: number;
    };
    error?: string;
}

// Response type for delete operations
export interface DeleteShareGroupResponse {
    success: boolean;
    data?: {
        share_group_id: string;
        deleted_at: string;
    };
    error?: string;
}

// Response type for getting share group details
export interface GetShareGroupResponse {
    success: boolean;
    data?: ShareGroupDetails;
    error?: string;
}

// Validation types
export interface ShareGroupValidation {
    valid: boolean;
    errors: string[];
}

export interface EmailValidation {
    email: string;
    valid: boolean;
    error?: string;
}

export interface DomainValidation {
    domain: string;
    valid: boolean;
    error?: string;
} 