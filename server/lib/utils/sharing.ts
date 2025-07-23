/**
 * Sharing System Utility Functions
 * 
 * Purpose: Provide utility functions for share group operations
 */

import crypto from 'crypto';
import { EmailValidation, DomainValidation, ShareGroupValidation } from '@/lib/types/sharing';

/**
 * Slug validation result interface
 */
export interface SlugValidation {
    valid: boolean;
    error?: string;
}

/**
 * Generate a cryptographically secure URL-safe slug for share links
 */
export function generateShareSlug(): string {
    // Generate 12 random bytes and encode as base64url
    const buffer = crypto.randomBytes(12);
    
    // Convert to base64 and make URL-safe
    const base64 = buffer.toString('base64');
    return base64
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, ''); // Remove padding
}

/**
 * Generate a secure invitation token for email invitations
 */
export function generateInvitationToken(): string {
    // Generate 32 random bytes for invitation tokens (more secure)
    const buffer = crypto.randomBytes(32);
    
    const base64 = buffer.toString('base64');
    return base64
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
}

/**
 * Hash a password using Node.js crypto with salt
 */
export async function hashPassword(password: string): Promise<string> {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
}

/**
 * Verify a password against a hash
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
    const [salt, hash] = storedHash.split(':');
    if (!salt || !hash) return false;
    
    const verifyHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return hash === verifyHash;
}

/**
 * Validate email address format
 */
export function validateEmail(email: string): EmailValidation {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (!email || typeof email !== 'string') {
        return {
            email,
            valid: false,
            error: 'Email is required'
        };
    }
    
    if (!emailRegex.test(email)) {
        return {
            email,
            valid: false,
            error: 'Invalid email format'
        };
    }
    
    if (email.length > 254) {
        return {
            email,
            valid: false,
            error: 'Email address too long'
        };
    }
    
    return {
        email: email.toLowerCase().trim(),
        valid: true
    };
}

/**
 * Validate domain format
 */
export function validateDomain(domain: string): DomainValidation {
    // Domain regex: allows letters, numbers, dots, and hyphens
    const domainRegex = /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    
    if (!domain || typeof domain !== 'string') {
        return {
            domain,
            valid: false,
            error: 'Domain is required'
        };
    }
    
    const cleanDomain = domain.toLowerCase().trim();
    
    if (!domainRegex.test(cleanDomain)) {
        return {
            domain,
            valid: false,
            error: 'Invalid domain format'
        };
    }
    
    if (cleanDomain.length > 253) {
        return {
            domain,
            valid: false,
            error: 'Domain name too long'
        };
    }
    
    // Check for common invalid patterns
    if (cleanDomain.startsWith('.') || cleanDomain.endsWith('.') || cleanDomain.includes('..')) {
        return {
            domain,
            valid: false,
            error: 'Invalid domain format'
        };
    }
    
    return {
        domain: cleanDomain,
        valid: true
    };
}

/**
 * Validate multiple email addresses
 */
export function validateEmails(emails: string[]): EmailValidation[] {
    if (!Array.isArray(emails)) {
        return [];
    }
    
    return emails.map(email => validateEmail(email));
}

/**
 * Validate multiple domains
 */
export function validateDomains(domains: string[]): DomainValidation[] {
    if (!Array.isArray(domains)) {
        return [];
    }
    
    return domains.map(domain => validateDomain(domain));
}

/**
 * Validate share group creation request
 */
