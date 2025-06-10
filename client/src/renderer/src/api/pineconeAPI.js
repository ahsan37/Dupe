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

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          kb_ids: kbIds,
          text: text,
          title: title
        })
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const errorText = await response.text()
          console.log(`Error response text from ${apiUrl}: ${errorText}`)
          if (errorText) {
            errorData = JSON.parse(errorText)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }

        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()

      console.log(
        `Successfully processed text ingestion request for ${result.results?.length || 0} KBs`
      )

      return result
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
   * Query knowledge bases using Pinecone vector search with streaming support
   * @param {string[]} kbIds - Array of knowledge base IDs to search
   * @param {string} question - The question to ask
   * @param {Object} [options] - Query options
   * @param {number} [options.top_k=5] - Number of results to return
   * @param {number} [options.min_score=0.6] - Minimum similarity score
   * @param {boolean} [options.stream=false] - Enable streaming response
   * @param {Function} [onChunk] - Callback for streaming chunks
   * @returns {Promise<Object>} Response with answer and citations (or streaming data)
   */
  async queryStreaming(kbIds, question, options = {}, onChunk = null) {
    try {
      // For now, simulate streaming by using regular API and chunking the response
      console.log(`Simulating streaming query to ${kbIds.length} KBs`)

      // First send metadata immediately
      if (onChunk) {
        onChunk({
          type: 'metadata',
          citations: [],
          metadata: { streaming: true }
        })
      }

      // Get the regular response
      const response = await this.query(kbIds, question, {
        top_k: options.top_k || 5,
        min_score: options.min_score || 0.6
      })

      if (!response.success) {
        if (onChunk) {
          onChunk({
            type: 'error',
            error: response.error || 'Failed to get response'
          })
        }
        throw new Error(response.error || 'Failed to get response')
      }

      // Send citations metadata
      const formattedCitations = this.formatCitations(response.citations)
      if (onChunk) {
        onChunk({
          type: 'metadata',
          citations: formattedCitations,
          metadata: response.metadata
        })
      }

      // Simulate streaming by chunking the response character by character for smoother effect
      const fullText = response.answer
      let currentText = ''

      // Stream character by character for ultra-smooth typing effect
      for (let i = 0; i < fullText.length; i++) {
        const char = fullText[i]
        currentText += char

        if (onChunk) {
          onChunk({
            type: 'chunk',
            content: char,
            fullText: currentText
          })
        }

        // Slightly faster streaming - adjust delay based on character type
        const delay = char === ' ' ? 10 : char === '.' || char === '!' || char === '?' ? 60 : 18
        await new Promise((resolve) => setTimeout(resolve, delay))
      }

      // Send completion
      if (onChunk) {
        onChunk({
          type: 'complete',
          content: fullText,
          metadata: {
            tokens_used: response.metadata?.tokens_used,
            generation_time_ms: response.metadata?.generation_time_ms,
            ai_model: response.metadata?.ai_model
          }
        })

        onChunk({
          type: 'done'
        })
      }

      return {
        success: true,
        answer: fullText,
        citations: formattedCitations,
        metadata: response.metadata,
        isStreaming: true
      }
    } catch (error) {
      console.error('Pinecone streaming query error:', error)
      if (onChunk) {
        onChunk({
          type: 'error',
          error: error.message
        })
      }
      throw error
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
