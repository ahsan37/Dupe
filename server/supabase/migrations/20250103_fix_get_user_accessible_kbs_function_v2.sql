-- Migration: Fix get_user_accessible_knowledge_bases function to use share_group_kbs instead of knowledge_base_access
-- This replaces the old knowledge_base_access table references with the new share_group_kbs infrastructure

CREATE OR REPLACE FUNCTION public.get_user_accessible_knowledge_bases(
    p_user_id uuid
)
RETURNS TABLE(
    id uuid,
    name text,
    visibility text,
    created_at timestamptz,
    summary text,
    dupe_id uuid,
    document_count integer,
    is_own boolean,
    is_connected boolean,
    access_type text,
    owner_dupe_id uuid,
    owner_user_id uuid,
    owner_display_name text,
    owner_avatar_url text,
    permission text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    
    -- 1. User's own knowledge bases
    SELECT 
        kb.id,
        kb.name,
        kb.visibility,
        kb.created_at,
        kb.summary,
        kb.dupe_id,
        COALESCE((
            SELECT COUNT(*)::INTEGER 
            FROM knowledge_items ki 
            WHERE ki.kb_id = kb.id
        ), 0) as document_count,
        TRUE as is_own,
        FALSE as is_connected,
        'owner'::TEXT as access_type,
        NULL::UUID as owner_dupe_id,
        NULL::UUID as owner_user_id,
        NULL::TEXT as owner_display_name,
        NULL::TEXT as owner_avatar_url,
        NULL::TEXT as permission
    FROM knowledge_bases kb
    JOIN dupes d ON kb.dupe_id = d.id
    WHERE d.user_id = p_user_id
    
    UNION ALL
    
    -- 2. KBs from connections where owner set visibility="public" (auto-access)
    -- Now using share_groups infrastructure instead of dupe_connections
    SELECT 
        kb.id,
        kb.name,
        kb.visibility,
        kb.created_at,
        kb.summary,
        kb.dupe_id,
        COALESCE((
            SELECT COUNT(*)::INTEGER 
            FROM knowledge_items ki 
            WHERE ki.kb_id = kb.id
        ), 0) as document_count,
        FALSE as is_own,
        TRUE as is_connected,
        'connections'::TEXT as access_type,
        owner_d.id as owner_dupe_id,
        owner_d.user_id as owner_user_id,
        COALESCE(owner_d.display_name, 'Unknown User') as owner_display_name,
        COALESCE(owner_d.avatar_url, '') as owner_avatar_url,
        NULL::TEXT as permission
    FROM knowledge_bases kb
    JOIN dupes owner_d ON kb.dupe_id = owner_d.id
    JOIN share_group_members sgm ON (
        (sgm.requested_by = owner_d.user_id AND sgm.grantee_user_id = p_user_id)
        OR 
        (sgm.grantee_user_id = owner_d.user_id AND sgm.requested_by = p_user_id)
    )
    JOIN share_groups sg ON sgm.share_group_id = sg.id
    WHERE sgm.status = 'accepted'
        AND sg.connection_type = 'platform_connection'
        AND kb.visibility = 'public'
        AND owner_d.user_id != p_user_id
    
    UNION ALL
    
    -- 3. Private KBs specifically shared with me via share_group_kbs
    SELECT 
        kb.id,
        kb.name,
        kb.visibility,
        kb.created_at,
        kb.summary,
        kb.dupe_id,
        COALESCE((
            SELECT COUNT(*)::INTEGER 
            FROM knowledge_items ki 
            WHERE ki.kb_id = kb.id
        ), 0) as document_count,
        FALSE as is_own,
        TRUE as is_connected,
        'shared'::TEXT as access_type,
        owner_d.id as owner_dupe_id,
        owner_d.user_id as owner_user_id,
        COALESCE(owner_d.display_name, 'Unknown User') as owner_display_name,
        COALESCE(owner_d.avatar_url, '') as owner_avatar_url,
        'read'::TEXT as permission
    FROM knowledge_bases kb
    JOIN dupes owner_d ON kb.dupe_id = owner_d.id
    JOIN share_group_kbs sgk ON kb.id = sgk.knowledge_base_id
    JOIN share_groups sg ON sgk.share_group_id = sg.id
    JOIN share_group_members sgm ON sg.id = sgm.share_group_id
    WHERE sgm.grantee_user_id = p_user_id
        AND sgm.status = 'accepted'
        AND sg.connection_type = 'platform_connection'
    
    ORDER BY created_at DESC;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.get_user_accessible_knowledge_bases(uuid) TO authenticated;

COMMENT ON FUNCTION public.get_user_accessible_knowledge_bases(uuid) IS 
'Returns all knowledge bases accessible to a user: owned, connected via public visibility, and explicitly shared. Uses share_groups and share_group_kbs infrastructure.';
