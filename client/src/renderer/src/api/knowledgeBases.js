import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

/**
 * API service for knowledge bases operations
 */
class KnowledgeBasesAPI {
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
   * Fetch all knowledge bases for the authenticated user
   * @returns {Promise<Array>} Array of knowledge bases
   */
  async getKnowledgeBases() {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases`

      console.log(`Fetching knowledge bases from: ${apiUrl}`)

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
      console.log(`Successfully fetched ${result.knowledge_bases?.length || 0} knowledge bases`)
      console.log('First KB from API response:', result.knowledge_bases?.[0])
      console.log('Fields in first KB:', Object.keys(result.knowledge_bases?.[0] || {}))

      return result.knowledge_bases || []
    } catch (error) {
      console.error('Error fetching knowledge bases:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Create a new knowledge base
   * @param {Object} kbData - Knowledge base data
   * @param {string} kbData.name - Name of the knowledge base
   * @param {string} kbData.dupe_id - ID of the associated dupe
   * @param {string} [kbData.visibility='private'] - Visibility setting
   * @returns {Promise<Object>} Created knowledge base
   */
  async createKnowledgeBase(kbData) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases`

      console.log(`Creating knowledge base: ${kbData.name}`)

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          name: kbData.name,
          dupe_id: kbData.dupe_id,
          visibility: kbData.visibility || 'private'
        })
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
      console.log(`Successfully created knowledge base: ${result.knowledge_base?.name}`)

      return result.knowledge_base
    } catch (error) {
      console.error('Error creating knowledge base:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Update an existing knowledge base
   * @param {string} kbId - Knowledge base ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<Object>} Updated knowledge base
   */
  async updateKnowledgeBase(kbId, updates) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases/${kbId}`

      console.log(`Updating knowledge base ${kbId}:`, updates)

      const response = await fetch(apiUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(updates)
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
      console.log(`Successfully updated knowledge base: ${result.knowledge_base?.name}`)

      return result.knowledge_base
    } catch (error) {
      console.error('Error updating knowledge base:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Delete a knowledge base
   * @param {string} kbId - Knowledge base ID
   * @returns {Promise<void>}
   */
  async deleteKnowledgeBase(kbId) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases/${kbId}`

      console.log(`Deleting knowledge base: ${kbId}`)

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

      console.log(`Successfully deleted knowledge base: ${kbId}`)
    } catch (error) {
      console.error('Error deleting knowledge base:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Get knowledge base details by ID
   * @param {string} kbId - Knowledge base ID
   * @returns {Promise<Object>} Knowledge base details
   */
  async getKnowledgeBaseDetails(kbId) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases/${kbId}`

      console.log(`Fetching knowledge base details from: ${apiUrl}`)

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
      console.log(`Successfully fetched knowledge base details`)

      return result.knowledge_base
    } catch (error) {
      console.error('Error fetching knowledge base details:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Get sharing information for a knowledge base
   * @param {string} kbId - Knowledge base ID
   * @returns {Promise<Object>} Sharing information including list of users with access
   */
  async getKnowledgeBaseSharing(kbId) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/knowledge-bases/${kbId}/share`

      console.log(`Fetching KB sharing info from: ${apiUrl}`)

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
      console.log(`Successfully fetched KB sharing info for ${result.shared_with?.length || 0} users`)

      return result
    } catch (error) {
      console.error('Error fetching KB sharing info:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }
}

export default new KnowledgeBasesAPI() 