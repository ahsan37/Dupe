-- Fix get_enriched_connections function to return all connection statuses
-- The frontend needs to see pending, accepted, and rejected connections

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
        dc.id as connection_id,
        dc.user_a,
        dc.user_b,
        dc.status,
        dc.created_at,
        dc.updated_at,
        dc.requester_id,
        (dc.requester_id = p_user_id) as is_requester,
        (CASE 
            WHEN dc.user_a = p_user_id THEN dc.user_b 
            ELSE dc.user_a 
        END) as target_user_id,
        COALESCE(au.email::TEXT, '') as target_email,
        COALESCE((au.raw_user_meta_data->>'display_name')::TEXT, au.email::TEXT, 'Unknown') as target_display_name,
        COALESCE(d.id, '00000000-0000-0000-0000-000000000000'::UUID) as target_dupe_id,
        COALESCE(d.display_name, 'Unknown') as target_dupe_display_name,
        COALESCE(d.avatar_url, '') as target_avatar_url
    FROM dupe_connections dc
    JOIN auth.users au ON (
        au.id = CASE 
            WHEN dc.user_a = p_user_id THEN dc.user_b 
            ELSE dc.user_a 
        END
    )
    LEFT JOIN dupes d ON d.user_id = au.id
    WHERE (dc.user_a = p_user_id OR dc.user_b = p_user_id)
    -- REMOVED: AND dc.status = 'accepted'  -- This was filtering out pending/rejected connections!
    ORDER BY dc.created_at DESC;
END;
$$; 