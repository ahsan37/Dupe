import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../supabaseClient'
import { useDupe } from './useDupe'
import { cache, CACHE_KEYS } from '../lib/cacheUtils'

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

  // Fetch basic KB data (fast query, no joins)
  const fetchKnowledgeBases = useCallback(async () => {
    if (!dupe?.id) return []

    const { data: ownedKBs, error: ownedError } = await supabase
      .from('knowledge_bases')
      .select('id, name, visibility, created_at, graphlit_collection_id, dupe_id')
      .eq('dupe_id', dupe.id)
      .order('created_at', { ascending: false })

    if (ownedError) throw ownedError

    const result = ownedKBs || []
    
    // Cache in localStorage for next session
    if (result.length > 0) {
      cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), result, 2 * 60 * 60 * 1000) // 2 hours
    }

    return result
  }, [dupe?.id])

  // Fetch document counts separately (can be slower/cached longer)
  const fetchDocumentCounts = useCallback(async () => {
    if (!dupe?.id) return {}

    // Check localStorage first
    const cachedCounts = cache.get(CACHE_KEYS.DOCUMENT_COUNTS(dupe.id), 5 * 60 * 1000) // 5 minutes
    if (cachedCounts) {
      return cachedCounts
    }

    // Fetch all items and count them locally
    const { data: allItems, error: itemsError } = await supabase
      .from('knowledge_items')
      .select('kb_id')

    if (itemsError) throw itemsError

    // Count items per KB
    const countMap = {}
    allItems?.forEach((item) => {
      countMap[item.kb_id] = (countMap[item.kb_id] || 0) + 1
    })

    // Cache the counts
    cache.set(CACHE_KEYS.DOCUMENT_COUNTS(dupe.id), countMap, 10 * 60 * 1000) // 10 minutes

    return countMap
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

  // Separate query for document counts (cached longer, updated less frequently)
  const {
    data: documentCounts = {}
  } = useQuery({
    queryKey: QUERY_KEYS.documentCounts(dupe?.id),
    queryFn: fetchDocumentCounts,
    enabled: !!dupe?.id && knowledgeBases.length > 0,
    initialData: () => {
      if (!dupe?.id) return {}
      return cache.get(CACHE_KEYS.DOCUMENT_COUNTS(dupe.id), 24 * 60 * 60 * 1000) || {}
    },
    ...CACHE_CONFIG,
    staleTime: 5 * 60 * 1000, // 5 minutes - counts don't change as often
    refetchInterval: 10 * 60 * 1000 // Refresh every 10 minutes
  })

  // Merge KB data with document counts
  const enrichedKBs = knowledgeBases.map((kb) => ({
    ...kb,
    documentCount: documentCounts[kb.id] || 0
  }))

  // Create mutation for creating KB
  const createKBMutation = useMutation({
    mutationFn: async (kbData) => {
      if (!dupe) throw new Error('No dupe found')

      const { data, error } = await supabase.rpc('create_knowledge_base', {
        p_dupe_id: dupe.id,
        p_name: kbData.name,
        p_visibility: kbData.visibility || 'private'
      })

      if (error) throw error
      return data
    },
    onSuccess: (newKB) => {
      // Optimistically update the cache
      queryClient.setQueryData(
        QUERY_KEYS.knowledgeBases(dupe?.id),
        (oldData) => {
          const updatedData = [newKB, ...(oldData || [])]
          // Update localStorage cache
          if (dupe?.id) {
            cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), updatedData)
          }
          return updatedData
        }
      )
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
      const { data, error } = await supabase
        .from('knowledge_bases')
        .update(updates)
        .eq('id', kbId)
        .eq('dupe_id', dupe?.id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (updatedKB) => {
      // Optimistically update the cache
      queryClient.setQueryData(
        QUERY_KEYS.knowledgeBases(dupe?.id),
        (oldData) => {
          const updatedData = oldData?.map((kb) => (kb.id === updatedKB.id ? updatedKB : kb))
          // Update localStorage cache
          if (dupe?.id && updatedData) {
            cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), updatedData)
          }
          return updatedData
        }
      )
    },
    onError: (err) => {
      console.error('Error updating knowledge base:', err)
      setError(err.message)
    }
  })

  // Create mutation for deleting KB
  const deleteKBMutation = useMutation({
    mutationFn: async (kbId) => {
      const { error } = await supabase
        .from('knowledge_bases')
        .delete()
        .eq('id', kbId)
        .eq('dupe_id', dupe?.id)

      if (error) throw error
      return kbId
    },
    onSuccess: (deletedKbId) => {
      // Optimistically update the cache
      queryClient.setQueryData(
        QUERY_KEYS.knowledgeBases(dupe?.id),
        (oldData) => {
          const updatedData = oldData?.filter((kb) => kb.id !== deletedKbId)
          // Update localStorage cache
          if (dupe?.id && updatedData) {
            cache.set(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id), updatedData)
          }
          return updatedData
        }
      )
      // Also clear document counts for this KB
      queryClient.setQueryData(
        QUERY_KEYS.documentCounts(dupe?.id),
        (oldCounts) => {
          const newCounts = { ...oldCounts }
          delete newCounts[deletedKbId]
          // Update localStorage cache
          if (dupe?.id) {
            cache.set(CACHE_KEYS.DOCUMENT_COUNTS(dupe.id), newCounts)
          }
          return newCounts
        }
      )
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
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.documentCounts(dupe?.id)
    })
  }, [queryClient, dupe?.id])

  // Prefetch individual KB data when hovering (optional optimization)
  const prefetchKB = useCallback((kbId) => {
    queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.knowledgeBaseDetails(kbId),
      queryFn: async () => {
        const { data, error } = await supabase
          .from('knowledge_bases')
          .select('*')
          .eq('id', kbId)
          .single()

        if (error) throw error
        return data
      },
      staleTime: 2 * 60 * 1000
    })
  }, [queryClient])

  // Clear cache function for manual cache management
  const clearCache = useCallback(() => {
    if (dupe?.id) {
      cache.remove(CACHE_KEYS.KNOWLEDGE_BASES(dupe.id))
      cache.remove(CACHE_KEYS.DOCUMENT_COUNTS(dupe.id))
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.knowledgeBases(dupe?.id)
      })
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.documentCounts(dupe?.id)
      })
    }
  }, [queryClient, dupe?.id])

  // Helper methods for filtering
  const getMyKBs = () => enrichedKBs
  const getSharedKBs = () => [] // TODO: Implement when access control is ready
  const getPublicKBs = () => enrichedKBs.filter((kb) => kb.visibility === 'public')

  // Combine all loading states for backward compatibility
  const loading = kbLoading && !knowledgeBases.length // Only show loading if no cached data

  return {
    knowledgeBases: enrichedKBs,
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
    clearCache, // New method to clear all cache
    isStale, // Indicates if data is stale but being shown from cache
    dataUpdatedAt, // When data was last updated
    
    // Filtered results
    myKBs: getMyKBs(),
    sharedKBs: getSharedKBs(),
    publicKBs: getPublicKBs()
  }
}

// Export query keys for use in other components
export { QUERY_KEYS }
