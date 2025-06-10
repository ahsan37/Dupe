import { supabase } from '../supabaseClient'

const API_BASE_URL = 'http://localhost:3000/api'

/**
 * API service for Pinecone-based operations (text ingestion and querying)
 */
class PineconeAPI {
  /**
   * Get authentication token from Supabase session
   * @returns {Promise<string>} Auth token
   * @throws {Error}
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
   * Ingest text to knowledge bases using Pinecone (database-first approach)
   * @param {string} text - The text content to ingest
   * @param {string[]} kbIds - Array of knowledge base IDs
   * @param {string} [title] - Optional title for the text
   * @returns {Promise<Object>} Ingestion results
   */
  async ingestText(text, kbIds, title = null) {
    try {
      const authToken = await this.getAuthToken()

      const apiUrl = `${API_BASE_URL}/pinecone/ingest-text`
      console.log(
        `Ingesting text to ${kbIds.length} KBs via Pinecone with title: "${title || 'Untitled'}"`
      )

      const results = []
      for (const kbId of kbIds) {
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({
            kb_id: kbId,
            text: text,
            title: title
          })
        })

        console.log(`Response status from ${apiUrl} for KB ${kbId}: ${response.status}`)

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

          results.push({
            kb_id: kbId,
            success: false,
            error: errorData.error || `Request failed with status: ${response.status}`
          })
          continue
        }

        const result = await response.json()
        results.push({
          kb_id: kbId,
          success: true,
          knowledge_item_id: result.knowledge_item_id,
          processing_status: result.processing_status
        })
      }

      console.log(
        `Successfully processed text ingestion for ${results.filter((r) => r.success).length}/${results.length} KBs`
      )

      return { results }
    } catch (error) {
      console.error('Pinecone text ingestion error:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Query knowledge bases using Pinecone vector search
   * @param {string[]} kbIds - Array of knowledge base IDs to search
   * @param {string} question - The question to ask
   * @param {Object} [options] - Query options
   * @param {number} [options.top_k=5] - Number of results to return
   * @param {number} [options.min_score=0.6] - Minimum similarity score
   * @returns {Promise<Object>} Response with answer and citations
   */
  async query(kbIds, question, options = {}) {
    try {
      const authToken = await this.getAuthToken()

      const apiUrl = `${API_BASE_URL}/pinecone/query`
      console.log(`Querying ${kbIds.length} KBs via Pinecone with question: "${question}"`)
      console.log('KB IDs being sent to backend:', kbIds)

      const requestBody = {
        kb_ids: kbIds,
        question: question,
        options: {
          top_k: options.top_k || 5,
          min_score: options.min_score || 0.6,
          ...options
        }
      }
      console.log('Complete request body:', requestBody)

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
      console.log(
        `Successfully received Pinecone query response with ${result.citations?.length || 0} citations`
      )
      console.log('Query metadata:', result.metadata)

      return result
    } catch (error) {
      console.error('Pinecone query error:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Format citations from Pinecone response for display
   * @param {Array} pineconeSubjects - Citations from Pinecone
   * @returns {Array} Formatted citations for UI
   */
  formatCitations(pineconeSubjects) {
    console.log('Raw citations from Pinecone:', pineconeSubjects)

    if (!Array.isArray(pineconeSubjects)) {
      console.log('Citations is not an array:', typeof pineconeSubjects, pineconeSubjects)
      return []
    }

    if (pineconeSubjects.length === 0) {
      console.log('Citations array is empty')
      return []
    }

    return pineconeSubjects.map((citation, index) => {
      console.log(`Processing Pinecone citation ${index + 1}:`, citation)

      const formatted = {
        id: citation.id || index + 1,
        title: citation.source?.title || `Document ${index + 1}`,
        snippet: citation.text || 'No preview available',
        score: citation.score || 0,
        sourceUrl: null, 
        // Pinecone-specific metadata
        kb_id: citation.source?.kb_id || null,
        chunk_index: citation.source?.chunk_index || null,
        pineconeData: citation
      }

      console.log(`Formatted Pinecone citation ${index + 1}:`, formatted)
      return formatted
    })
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

export default new PineconeAPI()
