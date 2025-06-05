import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useDupe } from './useDupe'
import { cache, CACHE_KEYS } from '../lib/cacheUtils'
import { knowledgeBasesAPI } from '../api'

// Cache keys for React Query
const QUERY_KEYS = {
  knowledgeBases: (dupeId) => ['knowledge-bases', dupeId],
  knowledgeBaseDetails: (kbId) => ['knowledge-base', kbId],
  documentCounts: (dupeId) => ['document-counts', dupeId]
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

export function useKnowledgeBases() {
  const { dupe } = useDupe()
  const queryClient = useQueryClient()
  const [error, setError] = useState(null)

  // Fetch KB data (now includes connected users' KBs)
  const fetchKnowledgeBases = useCallback(async () => {
    if (!dupe?.id) return []

    const result = await knowledgeBasesAPI.getKnowledgeBases()

    console.log(`📚 Fetched ${result.length} total knowledge bases (own + connected)`)

    // Cache in localStorage for next session
    if (result.length > 0) {
      cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), result, 2 * 60 * 60 * 1000) // 2 hours
    }

    return result
  }, [dupe?.id])

  // Get initial data from localStorage for instant loading
  const getInitialData = useCallback(() => {
    if (!dupe?.id) return []
    return cache.get(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), 24 * 60 * 60 * 1000) || [] // 24 hours
  }, [dupe?.id])

  // Main query for knowledge bases
  const {
    data: knowledgeBases = [],
    isLoading: kbLoading,
    error: kbError,
    isStale,
    dataUpdatedAt
  } = useQuery({
    queryKey: QUERY_KEYS.knowledgeBases(dupe?.id),
    queryFn: fetchKnowledgeBases,
    enabled: !!dupe?.id,
    initialData: getInitialData, // Start with cached data immediately
    ...CACHE_CONFIG,
    // Refresh every 5 minutes in background
    refetchInterval: 5 * 60 * 1000,
    // Only refetch in background if window is visible
    refetchIntervalInBackground: false
  })

  // Create mutation for creating KB
  const createKBMutation = useMutation({
    mutationFn: async (kbData) => {
      if (!dupe) throw new Error('No dupe found')

      return await knowledgeBasesAPI.createKnowledgeBase({
        name: kbData.name,
        dupe_id: dupe.id,
        visibility: kbData.visibility || 'private'
      })
    },
    onSuccess: (newKB) => {
      // Add ownership markers to new KB
      const enrichedKB = {
        ...newKB,
        is_own: true,
        is_connected: false,
        access_type: 'owner'
      }

      // Optimistically update the cache
      queryClient.setQueryData(QUERY_KEYS.knowledgeBases(dupe?.id), (oldData) => {
        const updatedData = [enrichedKB, ...(oldData || [])]
        // Update localStorage cache
        if (dupe?.id) {
          cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), updatedData)
        }
        return updatedData
      })
      // Invalidate and refetch to ensure consistency
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.knowledgeBases(dupe?.id)
      })
    },
    onError: (err) => {
      console.error('Error creating knowledge base:', err)
      setError(err.message)
    }
  })

  // Create mutation for updating KB
  const updateKBMutation = useMutation({
    mutationFn: async ({ kbId, updates }) => {
      return await knowledgeBasesAPI.updateKnowledgeBase(kbId, updates)
    },
    onSuccess: (updatedKB) => {
      // Optimistically update the cache
      queryClient.setQueryData(QUERY_KEYS.knowledgeBases(dupe?.id), (oldData) => {
        const updatedData = oldData?.map((kb) => 
          kb.id === updatedKB.id ? { ...kb, ...updatedKB } : kb
        )
        // Update localStorage cache
        if (dupe?.id && updatedData) {
          cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), updatedData)
        }
        return updatedData
      })
    },
    onError: (err) => {
      console.error('Error updating knowledge base:', err)
      setError(err.message)
    }
  })

  // Create mutation for deleting KB
  const deleteKBMutation = useMutation({
    mutationFn: async (kbId) => {
      await knowledgeBasesAPI.deleteKnowledgeBase(kbId)
      return kbId
    },
    onSuccess: (deletedKbId) => {
      // Optimistically update the cache
      queryClient.setQueryData(QUERY_KEYS.knowledgeBases(dupe?.id), (oldData) => {
        const updatedData = oldData?.filter((kb) => kb.id !== deletedKbId)
        // Update localStorage cache
        if (dupe?.id && updatedData) {
          cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), updatedData)
        }
        return updatedData
      })
    },
    onError: (err) => {
      console.error('Error deleting knowledge base:', err)
      setError(err.message)
    }
  })

  // Manual refetch function
  const refetch = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.knowledgeBases(dupe?.id)
    })
  }, [queryClient, dupe?.id])

  // Prefetch individual KB data when hovering (optional optimization)
  const prefetchKB = useCallback(
    (kbId) => {
      queryClient.prefetchQuery({
        queryKey: QUERY_KEYS.knowledgeBaseDetails(kbId),
        queryFn: async () => {
          return await knowledgeBasesAPI.getKnowledgeBaseDetails(kbId)
        },
        staleTime: 2 * 60 * 1000
      })
    },
    [queryClient]
  )

  // Clear cache function for manual cache management
  const clearCache = useCallback(() => {
    if (dupe?.id) {
      cache.remove(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id))
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.knowledgeBases(dupe?.id)
      })
    }
  }, [queryClient, dupe?.id])

  // Helper methods for filtering knowledge bases
  const getMyKBs = () => knowledgeBases.filter(kb => kb.is_own === true)
  
  const getConnectedKBs = () => knowledgeBases.filter(kb => kb.is_connected === true)
  
  const getPublicKBs = () => getConnectedKBs().filter(kb => kb.access_type === 'public')
  
  const getSharedKBs = () => getConnectedKBs().filter(kb => kb.access_type === 'shared')
  
  const getKBsByOwner = () => {
    const kbsByOwner = {}
    getConnectedKBs().forEach(kb => {
      const ownerName = kb.owner_display_name || kb.owner_user_id || 'Unknown'
      if (!kbsByOwner[ownerName]) {
        kbsByOwner[ownerName] = []
      }
      kbsByOwner[ownerName].push(kb)
    })
    return kbsByOwner
  }

  // Helper to get access type display text
  const getAccessTypeDisplay = (kb) => {
    if (kb.is_own) return 'Owner'
    if (kb.access_type === 'public') return 'Public Access'
    if (kb.access_type === 'shared') return `Shared (${kb.permission || 'read'})`
    return 'Unknown'
  }

  // Helper to check if KB can be edited
  const canEditKB = (kb) => {
    return kb.is_own || (kb.access_type === 'shared' && kb.permission === 'write')
  }

  // Helper to check if KB can be deleted
  const canDeleteKB = (kb) => {
    return kb.is_own
  }

  // Combine all loading states for backward compatibility
  const loading = kbLoading && !knowledgeBases.length // Only show loading if no cached data

  // Log current state for debugging
  console.log(`📚 Knowledge Bases Summary:`, {
    total: knowledgeBases.length,
    own: getMyKBs().length,
    connected: getConnectedKBs().length,
    public: getPublicKBs().length,
    shared: getSharedKBs().length
  })

  return {
    // All KBs (own + connected)
    knowledgeBases,
    loading,
    error: error || kbError?.message,

    // Mutation methods
    createKnowledgeBase: createKBMutation.mutateAsync,
    updateKnowledgeBase: (kbId, updates) => updateKBMutation.mutateAsync({ kbId, updates }),
    deleteKnowledgeBase: deleteKBMutation.mutateAsync,

    // Loading states for mutations
    isCreating: createKBMutation.isPending,
    isUpdating: updateKBMutation.isPending,
    isDeleting: deleteKBMutation.isPending,

    // Cache utilities
    refetch,
    prefetchKB,
    clearCache,
    isStale,
    dataUpdatedAt,

    // Filtered results
    myKBs: getMyKBs(),
    connectedKBs: getConnectedKBs(),
    publicKBs: getPublicKBs(),
    sharedKBs: getSharedKBs(),
    kbsByOwner: getKBsByOwner(),

    // Helper functions
    getAccessTypeDisplay,
    canEditKB,
    canDeleteKB
  }
}

// Export query keys for use in other components
export { QUERY_KEYS }
