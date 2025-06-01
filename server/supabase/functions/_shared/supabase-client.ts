import { createClient, SupabaseClientOptions } from 'https://esm.sh/@supabase/supabase-js@2';

export const createSupabaseClient = (req: Request, options?: SupabaseClientOptions<"public">) => {
    // Create a new Supabase client with the user's/request's authorization context
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
        // Fallback to anon key if no auth header, though most authed operations will fail.
        console.warn('No Authorization header found, using anon key for Supabase client.');
    }
    
    const clientOptions = {
        global: {
            headers: {
                Authorization: authHeader || `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')!}`,
            },
        },
        ...options // Allow overriding options if needed
    };

    return createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_ANON_KEY')!, // Anon key is fine here, auth header overrides for user context
        clientOptions
    );
};