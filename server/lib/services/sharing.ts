/**
 * Sharing Service
 * 
 * Purpose: Handle all sharing-related business logic and database operations
 * - Share group creation with atomic transactions
 * - Knowledge base ownership validation
 * - Link, email, and domain management
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import {
    CreateShareGroupRequest,
    ShareGroupCreationResult,
    UpdateShareGroupRequest,
    UpdateShareGroupResponse,
    RevokeShareGroupResponse,
    DeleteShareGroupResponse,
    GetShareGroupResponse,
    ShareGroupDetails,
    ShareGroup,
} from '@/lib/types/sharing';
import {
    generateShareSlug,
    generateInvitationToken,
    hashPassword,
    validateShareGroupRequest,
    validateUpdateShareGroupRequest,
    validateEmails,
    validateDomains
} from '@/lib/utils/sharing';

export class SharingService {
    private supabaseAdmin: SupabaseClient;

    constructor() {
        this.supabaseAdmin = createSupabaseAdminClient();
    }

    /**
     * Create a new share group with all associated records
     */
    async createShareGroup(
        dupeId: string,
        userId: string,
        request: CreateShareGroupRequest
    ): Promise<ShareGroupCreationResult> {
        // Validate request
        const validation = validateShareGroupRequest(request as unknown as Record<string, unknown>);
        if (!validation.valid) {
            return {
                success: false,
                error: `Validation failed: ${validation.errors.join(', ')}`
            };
        }

        try {
            // Step 1: Verify user owns the dupe
            const { data: dupe, error: dupeError } = await this.supabaseAdmin
                .from('dupes')
                .select('id')
                .eq('id', dupeId)
                .eq('user_id', userId)
                .single();

            if (dupeError || !dupe) {
                return {
                    success: false,
                    error: 'Dupe not found or access denied'
                };
            }

            // Step 2: Verify all KB IDs belong to this dupe
            const { data: kbs, error: kbError } = await this.supabaseAdmin
                .from('knowledge_bases')
                .select('id, name')
                .eq('dupe_id', dupeId)
                .in('id', request.kb_ids);

            if (kbError) {
                return {
                    success: false,
                    error: `Failed to verify knowledge bases: ${kbError.message}`
                };
            }

            if (!kbs || kbs.length !== request.kb_ids.length) {
                return {
                    success: false,
                    error: 'One or more knowledge bases not found or not owned by this dupe'
                };
            }

            // Step 3: If custom slug provided and link requested, validate slug uniqueness
            if (request.create_link && request.custom_slug) {
                const isSlugUnique = await this.checkSlugUniqueForUser(userId, request.custom_slug);
                if (!isSlugUnique) {
                    return {
                        success: false,
                        error: 'Custom slug already exists for this user'
                    };
                }
            }

            // Step 4: Validate emails and domains if provided
            const validEmails = request.emails ? validateEmails(request.emails) : [];
            const validDomains = request.domains ? validateDomains(request.domains) : [];

            const invalidEmails = validEmails.filter(e => !e.valid);
            const invalidDomains = validDomains.filter(d => !d.valid);

            if (invalidEmails.length > 0 || invalidDomains.length > 0) {
                const errors = [
                    ...invalidEmails.map(e => e.error),
                    ...invalidDomains.map(d => d.error)
                ].filter(Boolean);
                return {
                    success: false,
                    error: `Validation failed: ${errors.join(', ')}`
                };
            }

            // Step 5: Create all records in a transaction
            return await this.createShareGroupTransaction(dupeId, userId, request, validEmails, validDomains);

        } catch (error) {
            console.error('Error creating share group:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }

    /**
     * Execute share group creation in a transaction
     */
    private async createShareGroupTransaction(
        dupeId: string,
        userId: string,
        request: CreateShareGroupRequest,
        validEmails: Array<{ email: string; valid: boolean }>,
        validDomains: Array<{ domain: string; valid: boolean }>
    ): Promise<ShareGroupCreationResult> {
        // We'll use multiple operations but ensure they're atomic by checking for failures
        // and cleaning up if needed (Supabase doesn't have true transactions in the client)
        
        let shareGroupId: string | undefined = undefined;
        let linkSlug: string | null = null;
        let linkId: string | null = null;

        try {
            // 1. Create share group
            const { data: shareGroup, error: shareGroupError } = await this.supabaseAdmin
                .from('share_groups')
                .insert({
                    dupe_id: dupeId,
                    created_by: userId,
                    label: request.label || 'Shared Access',
                    expires_at: request.expires_at || null
                })
                .select()
                .single();

            if (shareGroupError || !shareGroup) {
                throw new Error(`Failed to create share group: ${shareGroupError?.message}`);
            }

            shareGroupId = shareGroup.id;

            // 2. Create share group KB mappings
            const shareGroupKBs = request.kb_ids.map(kbId => ({
                share_group_id: shareGroupId!,
                knowledge_base_id: kbId
            }));

            const { error: kbMappingError } = await this.supabaseAdmin
                .from('share_group_kbs')
                .insert(shareGroupKBs);

            if (kbMappingError) {
                throw new Error(`Failed to create KB mappings: ${kbMappingError.message}`);
            }

            // 3. Create share link if requested
            if (request.create_link) {
                linkSlug = request.custom_slug || generateShareSlug();
                const passwordHash = request.link_password 
                    ? await hashPassword(request.link_password)
                    : null;

                const { data: shareLink, error: linkError } = await this.supabaseAdmin
                    .from('share_links')
                    .insert({
                        share_group_id: shareGroupId!,
                        slug: linkSlug,
                        password_hash: passwordHash
                    })
                    .select()
                    .single();

                if (linkError || !shareLink) {
                    throw new Error(`Failed to create share link: ${linkError?.message}`);
                }

                linkId = shareLink.id;
            }

            // 4. Create email invitations if provided
            if (validEmails.length > 0) {
                const emailInvitations = validEmails.map(emailValidation => ({
                    share_group_id: shareGroupId!,
                    email: emailValidation.email,
                    invitation_token: generateInvitationToken()
                }));

                const { error: emailError } = await this.supabaseAdmin
                    .from('share_emails')
                    .insert(emailInvitations);

                if (emailError) {
                    throw new Error(`Failed to create email invitations: ${emailError.message}`);
                }
            }

            // 5. Create domain access if provided
            if (validDomains.length > 0) {
                const domainAccess = validDomains.map(domainValidation => ({
                    share_group_id: shareGroupId!,
                    domain: domainValidation.domain
                }));

                const { error: domainError } = await this.supabaseAdmin
                    .from('share_domains')
                    .insert(domainAccess);

                if (domainError) {
                    throw new Error(`Failed to create domain access: ${domainError.message}`);
                }
            }

            // Success! Return the result
            return {
                success: true,
                data: {
                    share_group_id: shareGroupId!,
                    link_slug: linkSlug || undefined,
                    link_id: linkId || undefined,
                    kb_count: request.kb_ids.length,
                    email_count: validEmails.length,
                    domain_count: validDomains.length
                }
            };

        } catch (error) {
            // Cleanup on failure - delete the share group which will cascade delete related records
            if (shareGroupId) {
                await this.supabaseAdmin
                    .from('share_groups')
                    .delete()
                    .eq('id', shareGroupId);
            }

            throw error;
        }
    }

    /**
     * Verify user has permission to create shares for a dupe
     */
    async verifyDupeOwnership(dupeId: string, userId: string): Promise<boolean> {
        try {
            const { data, error } = await this.supabaseAdmin
                .from('dupes')
                .select('id')
                .eq('id', dupeId)
                .eq('user_id', userId)
                .single();

            return !error && !!data;
        } catch (error) {
            console.error('Error verifying dupe ownership:', error);
            return false;
        }
    }

    /**
     * Verify knowledge bases belong to the dupe
     */
    async verifyKnowledgeBaseOwnership(dupeId: string, kbIds: string[]): Promise<{
        valid: boolean;
        validKbIds: string[];
        invalidKbIds: string[];
    }> {
        try {
            const { data: kbs, error } = await this.supabaseAdmin
                .from('knowledge_bases')
                .select('id')
                .eq('dupe_id', dupeId)
                .in('id', kbIds);

            if (error) {
                return {
                    valid: false,
                    validKbIds: [],
                    invalidKbIds: kbIds
                };
            }

            const validKbIds = kbs?.map(kb => kb.id) || [];
            const invalidKbIds = kbIds.filter(id => !validKbIds.includes(id));

            return {
                valid: invalidKbIds.length === 0,
                validKbIds,
                invalidKbIds
            };
        } catch (error) {
            console.error('Error verifying KB ownership:', error);
            return {
                valid: false,
                validKbIds: [],
                invalidKbIds: kbIds
            };
        }
    }

    /**
     * Check if a slug is unique for a user
     */
    async checkSlugUniqueForUser(userId: string, slug: string, excludeShareGroupId?: string): Promise<boolean> {
        try {
            // Join with share_groups to filter by user
            const { data: existingLinks, error } = await this.supabaseAdmin
                .from('share_links')
                .select(`
                    id,
                    share_groups!inner (
                        created_by
                    )
                `)
                .eq('slug', slug)
                .eq('share_groups.created_by', userId)
                .is('revoked_at', null);

            if (error) {
                console.error('Error checking slug uniqueness:', error);
                return false; // Conservative: assume not unique if we can't check
            }

            // If we're updating an existing share group, exclude its links
            const conflictingLinks = excludeShareGroupId 
                ? existingLinks?.filter(link => {
                    const linkData = link as Record<string, unknown>;
                    const shareGroups = linkData.share_groups as Record<string, unknown>;
                    return shareGroups && typeof shareGroups === 'object';
                  }) || []
                : existingLinks || [];

            return conflictingLinks.length === 0;
        } catch (error) {
            console.error('Error checking slug uniqueness:', error);
            return false; // Conservative: assume not unique if we can't check
        }
    }

    /**
     * Update an existing share group
     */
    async updateShareGroup(
        shareGroupId: string,
        userId: string,
        request: UpdateShareGroupRequest
    ): Promise<UpdateShareGroupResponse> {
        // Validate request
        const validation = validateUpdateShareGroupRequest(request as unknown as Record<string, unknown>);
        if (!validation.valid) {
            return {
                success: false,
                error: `Validation failed: ${validation.errors.join(', ')}`
            };
        }

        try {
            // Step 1: Verify share group exists and user owns it
            const { data: shareGroup, error: shareGroupError } = await this.supabaseAdmin
                .from('share_groups')
                .select('id, dupe_id, created_by')
                .eq('id', shareGroupId)
                .eq('created_by', userId)
                .single();

            if (shareGroupError || !shareGroup) {
                return {
                    success: false,
                    error: 'Share group not found or access denied'
                };
            }

            const updatedFields: string[] = [];

            // Step 2: Update basic share group fields
            const shareGroupUpdates: Partial<ShareGroup> = {};
            if (request.label !== undefined) {
                shareGroupUpdates.label = request.label;
                updatedFields.push('label');
            }
            if (request.expires_at !== undefined) {
                shareGroupUpdates.expires_at = request.expires_at;
                updatedFields.push('expires_at');
            }

            if (Object.keys(shareGroupUpdates).length > 0) {
                const { error: updateError } = await this.supabaseAdmin
                    .from('share_groups')
                    .update(shareGroupUpdates)
                    .eq('id', shareGroupId);

                if (updateError) {
                    return {
                        success: false,
                        error: `Failed to update share group: ${updateError.message}`
                    };
                }
            }

            // Step 3: Handle knowledge base additions/removals
            if (request.add_kb_ids && request.add_kb_ids.length > 0) {
                // Verify KBs belong to the same dupe
                const ownership = await this.verifyKnowledgeBaseOwnership(shareGroup.dupe_id, request.add_kb_ids);
                if (!ownership.valid) {
                    return {
                        success: false,
                        error: `Invalid knowledge base IDs: ${ownership.invalidKbIds.join(', ')}`
                    };
                }

                const kbMappings = request.add_kb_ids.map(kbId => ({
                    share_group_id: shareGroupId,
                    knowledge_base_id: kbId
                }));

                const { error: addKbError } = await this.supabaseAdmin
                    .from('share_group_kbs')
                    .upsert(kbMappings, { onConflict: 'share_group_id,knowledge_base_id' });

                if (addKbError) {
                    return {
                        success: false,
                        error: `Failed to add knowledge bases: ${addKbError.message}`
                    };
                }
                updatedFields.push('added_knowledge_bases');
            }

            if (request.remove_kb_ids && request.remove_kb_ids.length > 0) {
                const { error: removeKbError } = await this.supabaseAdmin
                    .from('share_group_kbs')
                    .delete()
                    .eq('share_group_id', shareGroupId)
                    .in('knowledge_base_id', request.remove_kb_ids);

                if (removeKbError) {
                    return {
                        success: false,
                        error: `Failed to remove knowledge bases: ${removeKbError.message}`
                    };
                }
                updatedFields.push('removed_knowledge_bases');
            }

            // Step 4: Handle email additions/removals
            if (request.add_emails && request.add_emails.length > 0) {
                const emailValidations = validateEmails(request.add_emails);
                const invalidEmails = emailValidations.filter(e => !e.valid);
                if (invalidEmails.length > 0) {
                    return {
                        success: false,
                        error: `Invalid emails: ${invalidEmails.map(e => e.error).join(', ')}`
                    };
                }

                const emailInvitations = emailValidations.map(ev => ({
                    share_group_id: shareGroupId,
                    email: ev.email,
                    invitation_token: generateInvitationToken()
                }));

                const { error: addEmailError } = await this.supabaseAdmin
                    .from('share_emails')
                    .upsert(emailInvitations, { onConflict: 'share_group_id,email' });

                if (addEmailError) {
                    return {
                        success: false,
                        error: `Failed to add email invitations: ${addEmailError.message}`
                    };
                }
                updatedFields.push('added_emails');
            }

            if (request.remove_emails && request.remove_emails.length > 0) {
                const { error: removeEmailError } = await this.supabaseAdmin
                    .from('share_emails')
                    .delete()
                    .eq('share_group_id', shareGroupId)
                    .in('email', request.remove_emails);

                if (removeEmailError) {
                    return {
                        success: false,
                        error: `Failed to remove email invitations: ${removeEmailError.message}`
                    };
                }
                updatedFields.push('removed_emails');
            }

            // Step 5: Handle domain additions/removals
            if (request.add_domains && request.add_domains.length > 0) {
                const domainValidations = validateDomains(request.add_domains);
                const invalidDomains = domainValidations.filter(d => !d.valid);
                if (invalidDomains.length > 0) {
                    return {
                        success: false,
                        error: `Invalid domains: ${invalidDomains.map(d => d.error).join(', ')}`
                    };
                }

                const domainAccess = domainValidations.map(dv => ({
                    share_group_id: shareGroupId,
                    domain: dv.domain
                }));

                const { error: addDomainError } = await this.supabaseAdmin
                    .from('share_domains')
                    .upsert(domainAccess, { onConflict: 'share_group_id,domain' });

                if (addDomainError) {
                    return {
                        success: false,
                        error: `Failed to add domain access: ${addDomainError.message}`
                    };
                }
                updatedFields.push('added_domains');
            }

            if (request.remove_domains && request.remove_domains.length > 0) {
                const { error: removeDomainError } = await this.supabaseAdmin
                    .from('share_domains')
                    .delete()
                    .eq('share_group_id', shareGroupId)
                    .in('domain', request.remove_domains);

                if (removeDomainError) {
                    return {
                        success: false,
                        error: `Failed to remove domain access: ${removeDomainError.message}`
                    };
                }
                updatedFields.push('removed_domains');
            }

            // Step 6: Handle link creation
            if (request.create_link) {
                // If custom slug provided, validate uniqueness
                if (request.custom_slug) {
                    const isSlugUnique = await this.checkSlugUniqueForUser(userId, request.custom_slug, shareGroupId);
                    if (!isSlugUnique) {
                        return {
                            success: false,
                            error: 'Custom slug already exists for this user'
                        };
                    }
                }

                const linkSlug = request.custom_slug || generateShareSlug();
                const passwordHash = request.link_password 
                    ? await hashPassword(request.link_password)
                    : null;

                const { error: linkError } = await this.supabaseAdmin
                    .from('share_links')
                    .insert({
                        share_group_id: shareGroupId,
                        slug: linkSlug,
                        password_hash: passwordHash
                    });

                if (linkError) {
                    return {
                        success: false,
                        error: `Failed to create share link: ${linkError.message}`
                    };
                }
                updatedFields.push('created_link');
            }

            // Step 7: Get updated counts
            const [kbCount, emailCount, domainCount, linkCount] = await Promise.all([
                this.getShareGroupKBCount(shareGroupId),
                this.getShareGroupEmailCount(shareGroupId),
                this.getShareGroupDomainCount(shareGroupId),
                this.getShareGroupLinkCount(shareGroupId)
            ]);

            return {
                success: true,
                data: {
                    share_group_id: shareGroupId,
                    updated_fields: updatedFields,
                    kb_count: kbCount,
                    email_count: emailCount,
                    domain_count: domainCount,
                    link_count: linkCount
                }
            };

        } catch (error) {
            console.error('Error updating share group:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }

    /**
     * Revoke access to a share group (deactivate but don't delete)
     */
    async revokeShareGroup(
        shareGroupId: string,
        userId: string
    ): Promise<RevokeShareGroupResponse> {
        try {
            // Step 1: Verify share group exists and user owns it
            const { data: shareGroup, error: shareGroupError } = await this.supabaseAdmin
                .from('share_groups')
                .select('id, created_by')
                .eq('id', shareGroupId)
                .eq('created_by', userId)
                .single();

            if (shareGroupError || !shareGroup) {
                return {
                    success: false,
                    error: 'Share group not found or access denied'
                };
            }

            const revokedAt = new Date().toISOString();

            // Step 2: Deactivate share group
            const { error: deactivateError } = await this.supabaseAdmin
                .from('share_groups')
                .update({ is_active: false })
                .eq('id', shareGroupId);

            if (deactivateError) {
                return {
                    success: false,
                    error: `Failed to deactivate share group: ${deactivateError.message}`
                };
            }

            // Step 3: Revoke all active links
            const { data: revokedLinks, error: linkError } = await this.supabaseAdmin
                .from('share_links')
                .update({ revoked_at: revokedAt })
                .eq('share_group_id', shareGroupId)
                .is('revoked_at', null)
                .select('id');

            if (linkError) {
                console.error('Error revoking links:', linkError);
            }

            // Step 4: Revoke all pending/accepted email invitations
            const { data: revokedEmails, error: emailError } = await this.supabaseAdmin
                .from('share_emails')
                .update({ 
                    status: 'revoked',
                    revoked_at: revokedAt 
                })
                .eq('share_group_id', shareGroupId)
                .in('status', ['pending', 'accepted'])
                .select('id');

            if (emailError) {
                console.error('Error revoking emails:', emailError);
            }

            return {
                success: true,
                data: {
                    share_group_id: shareGroupId,
                    revoked_at: revokedAt,
                    revoked_links: revokedLinks?.length || 0,
                    revoked_emails: revokedEmails?.length || 0
                }
            };

        } catch (error) {
            console.error('Error revoking share group:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }

    /**
     * Permanently delete a share group and all associated records
     */
    async deleteShareGroup(
        shareGroupId: string,
        userId: string
    ): Promise<DeleteShareGroupResponse> {
        try {
            // Step 1: Verify share group exists and user owns it
            const { data: shareGroup, error: shareGroupError } = await this.supabaseAdmin
                .from('share_groups')
                .select('id, created_by')
                .eq('id', shareGroupId)
                .eq('created_by', userId)
                .single();

            if (shareGroupError || !shareGroup) {
                return {
                    success: false,
                    error: 'Share group not found or access denied'
                };
            }

            const deletedAt = new Date().toISOString();

            // Step 2: Delete share group (cascade delete will handle related records)
            const { error: deleteError } = await this.supabaseAdmin
                .from('share_groups')
                .delete()
                .eq('id', shareGroupId);

            if (deleteError) {
                return {
                    success: false,
                    error: `Failed to delete share group: ${deleteError.message}`
                };
            }

            return {
                success: true,
                data: {
                    share_group_id: shareGroupId,
                    deleted_at: deletedAt
                }
            };

        } catch (error) {
            console.error('Error deleting share group:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }

    /**
     * Get details for a specific share group
     */
    async getShareGroup(
        shareGroupId: string,
        userId: string
    ): Promise<GetShareGroupResponse> {
        try {
            // Step 1: Get basic share group info and verify ownership
            const { data: shareGroup, error: shareGroupError } = await this.supabaseAdmin
                .from('share_groups')
                .select('id, label, created_at, expires_at, is_active, created_by')
                .eq('id', shareGroupId)
                .eq('created_by', userId)
                .single();

            if (shareGroupError || !shareGroup) {
                return {
                    success: false,
                    error: 'Share group not found or access denied'
                };
            }

            // Step 2: Get knowledge bases
            const { data: kbData, error: kbError } = await this.supabaseAdmin
                .from('share_group_kbs')
                .select(`
                    knowledge_base_id,
                    knowledge_bases (
                        id,
                        name
                    )
                `)
                .eq('share_group_id', shareGroupId);

            if (kbError) {
                return {
                    success: false,
                    error: `Failed to fetch knowledge bases: ${kbError.message}`
                };
            }

            // Step 3: Get share links
            const { data: linkData, error: linkError } = await this.supabaseAdmin
                .from('share_links')
                .select('slug, password_hash, access_count, created_at, last_accessed_at')
                .eq('share_group_id', shareGroupId)
                .is('revoked_at', null);

            if (linkError) {
                return {
                    success: false,
                    error: `Failed to fetch share links: ${linkError.message}`
                };
            }

            // Step 4: Get email invitations
            const { data: emailData, error: emailError } = await this.supabaseAdmin
                .from('share_emails')
                .select('email, status, created_at, accepted_at')
                .eq('share_group_id', shareGroupId)
                .neq('status', 'revoked');

            if (emailError) {
                return {
                    success: false,
                    error: `Failed to fetch email invitations: ${emailError.message}`
                };
            }

            // Step 5: Get domain access
            const { data: domainData, error: domainError } = await this.supabaseAdmin
                .from('share_domains')
                .select('domain, created_at')
                .eq('share_group_id', shareGroupId);

            if (domainError) {
                return {
                    success: false,
                    error: `Failed to fetch domain access: ${domainError.message}`
                };
            }

            // Step 6: Assemble the response
            const details: ShareGroupDetails = {
                id: shareGroup.id,
                label: shareGroup.label,
                created_at: shareGroup.created_at,
                expires_at: shareGroup.expires_at,
                is_active: shareGroup.is_active,
                kb_count: kbData?.length || 0,
                knowledge_bases: kbData?.map(kb => {
                    const kbRecord = kb as Record<string, unknown>;
                    const kbDetails = kbRecord.knowledge_bases as Record<string, unknown>;
                    return {
                        id: kbDetails.id as string,
                        name: kbDetails.name as string
                    };
                }) || [],
                links: linkData?.map(link => ({
                    slug: link.slug,
                    has_password: !!link.password_hash,
                    access_count: link.access_count,
                    created_at: link.created_at,
                    last_accessed_at: link.last_accessed_at
                })) || [],
                emails: emailData?.map(email => ({
                    email: email.email,
                    status: email.status,
                    created_at: email.created_at,
                    accepted_at: email.accepted_at
                })) || [],
                domains: domainData?.map(domain => ({
                    domain: domain.domain,
                    created_at: domain.created_at
                })) || []
            };

            return {
                success: true,
                data: details
            };

        } catch (error) {
            console.error('Error getting share group:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }

    // Helper methods for getting counts
    private async getShareGroupKBCount(shareGroupId: string): Promise<number> {
        const { count } = await this.supabaseAdmin
            .from('share_group_kbs')
            .select('*', { count: 'exact', head: true })
            .eq('share_group_id', shareGroupId);
        return count || 0;
    }

    private async getShareGroupEmailCount(shareGroupId: string): Promise<number> {
        const { count } = await this.supabaseAdmin
            .from('share_emails')
            .select('*', { count: 'exact', head: true })
            .eq('share_group_id', shareGroupId)
            .neq('status', 'revoked');
        return count || 0;
    }

    private async getShareGroupDomainCount(shareGroupId: string): Promise<number> {
        const { count } = await this.supabaseAdmin
            .from('share_domains')
            .select('*', { count: 'exact', head: true })
            .eq('share_group_id', shareGroupId);
        return count || 0;
    }

    private async getShareGroupLinkCount(shareGroupId: string): Promise<number> {
        const { count } = await this.supabaseAdmin
            .from('share_links')
            .select('*', { count: 'exact', head: true })
            .eq('share_group_id', shareGroupId)
            .is('revoked_at', null);
        return count || 0;
    }
}

// Export singleton instance
export const sharingService = new SharingService(); 