import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

/**
 * API service for sharing operations
 */
class SharingAPI {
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
   * Create a share group with public link or email sharing
   * @param {Object} shareData - Share configuration
   * @param {string[]} shareData.kb_ids - Knowledge base IDs to share
   * @param {string} [shareData.label] - Optional label for the share group
   * @param {string} [shareData.expires_at] - Optional expiration date
   * @param {boolean} [shareData.create_link] - Whether to create a public link
   * @param {string} [shareData.link_password] - Optional password for the link
   * @param {string} [shareData.custom_slug] - Optional custom slug for the link
   * @param {string[]} [shareData.emails] - Optional emails for direct sharing
   * @param {string[]} [shareData.domains] - Optional domains for organization sharing
   * @returns {Promise<Object>} Share group creation result
   */
  async createShareGroup(shareData) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/share`

      console.log('Creating share group with data:', shareData)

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
      console.log('Successfully created share group:', result)

      return result
    } catch (error) {
      console.error('Error creating share group:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Get share groups for the authenticated user
   * @returns {Promise<Array>} Array of share groups
   */
  async getShareGroups() {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/share`

      console.log(`Fetching share groups from: ${apiUrl}`)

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
      console.log(`Successfully fetched ${result.share_groups?.length || 0} share groups`)

      return result.share_groups || []
    } catch (error) {
      console.error('Error fetching share groups:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }
}

export default new SharingAPI() 