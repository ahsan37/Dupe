import { SupabaseClient, User } from 'https://esm.sh/@supabase/supabase-js@2';
import { createSupabaseClient } from './supabase-client.ts'; // Assumes supabase-client.ts is in _shared
import { corsHeaders } from './cors.ts';

export interface AuthenticatedRequest {
    supabaseClient: SupabaseClient;
    user: User;
}

// Helper to authenticate user and get Supabase client
export async function authenticateUserAndGetClient(req: Request): Promise<AuthenticatedRequest> {
    const supabaseClient = createSupabaseClient(req);
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error('User not authenticated:', userError);
        // Throw a Response object to be caught by the main error handler
        throw new Response(JSON.stringify({ error: 'User not authenticated' }), {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
    return { supabaseClient, user };
} 