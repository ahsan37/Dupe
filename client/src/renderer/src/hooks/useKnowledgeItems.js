import { useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../supabaseClient'

// Cache keys for React Query
const QUERY_KEYS = {
  knowledgeItems: (kbId) => ['knowledge-items', kbId],
  knowledgeItem: (itemId) => ['knowledge-item', itemId]
}

// Cache configuration
const CACHE_CONFIG = {
  staleTime: 1 * 60 * 1000, // 1 minute - items change more frequently
  gcTime: 5 * 60 * 1000, // 5 minutes - keep in cache when unmounted
  refetchOnWindowFocus: false,
  refetchOnMount: false,
  retry: 2,
  retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000)
}

export function useKnowledgeItems(kbId) {
  const queryClient = useQueryClient()

  // Fetch knowledge items for a specific KB
  const fetchKnowledgeItems = useCallback(async () => {
    if (!kbId) return []

    const { data, error } = await supabase
      .from('knowledge_items')
      .select('*')
      .eq('kb_id', kbId)
      .order('ingested_at', { ascending: false })

    if (error) throw error

    return data || []
  }, [kbId])

  // Main query for knowledge items
  const {
    data: knowledgeItems = [],
    isLoading: loading,
    error: queryError
  } = useQuery({
    queryKey: QUERY_KEYS.knowledgeItems(kbId),
    queryFn: fetchKnowledgeItems,
    enabled: !!kbId,
    ...CACHE_CONFIG,
    // Refresh every 2 minutes in background
    refetchInterval: 2 * 60 * 1000,
    refetchIntervalInBackground: false
  })

  // Create mutation for adding item
  const addKnowledgeItemMutation = useMutation({
    mutationFn: async (itemData) => {
      const { data, error } = await supabase
        .from('knowledge_items')
        .insert({
          kb_id: kbId,
          source_type: itemData.source_type,
          source_ref: itemData.source_ref,
          storage_path: itemData.storage_path,
          metadata: itemData.metadata || {},
          graphlit_content_id: itemData.graphlit_content_id
        })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (newItem) => {
      // Optimistically update the cache
      queryClient.setQueryData(
        QUERY_KEYS.knowledgeItems(kbId),
        (oldData) => [newItem, ...(oldData || [])]
      )
      // Invalidate document counts to update KB list
      queryClient.invalidateQueries({
        queryKey: ['document-counts']
      })
    },
    onError: (err) => {
      console.error('Error adding knowledge item:', err)
    }
  })

  // Create mutation for updating item
  const updateKnowledgeItemMutation = useMutation({
    mutationFn: async ({ itemId, updates }) => {
      const { data, error } = await supabase
        .from('knowledge_items')
        .update(updates)
        .eq('id', itemId)
        .eq('kb_id', kbId)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (updatedItem) => {
      // Optimistically update the cache
      queryClient.setQueryData(
        QUERY_KEYS.knowledgeItems(kbId),
        (oldData) => oldData?.map((item) => 
          item.id === updatedItem.id ? updatedItem : item
        )
      )
    },
    onError: (err) => {
      console.error('Error updating knowledge item:', err)
    }
  })

  // Create mutation for deleting item
  const deleteKnowledgeItemMutation = useMutation({
    mutationFn: async (itemId) => {
      const { error } = await supabase
        .from('knowledge_items')
        .delete()
        .eq('id', itemId)
        .eq('kb_id', kbId)

      if (error) throw error
      return itemId
    },
    onSuccess: (deletedItemId) => {
      // Optimistically update the cache
      queryClient.setQueryData(
        QUERY_KEYS.knowledgeItems(kbId),
        (oldData) => oldData?.filter((item) => item.id !== deletedItemId)
      )
      // Invalidate document counts to update KB list
      queryClient.invalidateQueries({
        queryKey: ['document-counts']
      })
    },
    onError: (err) => {
      console.error('Error deleting knowledge item:', err)
    }
  })

  // Manual refetch function
  const refetch = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.knowledgeItems(kbId)
    })
  }, [queryClient, kbId])

  // Prefetch single item (useful for modals/detail views)
  const prefetchItem = useCallback((itemId) => {
    queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.knowledgeItem(itemId),
      queryFn: async () => {
        const { data, error } = await supabase
          .from('knowledge_items')
          .select('*')
          .eq('id', itemId)
          .single()

        if (error) throw error
        return data
      },
      staleTime: 2 * 60 * 1000
    })
  }, [queryClient])

  return {
    knowledgeItems,
    loading,
    error: queryError?.message,
    
    // Mutation methods
    addKnowledgeItem: addKnowledgeItemMutation.mutateAsync,
    updateKnowledgeItem: (itemId, updates) => 
      updateKnowledgeItemMutation.mutateAsync({ itemId, updates }),
    deleteKnowledgeItem: deleteKnowledgeItemMutation.mutateAsync,
    
    // Loading states for mutations
    isAdding: addKnowledgeItemMutation.isPending,
    isUpdating: updateKnowledgeItemMutation.isPending,
    isDeleting: deleteKnowledgeItemMutation.isPending,
    
    // Cache utilities
    refetch,
    prefetchItem
  }
}

// Export query keys for use in other components
export { QUERY_KEYS as KNOWLEDGE_ITEMS_QUERY_KEYS }