export function validateShareGroupRequest(data: Record<string, unknown>): ShareGroupValidation {
    const errors: string[] = [];
    
    // Validate kb_ids
    if (!data.kb_ids || !Array.isArray(data.kb_ids) || data.kb_ids.length === 0) {
        errors.push('At least one knowledge base ID is required');
    } else {
        const invalidKbIds = data.kb_ids.filter((id: unknown) => !id || typeof id !== 'string');
        if (invalidKbIds.length > 0) {
            errors.push('All knowledge base IDs must be valid strings');
        }
    }
    
    // Validate label if provided
    if (data.label !== undefined) {
        if (typeof data.label !== 'string') {
            errors.push('Label must be a string');
        } else if (data.label.length > 100) {
            errors.push('Label must be 100 characters or less');
        }
    }
    
    // Validate expires_at if provided
    if (data.expires_at !== undefined) {
        if (typeof data.expires_at !== 'string') {
            errors.push('Expiration date must be a string');
        } else {
            const expiryDate = new Date(data.expires_at);
            if (isNaN(expiryDate.getTime())) {
                errors.push('Invalid expiration date format');
            } else if (expiryDate <= new Date()) {
                errors.push('Expiration date must be in the future');
            }
        }
    }
    
    // Validate create_link if provided
    if (data.create_link !== undefined && typeof data.create_link !== 'boolean') {
        errors.push('create_link must be a boolean');
    }
    
    // Validate link_password if provided
    if (data.link_password !== undefined) {
        if (typeof data.link_password !== 'string') {
            errors.push('Link password must be a string');
        } else if (data.link_password.length < 8) {
            errors.push('Link password must be at least 8 characters');
        } else if (data.link_password.length > 128) {
            errors.push('Link password must be 128 characters or less');
        }
    }
    
    // Validate custom_slug if provided
    if (data.custom_slug !== undefined) {
        if (typeof data.custom_slug !== 'string') {
            errors.push('Custom slug must be a string');
        } else {
            const slugValidation = validateSlugFormat(data.custom_slug);
            if (!slugValidation.valid) {
                errors.push(`Custom slug validation failed: ${slugValidation.error}`);
            }
        }
        
        // Ensure custom_slug is only provided when create_link is true
        if (data.create_link !== true) {
            errors.push('Custom slug can only be specified when creating a link (create_link: true)');
        }
    }
    
    // Validate emails if provided
    if (data.emails !== undefined) {
        if (!Array.isArray(data.emails)) {
            errors.push('Emails must be an array');
        } else {
            const emailValidations = validateEmails(data.emails);
            const invalidEmails = emailValidations.filter(ev => !ev.valid);
            if (invalidEmails.length > 0) {
                errors.push(`Invalid emails: ${invalidEmails.map(ev => ev.error).join(', ')}`);
            }
        }
    }
    
    // Validate domains if provided
    if (data.domains !== undefined) {
        if (!Array.isArray(data.domains)) {
            errors.push('Domains must be an array');
        } else {
            const domainValidations = validateDomains(data.domains);
            const invalidDomains = domainValidations.filter(dv => !dv.valid);
            if (invalidDomains.length > 0) {
                errors.push(`Invalid domains: ${invalidDomains.map(dv => dv.error).join(', ')}`);
            }
        }
    }
    
    return {
        valid: errors.length === 0,
        errors
    };
}

/**
 * Check if a slug is URL-safe
 */
export function isValidSlug(slug: string): boolean {
    const slugRegex = /^[a-zA-Z0-9_-]+$/;
    return slugRegex.test(slug);
}

/**
 * Validate slug format according to database constraints
 */
export function validateSlugFormat(slug: string): SlugValidation {
    if (!slug || typeof slug !== 'string') {
        return {
            valid: false,
            error: 'Slug is required and must be a string'
        };
    }
    
    if (slug.length === 0) {
        return {
            valid: false,
            error: 'Slug cannot be empty'
        };
    }
    
    if (slug.length > 100) {
        return {
            valid: false,
            error: 'Slug must be 100 characters or less'
        };
    }
    
    const slugRegex = /^[a-zA-Z0-9_-]+$/;
    if (!slugRegex.test(slug)) {
        return {
            valid: false,
            error: 'Slug can only contain letters, numbers, underscores, and hyphens'
        };
    }
    
    return {
        valid: true
    };
}

/**
 * Validate update share group request
 */
