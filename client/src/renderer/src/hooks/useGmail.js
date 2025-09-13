import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './useAuth'
import * as gmailAPI from '../api/gmail'

export function useGmail() {
  const { user } = useAuth()
  const [gmailConnection, setGmailConnection] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isDisconnecting, setIsDisconnecting] = useState(false)


  /**
   * Fetch Gmail connection status
   */
  const fetchGmailConnection = useCallback(async () => {
    if (!user?.id) {
      console.log('[Gmail Hook] No user ID, skipping connection check')
      setLoading(false)
      return
    }

    console.log('[Gmail Hook] Fetching Gmail connection status for user:', user.id)
    setLoading(true)
    setError(null)

    try {
      const result = await gmailAPI.getGmailConnection()
      console.log('[Gmail Hook] Backend response:', result)
      
      if (result.success && result.connected) {
        console.log('[Gmail Hook] Setting Gmail connection:', result.connection)
        setGmailConnection(result.connection)
      } else {
        console.log('[Gmail Hook] No Gmail connection found, setting to null')
        setGmailConnection(null)
      }

    } catch (err) {
      console.error('[Gmail Hook] Error fetching Gmail connection:', err)
      setError(err.message)
    } finally {
      setLoading(false)
      console.log('[Gmail Hook] Finished fetching Gmail connection status')
    }
  }, [user?.id])

  useEffect(() => {
    fetchGmailConnection()
  }, [fetchGmailConnection])

  /**
   * Initiate Gmail OAuth flow
   */
  const initiateGmailAuth = async () => {
    setIsConnecting(true)
    setError(null)

    try {
      const result = await gmailAPI.initiateGmailAuth()
      
      if (result.success && result.auth_url) {
        // Open OAuth URL in a new window
        const authWindow = window.open(
          result.auth_url,
          'gmail-oauth',
          'width=500,height=600,scrollbars=yes,resizable=yes'
        )

        // Listen for the OAuth callback
        return new Promise((resolve, reject) => {
          const pollTimer = setInterval(() => {
            try {
              if (authWindow.closed) {
                clearInterval(pollTimer)
                reject(new Error('OAuth window was closed'))
                return
              }

              // Check if we can access the window URL (same origin after redirect)
              let url
              try {
                url = authWindow.location.href
              } catch (e) {
                // Cross-origin, still on Google's domain
                return
              }

              // Check if we're back on our domain with a code
              if (url.includes('localhost') || url.includes(window.location.origin)) {
                const urlParams = new URLSearchParams(new URL(url).search)
                const code = urlParams.get('code')
                const error = urlParams.get('error')

                clearInterval(pollTimer)
                authWindow.close()

                if (error) {
                  reject(new Error(`OAuth error: ${error}`))
                } else if (code) {
                  resolve(code)
                } else {
                  reject(new Error('No authorization code received'))
                }
              }
            } catch (e) {
              // Error accessing window location (still on external domain)
            }
          }, 1000)

          // Timeout after 5 minutes
          setTimeout(() => {
            clearInterval(pollTimer)
            if (!authWindow.closed) {
              authWindow.close()
            }
            reject(new Error('OAuth timeout'))
          }, 5 * 60 * 1000)
        })
      } else {
        throw new Error(result.error || 'Failed to get auth URL')
      }

    } catch (err) {
      console.error('Error initiating Gmail auth:', err)
      setError(err.message)
      throw err
    } finally {
      setIsConnecting(false)
    }
  }

  /**
   * Complete Gmail OAuth flow with authorization code
   */
  const completeGmailAuth = async (code) => {
    try {
      const result = await gmailAPI.completeGmailAuth(code)
      
      if (result.success) {
        // Refresh connection status
        await fetchGmailConnection()
        return result
      } else {
        throw new Error(result.error || 'Failed to connect Gmail')
      }

    } catch (err) {
      console.error('Error completing Gmail auth:', err)
      setError(err.message)
      throw err
    }
  }

  /**
   * Connect Gmail (full flow)
   */
  const connectGmail = async () => {
    try {
      const code = await initiateGmailAuth()
      const result = await completeGmailAuth(code)
      return result
    } catch (err) {
      console.error('Error connecting Gmail:', err)
      setError(err.message)
      throw err
    }
  }

  /**
   * Disconnect Gmail
   */
  const disconnectGmail = async () => {
    setIsDisconnecting(true)
    setError(null)

    try {
      const result = await gmailAPI.disconnectGmail()
      
      if (result.success) {
        setGmailConnection(null)
        return result
      } else {
        throw new Error(result.error || 'Failed to disconnect Gmail')
      }

    } catch (err) {
      console.error('Error disconnecting Gmail:', err)
      setError(err.message)
      throw err
    } finally {
      setIsDisconnecting(false)
    }
  }

  /**
   * Get Gmail watch status
   */
  const getWatchStatus = async () => {
    try {
      return await gmailAPI.getGmailWatchStatus()
    } catch (err) {
      console.error('Error getting watch status:', err)
      throw err
    }
  }

  /**
   * Test Gmail history processing
   */
  const testHistoryProcessing = async () => {
    try {
      return await gmailAPI.testGmailHistoryProcessing()
    } catch (err) {
      console.error('Error testing history processing:', err)
      throw err
    }
  }

  /**
   * Get tracked Gmail threads
   */
  const getTrackedThreads = async () => {
    try {
      return await gmailAPI.getGmailTrackedThreads()
    } catch (err) {
      console.error('Error getting tracked threads:', err)
      throw err
    }
  }

  /**
   * Get Gmail thread analysis results
   */
  const getThreadAnalyses = async (relevantOnly = false) => {
    try {
      return await gmailAPI.getGmailThreadAnalyses(relevantOnly)
    } catch (err) {
      console.error('Error getting thread analyses:', err)
      throw err
    }
  }

  return {
    gmailConnection,
    loading,
    error,
    isConnecting,
    isDisconnecting,
    isConnected: !!gmailConnection,
    connectGmail,
    disconnectGmail,
    getWatchStatus,
    testHistoryProcessing,
    getTrackedThreads,
    getThreadAnalyses,
    refetch: fetchGmailConnection
  }
} 