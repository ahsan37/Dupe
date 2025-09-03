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

    // Execute the SQL directly
    const { error: error1 } = await supabase.from('_exec_sql').select('*').eq('sql', checkKbAccessFunction);
    if (error1) {
      console.error('❌ Failed to fix check_knowledge_base_access:', error1);
      // Try a different approach - let's just test if the function exists
      console.log('Testing if function exists...');
      const { data, error: testError } = await supabase.rpc('check_knowledge_base_access', { 
        p_user_id: '00000000-0000-0000-0000-000000000000'::uuid, 
        p_kb_ids: [] 
      });
      if (testError) {
        console.log('Function test error:', testError.message);
      } else {
        console.log('Function exists and works');
      }
      return;
    }
    console.log('✅ Fixed check_knowledge_base_access function');

    console.log('🎉 All functions fixed successfully!');
  } catch (error) {
    console.error('❌ Failed to fix functions:', error);
  }
}

fixFunctions().catch(console.error);
