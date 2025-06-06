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
    console.log('🔍 Backend auth debug:', {
        tokenLength: authToken.length,
        tokenPreview: authToken.substring(0, 30) + '...',
        hasBearer: authToken.startsWith('Bearer '),
        envUrl: process.env.SUPABASE_URL?.substring(0, 30) + '...',
        hasAnonKey: !!process.env.SUPABASE_ANON_KEY,
        hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY
    })

    // Check if this is a service role key (for testing)
    if (isServiceRoleKey(authToken)) {
        console.log('Using service role key for admin access');
        const supabaseClient = createSupabaseAdminClient();
        return { supabaseClient }; // No user for service role
    }

    // Regular user authentication
    const supabaseClient = createSupabaseClient(authToken);
    console.log('📞 Calling supabase.auth.getUser()...')
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();

    console.log('👤 Auth result:', {
        hasUser: !!user,
        userId: user?.id,
        userEmail: user?.email,
        errorMessage: userError?.message,
        errorCode: userError?.code
    })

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
    
    // Only check for exact match with the service role key
    // Don't rely on length as user JWTs can be long too
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (serviceRoleKey && token === serviceRoleKey) {
        console.log('✅ Exact service role key match found');
        return true;
    }
    
    console.log('🔑 User JWT token detected (not service role)');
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