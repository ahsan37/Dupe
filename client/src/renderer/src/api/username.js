// client/src/renderer/src/api/username.js

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api'

class UsernameAPI {
  /**
   * Get authentication token from Supabase session
   * @returns {Promise<string>} Auth token
   * @throws {Error} If not authenticated
   */
  async getAuthToken() {
    const { supabase } = await import('../supabaseClient')
    const { data: { session }, error } = await supabase.auth.getSession()
    
    if (error || !session) {
      throw new Error('Not authenticated')
    }

    return session.access_token
  }

  /**
   * Check if a username is available
   * @param {string} username - Username to check
   * @returns {Promise<boolean>} True if available, false if taken
   */
  async checkUsernameAvailability(username) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/username/check/${encodeURIComponent(username)}`

      console.log(`Checking username availability: ${username}`)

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
      console.log(`Username ${username} full API response:`, result)
      console.log(`Username ${username} availability:`, result.available)
      console.log(`Type of availability:`, typeof result.available)
      console.log(`Available === true:`, result.available === true)
      console.log(`Available === false:`, result.available === false)

      return result.available
    } catch (error) {
      console.error('Error checking username availability:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Update user's dupe username
   * @param {string} username - New username to set
   * @returns {Promise<Object>} Updated dupe object
   */
  async updateUsername(username) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/username/update`

      console.log(`Updating username to: ${username}`)

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ username })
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
      console.log('Successfully updated username:', result)

      return result
    } catch (error) {
      console.error('Error updating username:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Generate suggested usernames based on user's name/email
   * @param {string} baseName - Base name to generate suggestions from
   * @returns {Array<string>} Array of suggested usernames
   */
  generateUsernameSuggestions(baseName) {
    if (!baseName) return []

    const base = baseName.toLowerCase().replace(/[^a-z0-9]/g, '')
    const suggestions = [
      base,
      `${base}dupe`,
      `${base}ai`,
      `${base}bot`,
      `${base}assistant`
    ]

    // Add numbered variations
    for (let i = 1; i <= 3; i++) {
      suggestions.push(`${base}${i}`)
      suggestions.push(`${base}dupe${i}`)
    }

    return suggestions.filter(s => s.length >= 3 && s.length <= 20)
  }
}

export default new UsernameAPI()
