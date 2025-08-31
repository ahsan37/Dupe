-- Migration: Fix get_enriched_connections function to use share_groups instead of dupe_connections
-- This replaces the old dupe_connections table references with the new share_groups infrastructure

CREATE OR REPLACE FUNCTION get_enriched_connections(p_user_id uuid)
RETURNS TABLE(
    connection_id uuid,
    user_a uuid,
    user_b uuid,
    status text,
    created_at timestamptz,
    updated_at timestamptz,
    requester_id uuid,
    is_requester boolean,
    target_user_id uuid,
    target_email text,
    target_display_name text,
    target_dupe_id uuid,
    target_dupe_display_name text,
    target_avatar_url text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sgm.id as connection_id,
        sgm.requested_by as user_a,
        sgm.grantee_user_id as user_b,
        sgm.status,
        sgm.created_at,
        sgm.updated_at,
        sgm.requested_by as requester_id,
        (sgm.requested_by = p_user_id) as is_requester,
        (CASE 
            WHEN sgm.requested_by = p_user_id THEN sgm.grantee_user_id 
            ELSE sgm.requested_by 
        END) as target_user_id,
        COALESCE(au.email::TEXT, '') as target_email,
        COALESCE((au.raw_user_meta_data->>'display_name')::TEXT, au.email::TEXT, 'Unknown') as target_display_name,
        COALESCE(d.id, '00000000-0000-0000-0000-000000000000'::UUID) as target_dupe_id,
        COALESCE(d.display_name, 'Unknown') as target_dupe_display_name,
        COALESCE(d.avatar_url, '') as target_avatar_url
    FROM share_group_members sgm
    JOIN share_groups sg ON sgm.share_group_id = sg.id
    JOIN auth.users au ON (
        au.id = CASE 
            WHEN sgm.requested_by = p_user_id THEN sgm.grantee_user_id 
            ELSE sgm.requested_by 
        END
    )
    LEFT JOIN dupes d ON d.user_id = au.id
    WHERE (sgm.requested_by = p_user_id OR sgm.grantee_user_id = p_user_id)
        AND sg.connection_type = 'platform_connection'
    ORDER BY sgm.created_at DESC;
END;
$$;

COMMENT ON FUNCTION get_enriched_connections(uuid) IS 
'Returns enriched connection information using share_groups infrastructure instead of dupe_connections table.';
