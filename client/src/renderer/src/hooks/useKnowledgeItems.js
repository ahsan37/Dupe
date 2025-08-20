import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api'

export function useKnowledgeItems(kbId) {
  const [knowledgeItems, setKnowledgeItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAdding, setIsAdding] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  /**
   * Get authentication token from Supabase session
   */
  const getAuthToken = async () => {
    const { data: { session }, error } = await supabase.auth.getSession()
    if (error || !session) {
      throw new Error('Not authenticated')
    }
    return session.access_token
  }

  const fetchKnowledgeItems = useCallback(async () => {
    if (!kbId) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const authToken = await getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases/${kbId}/items`

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      })

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const data = await response.json()
      setKnowledgeItems(data.knowledge_items || [])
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
      const authToken = await getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-items/${itemId}`

      const response = await fetch(apiUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(updates)
      })

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const data = await response.json()
      
      // Log vector update status if available
      if (data.pineconeUpdated !== null) {
        if (data.pineconeUpdated) {
          console.log('✅ Content and vectors updated successfully')
        } else if (data.vectorUpdateError) {
          console.warn('⚠️ Content updated but vector update failed:', data.vectorUpdateError)
        }
      }
      
      await fetchKnowledgeItems() 
      return data.knowledge_item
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
      const authToken = await getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-items/${itemId}`

      console.log(`Deleting knowledge item: ${itemId}`)

      const response = await fetch(apiUrl, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      })

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(`Successfully deleted knowledge item: ${itemId}`, result)
      
      await fetchKnowledgeItems() // Refetch
      return result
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
