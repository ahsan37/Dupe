import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'

export function useKnowledgeItems(kbId) {
  const [knowledgeItems, setKnowledgeItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAdding, setIsAdding] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchKnowledgeItems = useCallback(async () => {
    if (!kbId) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const { data, error: fetchError } = await supabase
        .from('knowledge_items')
        .select('*')
        .eq('kb_id', kbId)
        .order('ingested_at', { ascending: false })

      if (fetchError) throw fetchError

      setKnowledgeItems(data || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [kbId])

  useEffect(() => {
    fetchKnowledgeItems()
  }, [fetchKnowledgeItems])

  const addKnowledgeItem = async (itemData) => {
    setIsAdding(true)
    setError(null)
    try {
      const { data, error: addError } = await supabase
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

      if (addError) throw addError
      await fetchKnowledgeItems() // Refetch
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsAdding(false)
    }
  }

  const updateKnowledgeItem = async (itemId, updates) => {
    setIsUpdating(true)
    setError(null)
    try {
      const { data, error: updateError } = await supabase
        .from('knowledge_items')
        .update(updates)
        .eq('id', itemId)
        .eq('kb_id', kbId)
        .select()
        .single()

      if (updateError) throw updateError
      await fetchKnowledgeItems() // Refetch
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsUpdating(false)
    }
  }

  const deleteKnowledgeItem = async (itemId) => {
    setIsDeleting(true)
    setError(null)
    try {
      const { error: deleteError } = await supabase
        .from('knowledge_items')
        .delete()
        .eq('id', itemId)
        .eq('kb_id', kbId)

      if (deleteError) throw deleteError
      await fetchKnowledgeItems() // Refetch
      return itemId
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsDeleting(false)
    }
  }

  return {
    knowledgeItems,
    loading,
    error,
    addKnowledgeItem,
    updateKnowledgeItem,
    deleteKnowledgeItem,
    isAdding,
    isUpdating,
    isDeleting,
    refetch: fetchKnowledgeItems,
  }
}