export function validateUpdateShareGroupRequest(data: Record<string, unknown>): ShareGroupValidation {
    const errors: string[] = [];
    
    // At least one field should be provided for update
    const hasUpdateField = !!(
        data.label !== undefined ||
        data.expires_at !== undefined ||
        (data.add_kb_ids && Array.isArray(data.add_kb_ids) && data.add_kb_ids.length > 0) ||
        (data.remove_kb_ids && Array.isArray(data.remove_kb_ids) && data.remove_kb_ids.length > 0) ||
        (data.add_emails && Array.isArray(data.add_emails) && data.add_emails.length > 0) ||
        (data.remove_emails && Array.isArray(data.remove_emails) && data.remove_emails.length > 0) ||
        (data.add_domains && Array.isArray(data.add_domains) && data.add_domains.length > 0) ||
        (data.remove_domains && Array.isArray(data.remove_domains) && data.remove_domains.length > 0) ||
        data.create_link
    );
    
    if (!hasUpdateField) {
        errors.push('At least one field must be provided for update');
    }
    
    // Validate label if provided
    if (data.label !== undefined) {
        if (typeof data.label !== 'string') {
            errors.push('Label must be a string');
        } else if (data.label.length > 100) {
            errors.push('Label must be 100 characters or less');
        }
    }
    
    // Validate expires_at if provided
    if (data.expires_at !== undefined && data.expires_at !== null) {
        if (typeof data.expires_at !== 'string') {
            errors.push('Expiration date must be a string or null');
        } else {
            const expiryDate = new Date(data.expires_at);
            if (isNaN(expiryDate.getTime())) {
                errors.push('Invalid expiration date format');
            } else if (expiryDate <= new Date()) {
                errors.push('Expiration date must be in the future');
            }
        }
    }
    
    // Validate KB ID arrays
    const kbArrayFields = ['add_kb_ids', 'remove_kb_ids'];
    for (const field of kbArrayFields) {
        if (data[field] !== undefined) {
            if (!Array.isArray(data[field])) {
                errors.push(`${field} must be an array`);
            } else {
                const invalidIds = data[field].filter((id: unknown) => !id || typeof id !== 'string');
                if (invalidIds.length > 0) {
                    errors.push(`${field} contains invalid IDs: ${invalidIds.map((id: unknown) => String(id)).join(', ')}`);
                }
            }
        }
    }
    
    // Validate email arrays
    const emailArrayFields = ['add_emails', 'remove_emails'];
    for (const field of emailArrayFields) {
        if (data[field] !== undefined) {
            if (!Array.isArray(data[field])) {
                errors.push(`${field} must be an array`);
            } else {
                const emailValidations = validateEmails(data[field] as string[]);
                const invalidEmails = emailValidations.filter(ev => !ev.valid);
                if (invalidEmails.length > 0) {
                    errors.push(`${field} contains invalid emails: ${invalidEmails.map(ev => ev.error).join(', ')}`);
                }
            }
        }
    }
    
    // Validate domain arrays
    const domainArrayFields = ['add_domains', 'remove_domains'];
    for (const field of domainArrayFields) {
        if (data[field] !== undefined) {
            if (!Array.isArray(data[field])) {
                errors.push(`${field} must be an array`);
            } else {
                const domainValidations = validateDomains(data[field] as string[]);
                const invalidDomains = domainValidations.filter(dv => !dv.valid);
                if (invalidDomains.length > 0) {
                    errors.push(`${field} contains invalid domains: ${invalidDomains.map(dv => dv.error).join(', ')}`);
                }
            }
        }
    }
    
    // Validate create_link if provided
    if (data.create_link !== undefined && typeof data.create_link !== 'boolean') {
        errors.push('create_link must be a boolean');
    }
    
    // Validate link_password if provided
    if (data.link_password !== undefined) {
        if (typeof data.link_password !== 'string') {
            errors.push('Link password must be a string');
        } else if (data.link_password.length < 8) {
            errors.push('Link password must be at least 8 characters');
        } else if (data.link_password.length > 128) {
            errors.push('Link password must be 128 characters or less');
        }
    }
    
    // Validate custom_slug if provided
    if (data.custom_slug !== undefined) {
        if (typeof data.custom_slug !== 'string') {
            errors.push('Custom slug must be a string');
        } else {
            const slugValidation = validateSlugFormat(data.custom_slug);
            if (!slugValidation.valid) {
                errors.push(`Custom slug validation failed: ${slugValidation.error}`);
            }
        }
        
        // Ensure custom_slug is only provided when create_link is true
        if (data.create_link !== true) {
            errors.push('Custom slug can only be specified when creating a link (create_link: true)');
        }
    }
    
    return {
        valid: errors.length === 0,
        errors
    };
}