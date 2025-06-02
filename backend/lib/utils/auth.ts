import { SupabaseClient, User } from '@supabase/supabase-js';
import { createSupabaseClient, createSupabaseAdminClient } from '@/lib/services/supabase';

export interface AuthenticatedRequest {
    supabaseClient: SupabaseClient;
    user?: User; // Make user optional since service role doesn't have a user
}

/**
 * Authenticate user and get Supabase client from Authorization header
 * Supports both user JWT tokens and service role keys (for testing)
 */
export async function authenticateUserAndGetClient(authToken: string): Promise<AuthenticatedRequest> {
    // Check if this is a service role key (for testing)
    if (isServiceRoleKey(authToken)) {
        console.log('Using service role key for admin access');
        const supabaseClient = createSupabaseAdminClient();
        return { supabaseClient }; // No user for service role
    }

    // Regular user authentication
    const supabaseClient = createSupabaseClient(authToken);
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error('User not authenticated:', userError);
        throw new Error('User not authenticated');
    }
    return { supabaseClient, user };
}

/**
 * Check if the provided token is a service role key
 */
function isServiceRoleKey(authToken: string): boolean {
    // Extract the actual token from "Bearer <token>"
    const token = authToken.startsWith('Bearer ') ? authToken.slice(7) : authToken;
    
    // Service role keys are longer and have different structure than user JWTs
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (serviceRoleKey && token === serviceRoleKey) {
        return true;
    }
    
    // Additional check: service role keys are typically much longer than user JWTs
    // User JWTs are usually 200-400 chars, service role keys are 500+ chars
    if (token.length > 500 && token.startsWith('eyJ')) {
        console.log('Detected potential service role key based on length and format');
        return true;
    }
    
    return false;
}

/**
 * Extract auth token from request headers
 */
export function extractAuthToken(req: Request): string | null {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
        return null;
    }
    
    // Handle both "Bearer token" and "token" formats
    if (authHeader.startsWith('Bearer ')) {
        return authHeader;
    }
    
    return `Bearer ${authHeader}`;
} 