import { createSupabaseAdminClient } from '@/lib/clients/supabase';

// Type definitions for connection data
export interface ConnectionData {
    id: string;
    user_a: string;
    user_b: string;
    status: string;
    created_at: string;
    updated_at: string;
    requester_id: string;
}

export interface EnrichedConnection {
    connection_id: string;
    user_a: string;
    user_b: string;
    status: string;
    created_at: string;
    updated_at: string;
    requester_id: string;
    is_requester: boolean;
    target_user_id: string;
    target_email: string;
    target_display_name: string;
    target_dupe_id: string;
    target_dupe_display_name: string;
    target_avatar_url: string;
}

export interface ConnectedUserInfo {
    id: string;
    user_id: string;
    display_name?: string;
    email?: string;
}

/**
 * Connections Service
 * 
 * Handles all connection-related business logic and database operations
 */
export class ConnectionsService {
    private admin = createSupabaseAdminClient();

    /**
     * Fetch all accepted connections for a user
     * @param userId - The current user's ID
     * @returns Array of connection records
     */
    async fetchUserConnections(userId: string): Promise<ConnectionData[]> {
        // Use the enriched connections function and filter for accepted status
        const enrichedConnections = await this.fetchEnrichedConnections(userId);
        
        return enrichedConnections
            .filter(conn => conn.status === 'accepted')
            .map(conn => ({
                id: conn.connection_id,
                user_a: conn.user_a,
                user_b: conn.user_b,
                status: conn.status,
                created_at: conn.created_at,
                updated_at: conn.updated_at,
                requester_id: conn.requester_id
            }));
    }

    /**
     * Get connected user IDs for a given user (excluding the user themselves)
     * @param userId - The current user's ID
     * @returns Array of connected user IDs
     */
    async getConnectedUserIds(userId: string): Promise<string[]> {
        const connections = await this.fetchUserConnections(userId);
        
        return connections
            .map(conn => conn.user_a === userId ? conn.user_b : conn.user_a)
            .filter(id => id !== userId);
    }

    /**
     * Fetch and enrich connection data with user information
     * @param userId - The current user's ID
     * @returns Array of enriched connections
     */
    async fetchEnrichedConnections(userId: string): Promise<EnrichedConnection[]> {
        try {
            // Use the new RPC function for efficient enriched connections
            const { data: enrichedConnections, error } = await this.admin
                .rpc('get_enriched_connections', { 
                    p_user_id: userId 
                });

            if (error) {
                console.error('Error fetching enriched connections:', error);
                throw new Error(`Failed to fetch enriched connections: ${error.message}`);
            }

            return (enrichedConnections as EnrichedConnection[]) || [];
        } catch (error) {
            console.error('Error in fetchEnrichedConnections:', error);
            throw error;
        }
    }

    /**
     * Get connected users' dupe information for knowledge base access
     * @param userId - The current user's ID
     * @returns Array of connected user dupe info
     */
    async getConnectedUserDupes(userId: string): Promise<ConnectedUserInfo[]> {
        try {
            // Use the new RPC function for efficient enriched connections
            const { data: enrichedConnections, error } = await this.admin
                .rpc('get_enriched_connections', { 
                    p_user_id: userId 
                });

            if (error) {
                console.error('Error fetching enriched connections:', error);
                throw new Error(`Failed to fetch connected users: ${error.message}`);
            }

            // Transform to match existing interface
            const result: ConnectedUserInfo[] = (enrichedConnections as EnrichedConnection[] || []).map((conn: EnrichedConnection) => ({
                id: conn.target_dupe_id,
                user_id: conn.target_user_id,
                display_name: conn.target_dupe_display_name || 'Unknown',
                email: conn.target_email || ''
            }));

            return result;
        } catch (error) {
            console.error('Error in getConnectedUserDupes:', error);
            throw error;
        }
    }

    /**
     * Check if two users are connected (have an accepted connection)
     * @param userAId - First user's ID
     * @param userBId - Second user's ID
     * @returns boolean indicating if users are connected
     */
    async areUsersConnected(userAId: string, userBId: string): Promise<boolean> {
        if (userAId === userBId) {
            return false; // Users can't be connected to themselves
        }

        // Use the enriched connections function to check for accepted connections
        const enrichedConnections = await this.fetchEnrichedConnections(userAId);
        const hasAcceptedConnection = enrichedConnections.some(conn => 
            (conn.user_a === userAId && conn.user_b === userBId || 
             conn.user_a === userBId && conn.user_b === userAId) && 
            conn.status === 'accepted'
        );

        return hasAcceptedConnection;
    }
}

// Export singleton instance
export const connectionsService = new ConnectionsService();

// Export individual functions for backward compatibility (if needed)
export const {
    fetchUserConnections,
    getConnectedUserIds,
    fetchEnrichedConnections,
    getConnectedUserDupes,
    areUsersConnected
} = connectionsService; 