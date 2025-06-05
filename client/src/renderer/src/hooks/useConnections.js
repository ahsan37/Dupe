import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from './useAuth'
import { cache, CACHE_KEYS } from '../lib/cacheUtils'
import { connectionsAPI } from '../api'

// Cache keys for React Query
const QUERY_KEYS = {
  connections: (userId) => ['connections', userId],
  connectionDetails: (connectionId) => ['connection', connectionId]
}

// Cache configuration
const CACHE_CONFIG = {
  // Show cached data immediately, refresh in background
  staleTime: 2 * 60 * 1000, // 2 minutes - data considered fresh
  gcTime: 10 * 60 * 1000, // 10 minutes - keep in cache when unmounted
  refetchOnWindowFocus: false, // Don't refetch on window focus
  refetchOnMount: false, // Don't refetch on mount if data exists
  retry: 2, // Retry failed requests 2 times
  retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000) // Exponential backoff
}

export function useConnections() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [error, setError] = useState(null)

  // Fetch connections data
  const fetchConnections = useCallback(async () => {
    if (!user?.id) return []

    const result = await connectionsAPI.getConnections()

    // Cache in localStorage for next session
    if (result.length > 0) {
      cache.set(CACHE_KEYS.CONNECTIONS(user.id), result, 2 * 60 * 60 * 1000) // 2 hours
    }

    return result
  }, [user?.id])

  // Get initial data from localStorage for instant loading
  const getInitialData = useCallback(() => {
    if (!user?.id) return []
    return cache.get(CACHE_KEYS.CONNECTIONS(user.id), 24 * 60 * 60 * 1000) || [] // 24 hours
  }, [user?.id])

  // Main query for connections
  const {
    data: connections = [],
    isLoading: connectionsLoading,
    error: connectionsError,
    isStale,
    dataUpdatedAt
  } = useQuery({
    queryKey: QUERY_KEYS.connections(user?.id),
    queryFn: fetchConnections,
    enabled: !!user?.id,
    initialData: getInitialData, // Start with cached data immediately
    ...CACHE_CONFIG,
    // Refresh every 5 minutes in background
    refetchInterval: 5 * 60 * 1000,
    // Only refetch in background if window is visible
    refetchIntervalInBackground: false
  })

  // Format connections for UI
  const formattedConnections = connections.map((conn) => connectionsAPI.formatConnection(conn))

  // Send connection request mutation
  const sendRequestMutation = useMutation({
    mutationFn: async (targetUserIdOrEmail) => {
      return await connectionsAPI.sendConnectionRequest(targetUserIdOrEmail)
    },
    onSuccess: (newConnection) => {
      // Optimistically update the cache
      queryClient.setQueryData(QUERY_KEYS.connections(user?.id), (oldData) => {
        const updatedData = [newConnection, ...(oldData || [])]
        // Update localStorage cache
        if (user?.id) {
          cache.set(CACHE_KEYS.CONNECTIONS(user.id), updatedData)
        }
        return updatedData
      })
      // Invalidate and refetch to ensure consistency
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.connections(user?.id)
      })
    },
    onError: (err) => {
      console.error('Error sending connection request:', err)
      setError(err.message)
    }
  })

  // Update connection status mutation (accept/reject)
  const updateStatusMutation = useMutation({
    mutationFn: async ({ connectionId, status }) => {
      return await connectionsAPI.updateConnectionStatus(connectionId, status)
    },
    onSuccess: (updatedConnection) => {
      // Optimistically update the cache
      queryClient.setQueryData(QUERY_KEYS.connections(user?.id), (oldData) => {
        const updatedData = oldData?.map((conn) =>
          conn.id === updatedConnection.id ? updatedConnection : conn
        )
        // Update localStorage cache
        if (user?.id && updatedData) {
          cache.set(CACHE_KEYS.CONNECTIONS(user.id), updatedData)
        }
        return updatedData
      })
      // Invalidate and refetch to get fresh enriched data
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.connections(user?.id)
      })
    },
    onError: (err) => {
      console.error('Error updating connection status:', err)
      setError(err.message)
    }
  })

  // Delete connection mutation
  const deleteConnectionMutation = useMutation({
    mutationFn: async (connectionId) => {
      await connectionsAPI.deleteConnection(connectionId)
      return connectionId
    },
    onSuccess: (deletedConnectionId) => {
      // Optimistically update the cache
      queryClient.setQueryData(QUERY_KEYS.connections(user?.id), (oldData) => {
        const updatedData = oldData?.filter((conn) => conn.id !== deletedConnectionId)
        // Update localStorage cache
        if (user?.id && updatedData) {
          cache.set(CACHE_KEYS.CONNECTIONS(user.id), updatedData)
        }
        return updatedData
      })
    },
    onError: (err) => {
      console.error('Error deleting connection:', err)
      setError(err.message)
    }
  })

  // Share KB mutation
  const shareKBMutation = useMutation({
    mutationFn: async ({ kbId, shareData }) => {
      return await connectionsAPI.shareKnowledgeBase(kbId, shareData)
    },
    onError: (err) => {
      console.error('Error sharing knowledge base:', err)
      setError(err.message)
    }
  })

  // Manual refetch function
  const refetch = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.connections(user?.id)
    })
  }, [queryClient, user?.id])

  // Clear cache function for manual cache management
  const clearCache = useCallback(() => {
    if (user?.id) {
      cache.remove(CACHE_KEYS.CONNECTIONS(user.id))
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.connections(user?.id)
      })
    }
  }, [queryClient, user?.id])

  // Helper methods for filtering connections
  const getPendingRequests = () => {
    const pending = formattedConnections.filter((conn) => conn.status === 'pending' && !conn.isRequester)
    console.log(`🔍 Pending requests (received):`, pending.map(c => ({ 
      id: c.id, 
      isRequester: c.isRequester, 
      otherEmail: c.otherUser.email 
    })))
    return pending
  }

  const getSentRequests = () => {
    const sent = formattedConnections.filter((conn) => conn.status === 'pending' && conn.isRequester)
    console.log(`🔍 Sent requests:`, sent.map(c => ({ 
      id: c.id, 
      isRequester: c.isRequester, 
      otherEmail: c.otherUser.email 
    })))
    return sent
  }

  const getAcceptedConnections = () => {
    return formattedConnections.filter((conn) => conn.status === 'accepted')
  }

  const getRejectedConnections = () => {
    return formattedConnections.filter((conn) => conn.status === 'rejected')
  }

  // Get connections that can be shared with (accepted connections)
  const getShareableConnections = () => {
    return getAcceptedConnections().map((conn) => ({
      id: conn.otherUser.id,
      email: conn.otherUser.email,
      display_name: conn.otherUser.display_name || conn.otherUser.email,
      connectionId: conn.id
    }))
  }

  // Combine all loading states for backward compatibility
  const loading = connectionsLoading && !connections.length // Only show loading if no cached data

  return {
    // Data
    connections: formattedConnections,
    loading,
    error: error || connectionsError?.message,

    // Filtered connections
    pendingRequests: getPendingRequests(),
    sentRequests: getSentRequests(),
    acceptedConnections: getAcceptedConnections(),
    rejectedConnections: getRejectedConnections(),
    shareableConnections: getShareableConnections(),

    // Mutation methods
    sendConnectionRequest: sendRequestMutation.mutateAsync,
    acceptConnection: (connectionId) =>
      updateStatusMutation.mutateAsync({ connectionId, status: 'accepted' }),
    rejectConnection: (connectionId) =>
      updateStatusMutation.mutateAsync({ connectionId, status: 'rejected' }),
    deleteConnection: deleteConnectionMutation.mutateAsync,
    shareKnowledgeBase: ({ kbId, shareData }) => shareKBMutation.mutateAsync({ kbId, shareData }),

    // Loading states for mutations
    isSendingRequest: sendRequestMutation.isPending,
    isUpdatingStatus: updateStatusMutation.isPending,
    isDeleting: deleteConnectionMutation.isPending,
    isSharing: shareKBMutation.isPending,

    // Cache utilities
    refetch,
    clearCache,
    isStale, // Indicates if data is stale but being shown from cache
    dataUpdatedAt, // When data was last updated

    // Helper functions
    getStatusDisplayText: (status, isRequester) =>
      connectionsAPI.getStatusDisplayText(status, isRequester),
    formatConnection: (connection) => connectionsAPI.formatConnection(connection)
  }
}

// Export query keys for use in other components
export { QUERY_KEYS }
