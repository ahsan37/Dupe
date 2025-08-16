import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

/**
 * API service for text ingestion to knowledge bases
 */
class TextIngestionAPI {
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
   * Ingest text to one or more knowledge bases
   * @param {string} text - The text content to ingest
   * @param {string[]} kbIds - Array of knowledge base IDs
   * @param {string} [title] - Optional title for the text
   * @returns {Promise<Object>} Ingestion results
   */
  async ingestTextToKBs(text, kbIds, title = null) {
    try {
      // Get auth token from Supabase session
      const authToken = await this.getAuthToken()

      const apiUrl = `${API_BASE_URL}/ingest-text-to-kbs`
      console.log(`Ingesting text to ${kbIds.length} KBs with title: "${title || 'Untitled'}"`)

      // Call backend API
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          text: text,
          kb_ids: kbIds,
          title: title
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
      console.log(`Successfully ingested text to ${result.results?.length || 0} KBs`)

      return result
    } catch (error) {
      console.error('Text ingestion error:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Ingest multiple text items to knowledge bases
   * @param {Array} textItems - Array of {text, title, kbIds} objects
   * @returns {Promise<Array>} Array of ingestion results
   */
  async ingestMultipleTexts(textItems) {
    const results = []
    const errors = []

    for (const item of textItems) {
      try {
        console.log(`Preparing to ingest text "${item.title || 'Untitled'}" to KBs:`, item.kbIds)
        const result = await this.ingestTextToKBs(item.text, item.kbIds, item.title)

        results.push({
          text: item.text,
          title: item.title,
          kbIds: item.kbIds,
          success: true,
          result
        })
        console.log(`Successfully processed text "${item.title || 'Untitled'}"`)
      } catch (error) {
        console.error(`Error ingesting text "${item.title || 'Untitled'}":`, error.message, error.stack)
        errors.push({
          text: item.text,
          title: item.title,
          kbIds: item.kbIds,
          success: false,
          error: error instanceof Error ? error.message : String(error)
        })
      }
    }

    return [...results, ...errors]
  }

  /**
   * Validate text before ingestion
   * @param {string} text - Text to validate
   * @param {number} maxLength - Maximum text length (default 100KB)
   * @returns {Object} Validation result
   */
  validateText(text, maxLength = 100 * 1024) {
    if (!text || typeof text !== 'string') {
      return {
        valid: false,
        error: 'Text is required and must be a string'
      }
    }

    if (text.trim().length === 0) {
      return {
        valid: false,
        error: 'Text cannot be empty'
      }
    }

    if (text.length > maxLength) {
      return {
        valid: false,
        error: `Text too long: ${this.formatTextLength(text.length)} (max ${this.formatTextLength(maxLength)})`
      }
    }

    return { valid: true }
  }

  /**
   * Format text length for display
   * @param {number} length - Text length in characters
   * @returns {string} Formatted length
   */
  formatTextLength(length) {
    if (length < 1024) return `${length} characters`
    if (length < 1024 * 1024) return `${(length / 1024).toFixed(1)}KB`
    return `${(length / (1024 * 1024)).toFixed(1)}MB`
  }

  /**
   * Extract text preview for display
   * @param {string} text - Full text
   * @param {number} maxLength - Maximum preview length
   * @returns {string} Text preview
   */
  getTextPreview(text, maxLength = 150) {
    if (!text || text.length <= maxLength) return text
    return text.substring(0, maxLength).trim() + '...'
  }
}

export default new TextIngestionAPI() 