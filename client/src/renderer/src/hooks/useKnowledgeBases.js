import { useState, useEffect, useCallback } from 'react'
import { useDupe } from './useDupe'
import { knowledgeBasesAPI } from '../api'

export function useKnowledgeBases() {
  const { dupe } = useDupe()
  const [knowledgeBases, setKnowledgeBases] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isCreating, setIsCreating] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchKnowledgeBases = useCallback(async () => {
    if (!dupe?.id) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const result = await knowledgeBasesAPI.getKnowledgeBases()
      // console.log(`Fetched ${result.length} total knowledge bases (own + connected)`)
      setKnowledgeBases(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [dupe?.id])

  useEffect(() => {
    fetchKnowledgeBases()
  }, [fetchKnowledgeBases])

  const createKnowledgeBase = async (kbData) => {
    if (!dupe) throw new Error('No dupe found')
    setIsCreating(true)
    setError(null)
    try {
      const newKB = await knowledgeBasesAPI.createKnowledgeBase({
        name: kbData.name,
        dupe_id: dupe.id,
        visibility: kbData.visibility || 'private'
      })
      await fetchKnowledgeBases()
      return newKB
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsCreating(false)
    }
  }

  const updateKnowledgeBase = async (kbId, updates) => {
    setIsUpdating(true)
    setError(null)
    try {
      const updatedKB = await knowledgeBasesAPI.updateKnowledgeBase(kbId, updates)
      await fetchKnowledgeBases() // Refetch
      return updatedKB
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsUpdating(false)
    }
  }

  const deleteKnowledgeBase = async (kbId) => {
    setIsDeleting(true)
    setError(null)
    try {
      await knowledgeBasesAPI.deleteKnowledgeBase(kbId)
      await fetchKnowledgeBases() // Refetch
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsDeleting(false)
    }
  }

  // Helper methods for filtering knowledge bases
  const getMyKBs = () => knowledgeBases.filter((kb) => kb.is_own === true)
  const getConnectedKBs = () => knowledgeBases.filter((kb) => kb.is_connected === true)
  const getPublicKBs = () => getConnectedKBs().filter((kb) => kb.access_type === 'connections')
  const getSharedKBs = () => getConnectedKBs().filter((kb) => kb.access_type === 'shared')
  const getKBsByOwner = () => {
    const kbsByOwner = {}
    getConnectedKBs().forEach((kb) => {
      const ownerName = kb.owner_display_name || kb.owner_user_id || 'Unknown'
      if (!kbsByOwner[ownerName]) {
        kbsByOwner[ownerName] = []
      }
      kbsByOwner[ownerName].push(kb)
    })
    return kbsByOwner
  }
  const getAccessTypeDisplay = (kb) => {
    if (kb.is_own) return 'Owner'
    if (kb.access_type === 'connections') return 'Public Access'
    if (kb.access_type === 'shared') return `Shared (${kb.permission || 'read'})`
    return 'Unknown'
  }
  const canEditKB = (kb) => kb.is_own || (kb.access_type === 'shared' && kb.permission === 'write')
  const canDeleteKB = (kb) => kb.is_own

  // console.log(`📚 Knowledge Bases Summary:`, {
  //   total: knowledgeBases.length,
  //   own: getMyKBs().length,
  //   connected: getConnectedKBs().length,
  //   public: getPublicKBs().length,
  //   shared: getSharedKBs().length
  // })

  return {
    knowledgeBases,
    loading,
    error,
    createKnowledgeBase,
    updateKnowledgeBase,
    deleteKnowledgeBase,
    isCreating,
    isUpdating,
    isDeleting,
    refetch: fetchKnowledgeBases,
    myKBs: getMyKBs(),
    connectedKBs: getConnectedKBs(),
    publicKBs: getPublicKBs(),
    sharedKBs: getSharedKBs(),
    kbsByOwner: getKBsByOwner(),
    getAccessTypeDisplay,
    canEditKB,
    canDeleteKB
  }
}
