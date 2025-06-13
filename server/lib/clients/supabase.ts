import { createClient, SupabaseClient, SupabaseClientOptions } from '@supabase/supabase-js';

// Standard client (optionally with auth token)
export const createSupabaseClient = (authToken?: string, options?: SupabaseClientOptions<'public'>) => {
    const clientOptions: SupabaseClientOptions<'public'> = {
        global: {
            headers: {
                Authorization: authToken || `Bearer ${process.env.SUPABASE_ANON_KEY!}`,
            },
        },
        ...options
    };

    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_ANON_KEY!,
        clientOptions
    );
};

// Admin client for backend operations
export const createSupabaseAdminClient = () => {
    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
};

// Helper to check if we're using service role (admin privileges)
export function isAdminClient(): boolean {
    return process.env.SUPABASE_SERVICE_ROLE_KEY !== undefined;
}
