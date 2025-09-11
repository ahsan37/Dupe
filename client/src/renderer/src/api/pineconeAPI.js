import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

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
   * Query knowledge bases using Pinecone vector search with streaming support
   * @param {string[]} kbIds - Array of knowledge base IDs to search
   * @param {string} question - The question to ask
   * @param {Function} [onChunk] - Callback for streaming chunks
   * @param {Object} [options] - Query options
   * @param {string} [options.previousResponseId] - Previous response ID for conversation continuity (responses API)
   * @returns {Promise<Object>} Response with answer and citations (or streaming data)
   */
  async queryStreaming(kbIds, question, onChunk = null, options = {}) {
    try {
      const authToken = await this.getAuthToken()

      const apiUrl = `${API_BASE_URL}/query-kbs-stream`

      const requestBody = {
        kb_ids: kbIds,
        question: question
      }

      // Include previous response ID if provided (for responses API conversation continuity)
      if (options && options.previousResponseId) {
        requestBody.previous_response_id = options.previousResponseId
      }

      // Use fetch with streaming support
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(requestBody)
      })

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

      // Check if response is streaming (SSE)
      const contentType = response.headers.get('content-type')
      if (!contentType?.includes('text/event-stream')) {
        // Fallback to regular JSON response
        const result = await response.json()
        if (onChunk) {
          onChunk({
            type: 'metadata',
            citations: this.formatCitations(result.citations),
            metadata: result.metadata
          })
          onChunk({
            type: 'complete',
            content: result.answer || 'No response generated'
          })
          onChunk({
            type: 'done'
          })
        }
        return result
      }

      // Process Server-Sent Events stream
      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let fullAnswer = ''
      let citations = []
      let metadata = {}
      let dupeResponses = new Map() // Track per-dupe responses
      let overallStatus = { totalDupes: 0, completedDupes: 0, isComplete: false }

      if (!reader) {
        throw new Error('Failed to get stream reader')
      }


      try {
        while (true) {
          const { done, value } = await reader.read()

          if (done) {
            console.log('Stream completed')
            break
          }

          // Decode chunk and add to buffer
          buffer += decoder.decode(value, { stream: true })

          // Process complete lines
          const lines = buffer.split('\n')
          buffer = lines.pop() || '' // Keep incomplete line in buffer

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const eventData = JSON.parse(line.slice(6)) // Remove 'data: ' prefix

                switch (eventData.type) {
                  case 'metadata':
                    citations = this.formatCitations(eventData.citations)
                    metadata = eventData.metadata
                    if (onChunk) {
                      onChunk({
                        type: 'metadata',
                        citations,
                        metadata
                      })
                    }
                    break

                  case 'chunk':
                    if (eventData.content) {
                      const dupeId = eventData.metadata?.dupeId
                      const dupeName = eventData.metadata?.dupeName
                      
                      if (dupeId) {
                        // Track per-dupe response
                        if (!dupeResponses.has(dupeId)) {
                          dupeResponses.set(dupeId, {
                            id: dupeId,
                            name: dupeName || dupeId,
                            content: '',
                            status: 'streaming'
                          })
                        }
                        dupeResponses.get(dupeId).content += eventData.content
                      }
                      
                      // Also accumulate for backward compatibility
                      fullAnswer += eventData.content
                      
                      if (onChunk) {
                        onChunk({
                          type: 'chunk',
                          content: eventData.content,
                          fullText: fullAnswer,
                          dupeId: dupeId,
                          dupeName: dupeName,
                          dupeResponses: Array.from(dupeResponses.values())
                        })
                      }
                    }
                    break

                  case 'dupe_complete':
                    const dupeId = eventData.metadata?.dupeId
                    const dupeName = eventData.metadata?.dupeName
                    
                    // Format per-dupe citations if provided by backend
                    const perDupeCitationsRaw = eventData.citations || []
                    const perDupeCitations = this.formatCitations(perDupeCitationsRaw)
                    
                    if (dupeId && dupeResponses.has(dupeId)) {
                      const dupeResponse = dupeResponses.get(dupeId)
                      dupeResponse.status = 'complete'
                      dupeResponse.content = eventData.content || dupeResponse.content
                      // Optionally attach citations to the tracked dupe object for debugging
                      dupeResponse.citations = perDupeCitations
                      overallStatus.completedDupes++
                    }
                    
                    if (onChunk) {
                      onChunk({
                        type: 'dupe_complete',
                        dupeId: dupeId,
                        dupeName: dupeName,
                        content: eventData.content,
                        citations: perDupeCitations,
                        metadata: eventData.metadata,
                        dupeResponses: Array.from(dupeResponses.values()),
                        overallStatus: overallStatus
                      })
                    }
                    break

                  case 'dupe_error':
                    const errorDupeId = eventData.metadata?.dupeId
                    const errorDupeName = eventData.metadata?.dupeName
                    
                    if (errorDupeId) {
                      if (!dupeResponses.has(errorDupeId)) {
                        dupeResponses.set(errorDupeId, {
                          id: errorDupeId,
                          name: errorDupeName || errorDupeId,
                          content: '',
                          status: 'error'
                        })
                      }
                      dupeResponses.get(errorDupeId).status = 'error'
                      dupeResponses.get(errorDupeId).error = eventData.error
                      overallStatus.completedDupes++
                    }
                    
                    if (onChunk) {
                      onChunk({
                        type: 'dupe_error',
                        dupeId: errorDupeId,
                        dupeName: errorDupeName,
                        error: eventData.error,
                        dupeResponses: Array.from(dupeResponses.values()),
                        overallStatus: overallStatus
                      })
                    }
                    break

                  case 'complete':
                    // Final completion with summary
                    overallStatus.isComplete = true
                    overallStatus.totalDupes = eventData.metadata?.totalDupes || dupeResponses.size
                    
                    if (eventData.content) {
                      fullAnswer = eventData.content // Use complete content if provided
                    }
                    
                    if (onChunk) {
                      onChunk({
                        type: 'complete',
                        content: fullAnswer,
                        metadata: eventData.metadata,
                        dupeResponses: Array.from(dupeResponses.values()),
                        overallStatus: overallStatus
                      })
                    }
                    break

                  case 'error':
                    throw new Error(eventData.error || 'Stream error occurred')

                  case 'done':
                    if (onChunk) {
                      onChunk({
                        type: 'done',
                        dupeResponses: Array.from(dupeResponses.values()),
                        overallStatus: overallStatus
                      })
                    }
                    return {
                      success: true,
                      answer: fullAnswer,
                      citations,
                      metadata,
                      dupeResponses: Array.from(dupeResponses.values()),
                      overallStatus: overallStatus,
                      isStreaming: true
                    }

                  default:
                    console.log('Unknown event type:', eventData.type)
                }
              } catch (parseError) {
                console.error('Failed to parse SSE data:', parseError, 'Line:', line)
              }
            }
          }
        }
      } finally {
        reader.releaseLock()
      }

      return {
        success: true,
        answer: fullAnswer,
        citations,
        metadata,
        dupeResponses: Array.from(dupeResponses.values()),
        overallStatus: overallStatus,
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
        score: citation.score !== undefined ? citation.score : 0,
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
