import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './useAuth'
import { connectionsAPI } from '../api'

export function useConnections() {
  const { user } = useAuth()
  const [connections, setConnections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isSendingRequest, setIsSendingRequest] = useState(false)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isSharing, setIsSharing] = useState(false)

  const fetchConnections = useCallback(async () => {
    if (!user?.id) {
      console.log('🔍 [DEBUG] No user ID, skipping connections fetch')
      setLoading(false)
      return
    }

    console.log(`🔍 [DEBUG] Starting fetchConnections for user: ${user.id}`)
    setLoading(true)
    setError(null)
    try {
      console.log('🔍 [DEBUG] About to call connectionsAPI.getConnections()...')
      const result = await connectionsAPI.getConnections()
      console.log(`🔍 [DEBUG] Raw connections from API:`, result)
      setConnections(result)
      console.log(`🔍 [DEBUG] Connections state updated with ${result.length} items`)
    } catch (err) {
      console.error('❌ [DEBUG] Error in fetchConnections:', err)
      setError(err.message)
    } finally {
      setLoading(false)
      console.log('🔍 [DEBUG] fetchConnections completed, loading set to false')
    }
  }, [user?.id])

  useEffect(() => {
    console.log('🔍 [DEBUG] useConnections useEffect triggered')
    fetchConnections()
  }, [fetchConnections])

  const formattedConnections = connections.map((conn) => {
    const formatted = connectionsAPI.formatConnection(conn)
    console.log(`🔍 [DEBUG] Formatted connection:`, {
      original: conn,
      formatted: formatted
    })
    return formatted
  })

  console.log(`🔍 [DEBUG] Total formatted connections: ${formattedConnections.length}`)

  const sendConnectionRequest = async (targetUserIdOrEmail, selectedKBIds = []) => {
    setIsSendingRequest(true)
    setError(null)
    try {
      await connectionsAPI.sendConnectionRequest(targetUserIdOrEmail, selectedKBIds)
      await fetchConnections()
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsSendingRequest(false)
    }
  }

  const updateConnectionStatus = async (connectionId, status) => {
    setIsUpdatingStatus(true)
    setError(null)
    try {
      await connectionsAPI.updateConnectionStatus(connectionId, status)
      await fetchConnections()
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const deleteConnection = async (connectionId) => {
    setIsDeleting(true)
    setError(null)
    try {
      await connectionsAPI.deleteConnection(connectionId)
      await fetchConnections()
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsDeleting(false)
    }
  }



  const updateConnectionSharedSpaces = async (connectionId, kbIds) => {
    setIsSharing(true)
    setError(null)
    try {
      await connectionsAPI.updateConnectionSharedSpaces(connectionId, kbIds)
      await fetchConnections()
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsSharing(false)
    }
  }

  const shareKnowledgeBase = async ({ kbId, shareData }) => {
    setIsSharing(true)
    setError(null)
    try {
      await connectionsAPI.shareKnowledgeBase(kbId, shareData)
      // No need to refetch connections, but you might want to refetch KB sharing info elsewhere
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setIsSharing(false)
    }
  }

  const getPendingRequests = () => {
    const pending = formattedConnections.filter(
      (conn) => conn.status === 'pending' && !conn.isRequester
    )
    console.log(`🔍 [DEBUG] Pending requests (incoming):`, pending)
    return pending
  }

  const getSentRequests = () => {
    const sent = formattedConnections.filter(
      (conn) => conn.status === 'pending' && conn.isRequester
    )
    console.log(`🔍 [DEBUG] Sent requests (outgoing):`, sent)
    return sent
  }

  const getAcceptedConnections = () => {
    const accepted = formattedConnections.filter((conn) => conn.status === 'accepted')
    console.log(`🔍 [DEBUG] Accepted connections:`, accepted)
    return accepted
  }

  const getRejectedConnections = () =>
    formattedConnections.filter((conn) => conn.status === 'rejected')
  const getShareableConnections = () =>
    getAcceptedConnections().map((conn) => ({
      id: conn.otherUser.id,
      email: conn.otherUser.email,
      display_name: conn.otherUser.display_name || conn.otherUser.email,
      connectionId: conn.id
    }))

  return {
    connections: formattedConnections,
    loading,
    error,
    pendingRequests: getPendingRequests(),
    sentRequests: getSentRequests(),
    acceptedConnections: getAcceptedConnections(),
    rejectedConnections: getRejectedConnections(),
    shareableConnections: getShareableConnections(),
    sendConnectionRequest,
    acceptConnection: (connectionId) => updateConnectionStatus(connectionId, 'accepted'),
    rejectConnection: (connectionId) => updateConnectionStatus(connectionId, 'rejected'),
    deleteConnection,
    updateConnectionSharedSpaces,
    shareKnowledgeBase,
    isSendingRequest,
    isUpdatingStatus,
    isDeleting,
    isSharing,
    refetch: fetchConnections,
    getStatusDisplayText: connectionsAPI.getStatusDisplayText,
    formatConnection: connectionsAPI.formatConnection
  }
}
