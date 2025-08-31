const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function fixFunctions() {
  try {
    console.log('🚀 Fixing database functions...');

    // Fix check_knowledge_base_access function
    console.log('Fixing check_knowledge_base_access function...');
    const checkKbAccessFunction = `
      CREATE OR REPLACE FUNCTION public.check_knowledge_base_access(
          p_user_id uuid,
          p_kb_ids uuid[]
      )
      RETURNS TABLE(
          id uuid,
          name text,
          visibility text,
          created_at timestamptz,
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
          
          -- 1. User's own knowledge bases (filter by requested KB IDs)
          SELECT 
              kb.id,
              kb.name,
              kb.visibility,
              kb.created_at,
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
            AND kb.id = ANY(p_kb_ids)
          
          UNION ALL
          
          -- 2. KBs from connections where owner set visibility="public" (filter by requested KB IDs)
          SELECT 
              kb.id,
              kb.name,
              kb.visibility,
              kb.created_at,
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
              AND kb.id = ANY(p_kb_ids)
          
          UNION ALL
          
          -- 3. Private KBs specifically shared with me via share_group_kbs (filter by requested KB IDs)
          SELECT 
              kb.id,
              kb.name,
              kb.visibility,
              kb.created_at,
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
          JOIN share_group_kbs sgk ON kb.id = sgk.kb_id
          JOIN share_groups sg ON sgk.share_group_id = sg.id
          JOIN share_group_members sgm ON sg.id = sgm.share_group_id
          WHERE sgm.grantee_user_id = p_user_id
              AND sgm.status = 'accepted'
              AND sg.connection_type = 'platform_connection'
              AND kb.id = ANY(p_kb_ids);
            
      END;
      $$;

      GRANT EXECUTE ON FUNCTION public.check_knowledge_base_access(uuid, uuid[]) TO authenticated;
    `;

    const { error: error1 } = await supabase.rpc('exec_sql', { sql: checkKbAccessFunction });
    if (error1) {
      console.error('❌ Failed to fix check_knowledge_base_access:', error1);
      return;
    }
    console.log('✅ Fixed check_knowledge_base_access function');

    // Fix get_user_accessible_knowledge_bases function
    console.log('Fixing get_user_accessible_knowledge_bases function...');
    const getUserAccessibleKbsFunction = `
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
          JOIN share_group_kbs sgk ON kb.id = sgk.kb_id
          JOIN share_groups sg ON sgk.share_group_id = sg.id
          JOIN share_group_members sgm ON sg.id = sgm.share_group_id
          WHERE sgm.grantee_user_id = p_user_id
              AND sgm.status = 'accepted'
              AND sg.connection_type = 'platform_connection'
          
          ORDER BY created_at DESC;
      END;
      $$;

      GRANT EXECUTE ON FUNCTION public.get_user_accessible_knowledge_bases(uuid) TO authenticated;
    `;

    const { error: error2 } = await supabase.rpc('exec_sql', { sql: getUserAccessibleKbsFunction });
    if (error2) {
      console.error('❌ Failed to fix get_user_accessible_knowledge_bases:', error2);
      return;
    }
    console.log('✅ Fixed get_user_accessible_knowledge_bases function');

    // Fix get_dupe_info function
    console.log('Fixing get_dupe_info function...');
    const getDupeInfoFunction = `
      CREATE OR REPLACE FUNCTION public.get_dupe_info(
        p_dupe_id uuid
      )
      RETURNS TABLE(
        id uuid,
        display_name text,
        avatar_url text
      )
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public
      AS $$
      BEGIN
        -- Check if user has access to this dupe's info
        IF NOT EXISTS (
          -- 1. User owns the dupe
          SELECT 1 FROM dupes d 
          WHERE d.id = p_dupe_id AND d.user_id = auth.uid()
          
          UNION ALL
          
          -- 2. User is connected to the dupe owner (using share_groups infrastructure)
          SELECT 1 FROM dupes d
          JOIN share_group_members sgm ON (
            (sgm.requested_by = d.user_id AND sgm.grantee_user_id = auth.uid())
            OR 
            (sgm.grantee_user_id = d.user_id AND sgm.requested_by = auth.uid())
          )
          JOIN share_groups sg ON sgm.share_group_id = sg.id
          WHERE d.id = p_dupe_id
          AND sgm.status = 'accepted'
          AND sg.connection_type = 'platform_connection'
          
          UNION ALL
          
          -- 3. User has access to any of the dupe's knowledge bases via share_group_kbs
          SELECT 1 FROM dupes d
          JOIN knowledge_bases kb ON kb.dupe_id = d.id
          JOIN share_group_kbs sgk ON kb.id = sgk.kb_id
          JOIN share_groups sg ON sgk.share_group_id = sg.id
          JOIN share_group_members sgm ON sg.id = sgm.share_group_id
          WHERE d.id = p_dupe_id
          AND (
            kb.visibility = 'public'
            OR (sgm.grantee_user_id = auth.uid() AND sgm.status = 'accepted')
          )
        ) THEN
          RAISE EXCEPTION 'no_access_to_dupe_info';
        END IF;

        -- Return the dupe info
        RETURN QUERY
        SELECT 
          d.id,
          COALESCE(d.display_name, 'Unknown User') as display_name,
          COALESCE(d.avatar_url, '') as avatar_url
        FROM dupes d
        WHERE d.id = p_dupe_id;
      END;
      $$;

      GRANT EXECUTE ON FUNCTION public.get_dupe_info(uuid) TO authenticated;
    `;

    const { error: error3 } = await supabase.rpc('exec_sql', { sql: getDupeInfoFunction });
    if (error3) {
      console.error('❌ Failed to fix get_dupe_info:', error3);
      return;
    }
    console.log('✅ Fixed get_dupe_info function');

    // Fix enriched connections function
    console.log('Fixing enriched connections function...');
    const enrichedConnectionsFunction = `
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
    `;

    const { error: error4 } = await supabase.rpc('exec_sql', { sql: enrichedConnectionsFunction });
    if (error4) {
      console.error('❌ Failed to fix enriched connections:', error4);
      return;
    }
    console.log('✅ Fixed enriched connections function');

    console.log('🎉 All functions fixed successfully!');
  } catch (error) {
    console.error('❌ Failed to fix functions:', error);
  }
}

fixFunctions().catch(console.error);
