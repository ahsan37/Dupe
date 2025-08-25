import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

/**
 * API service for user connections and knowledge base sharing
 */
class ConnectionsAPI {
  /**
   * Get authentication token from Supabase session
   * @returns {Promise<string>} Auth token
   * @throws {Error} If not authenticated
   */
  async getAuthToken() {
    const {
      data: { session },
      error: sessionError
    } = await supabase.auth.getSession()

    if (sessionError || !session?.access_token) {
      throw new Error('Authentication required. Please log in again.')
    }

    return session.access_token
  }

  /**
   * Get all connections for the authenticated user
   * @returns {Promise<Array>} Array of connections
   */
  async getConnections() {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/connections`

      console.log(`Fetching connections from: ${apiUrl}`)

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(`Successfully fetched ${result.connections?.length || 0} connections`)

      return result.connections || []
    } catch (error) {
      console.error('Error fetching connections:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Send a connection request to another user with selected spaces to share
   * @param {string} targetUserIdOrEmail - User ID or email to connect with
   * @param {Array<string>} selectedKBIds - Array of knowledge base IDs to share
   * @returns {Promise<Object>} Created connection
   */
  async sendConnectionRequest(targetUserIdOrEmail, selectedKBIds = []) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/connections`

      console.log(`Sending connection request to: ${targetUserIdOrEmail} with KBs:`, selectedKBIds)

      const requestBody = targetUserIdOrEmail.includes('@')
        ? { otherUserEmail: targetUserIdOrEmail, sharedKBIds: selectedKBIds }
        : { otherUserId: targetUserIdOrEmail, sharedKBIds: selectedKBIds }

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(requestBody)
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(`Successfully sent connection request to: ${targetUserIdOrEmail}`)

      return result
    } catch (error) {
      console.error('Error sending connection request:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Update connection status (accept/reject a request)
   * @param {string} connectionId - Connection ID to update
   * @param {string} status - New status ('accepted' or 'rejected')
   * @returns {Promise<Object>} Updated connection
   */
  async updateConnectionStatus(connectionId, status) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/connections/${connectionId}`

      console.log(`Updating connection ${connectionId} status to: ${status}`)

      const response = await fetch(apiUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ status })
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(`Successfully updated connection status to: ${status}`)

      return result
    } catch (error) {
      console.error('Error updating connection status:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Delete a connection (unfriend)
   * @param {string} connectionId - Connection ID to delete
   * @returns {Promise<void>}
   */
  async deleteConnection(connectionId) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/connections/${connectionId}`

      console.log(`Deleting connection: ${connectionId}`)

      const response = await fetch(apiUrl, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      console.log(`Successfully deleted connection: ${connectionId}`)
    } catch (error) {
      console.error('Error deleting connection:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Get shared spaces for a connection
   * @param {string} connectionId - Connection ID
   * @returns {Promise<Object>} Shared spaces info
   */
  async getConnectionSharedSpaces(connectionId) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/connections/${connectionId}/shared-spaces`

      console.log(`Getting shared spaces for connection: ${connectionId}`)

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(`Successfully fetched shared spaces for connection: ${connectionId}`)

      return result
    } catch (error) {
      console.error('Error fetching connection shared spaces:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Update shared spaces for a connection
   * @param {string} connectionId - Connection ID
   * @param {Array<string>} kbIds - Array of knowledge base IDs to share
   * @returns {Promise<Object>} Updated sharing info
   */
  async updateConnectionSharedSpaces(connectionId, kbIds) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/connections/${connectionId}/shared-spaces`

      console.log(`Updating shared spaces for connection ${connectionId} with KBs:`, kbIds)

      const response = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ kbIds })
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(`Successfully updated shared spaces for connection: ${connectionId}`)

      return result
    } catch (error) {
      console.error('Error updating connection shared spaces:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Share specific knowledge bases with a user (legacy method, kept for compatibility)
   * @param {string} kbId - Knowledge base ID to share
   * @param {Object} shareData - Share configuration
   * @param {string} [shareData.grantee_user_id] - User ID to share with
   * @param {string} [shareData.grantee_email] - Email to share with
   * @returns {Promise<Object>} Share record
   */
  async shareKnowledgeBase(kbId, shareData) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases/${kbId}/share`

      console.log(`Sharing KB ${kbId} with:`, shareData)

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(shareData)
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(`Successfully shared KB: ${kbId}`)

      return result
    } catch (error) {
      console.error('Error sharing knowledge base:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Helper method to format connection data for UI display
   * @param {Object} connection - Raw connection data
   * @returns {Object} Formatted connection
   */
  formatConnection(connection) {
    // Handle both old camelCase and new snake_case field names
    const isRequester = connection.isRequester ?? connection.is_requester
    const connectionId = connection.connection_id ?? connection.id

    const formatted = {
      id: connectionId,
      status: connection.status,
      created_at: connection.created_at,
      updated_at: connection.updated_at,
      isRequester,
      // The new RPC function always returns the "target" user (the other person)
      // so we don't need to conditionally pick between requester/target
      otherUser: {
        id: connection.target_user_id,
        email: connection.target_email,
        display_name: connection.target_dupe_display_name,
        avatar_url: connection.target_avatar_url
      }
    }

    // Debug logging
    console.log(`🔍 Frontend formatConnection for ${connectionId}:`, {
      backendIsRequester: connection.isRequester ?? connection.is_requester,
      formattedIsRequester: isRequester,
      status: connection.status,
      otherUserEmail: formatted.otherUser.email
    })

    return formatted
  }

  /**
   * Get connection status display text
   * @param {string} status - Connection status
   * @param {boolean} isRequester - Whether current user is the requester
   * @returns {string} Display text
   */
  getStatusDisplayText(status, isRequester) {
    switch (status) {
      case 'pending':
        return isRequester ? 'Request Sent' : 'Pending Approval'
      case 'accepted':
        return 'Connected'
      case 'rejected':
        return 'Declined'
      default:
        return status
    }
  }
}

export default new ConnectionsAPI()
