import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

/**
 * API service for Updates page data
 */
class UpdatesAPI {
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
   * Get updates data for the Updates page
   * @returns {Promise<Object>} Updates data including table items and counts
   */
  async getUpdatesData() {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/gmail/thread-analysis`

      console.log('Fetching thread analysis data for updates page')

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
      console.log('Successfully fetched thread analysis data:', result)

      // Process and format the data for the Updates page
      const formattedData = this.formatUpdatesData(result)
      
      return formattedData

    } catch (error) {
      console.error('Error fetching updates data:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Get detailed thread information from gmail_thread_analysis table
   * @param {string} analysisId - The analysis ID from gmail_thread_analysis table
   * @returns {Promise<Object>} Detailed thread data with parsed emails
   */
  async getThreadDetails(analysisId) {
    try {
      console.log(`Fetching thread analysis for analysis ID: ${analysisId}`)

      const authToken = await this.getAuthToken()
      const response = await fetch(`${API_BASE_URL}/gmail/thread-analysis/${analysisId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to fetch thread analysis')
      }

      const result = await response.json()
      return result

    } catch (error) {
      console.error('Error fetching thread details:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Format the raw API data for the Updates page
   * @param {Object} analysisData - Thread analysis data from API
   * @param {Object} trackedThreadsData - Tracked threads data from API (optional)
   * @returns {Object} Formatted data for Updates page
   */
  formatUpdatesData(analysisData, trackedThreadsData = { tracked_threads: [] }) {
    const analyses = analysisData.analyses || []

    // Filter for table items: relevant, non-sensitive, with KB matches
    const tableItems = analyses
      .filter(analysis => {
        const isRelevant = analysis.relevance?.isRelevant === true
        const isNotSensitive = analysis.sensitivity?.isSensitive !== true
        const hasKBMatches = Array.isArray(analysis.knowledgeBaseCategorization?.matches) && 
                            analysis.knowledgeBaseCategorization.matches.length > 0
        
        return isRelevant && isNotSensitive && hasKBMatches
      })
      .map(analysis => {
        // Get the best KB match (highest score)
        const kbMatches = analysis.knowledgeBaseCategorization?.matches || []
        const bestMatch = kbMatches.reduce((best, current) => 
          (current.matchScore > (best?.matchScore || 0)) ? current : best, null)

        // Prefer server-provided lastEmail details if present
        const lastEmailSender = analysis.lastEmail?.fromName || analysis.lastEmail?.fromEmail || 'Unknown'
        const lastEmailSnippet = analysis.lastEmail?.snippet

        // Fallback to parsing stored content if needed
        const fallback = this.extractLastEmailInfo(analysis.threadContent)
        
        return {
          space: bestMatch?.knowledgeBaseName || 'Unknown Space',
          dateSynced: this.formatDate(analysis.processedAt),
          subject: analysis.subject || 'No Subject',
          sender: lastEmailSender || fallback.sender,
          snippet: lastEmailSnippet || fallback.snippet,
          analysisId: analysis.id
        }
      })
      .sort((a, b) => new Date(b.dateSynced) - new Date(a.dateSynced)) // Sort by date, newest first

    // Count privacy items (sensitive threads)
    const privacyItemsCount = analyses.filter(analysis => 
      analysis.sensitivity?.isSensitive === true
    ).length

    // Count unsorted items (relevant but no KB matches)
    const unsortedItemsCount = analyses.filter(analysis => {
      const isRelevant = analysis.relevance?.isRelevant === true
      const hasNoKBMatches = !Array.isArray(analysis.knowledgeBaseCategorization?.matches) || 
                            analysis.knowledgeBaseCategorization.matches.length === 0
      
      return isRelevant && hasNoKBMatches
    }).length

    return {
      tableItems,
      privacyItemsCount,
      unsortedItemsCount,
      totalUpdates: tableItems.length,
      stats: analysisData.stats || {}
    }
  }

  /**
   * Extract sender and snippet from the last email in thread_content
   * Ensures we use the last email's actual content (excluding quoted text)
   * @param {string} threadContent - Thread content string
   * @returns {Object} { sender, snippet }
   */
  extractLastEmailInfo(threadContent) {
    if (!threadContent) {
      return {
        sender: 'Unknown',
        snippet: 'No content available'
      }
    }

    try {
      // Find all message blocks using the same approach as parseThreadContent
      const messagePattern = /Message (\d+) \((SENT BY USER|RECEIVED)\):\s*\n([\s\S]*?)(?=\n\nMessage \d+|\n\n==================================================|$)/g

      const messages = []
      let match
      while ((match = messagePattern.exec(threadContent)) !== null) {
        const [, messageNum, direction, messageContent] = match

        // Extract From and Content fields
        const fromMatch = messageContent.match(/From:\s*(.+)/m)
        const contentMatch = messageContent.match(/Content:\s*([\s\S]*)$/m)

        const fromRaw = fromMatch ? fromMatch[1].trim() : 'Unknown'
        let content = contentMatch ? contentMatch[1] : ''

        // Normalize and strip quoted content for snippet generation
        content = this.stripQuotedContent(content)
        content = content.trim()

        messages.push({
          id: `message-${messageNum}`,
          direction,
          from: this.extractEmailName(fromRaw),
          content
        })
      }

      if (messages.length === 0) {
        return {
          sender: 'Unknown',
          snippet: 'No messages found'
        }
      }

      const lastMessage = messages[messages.length - 1]

      return {
        sender: this.cleanEmailAddress(lastMessage.from),
        snippet: this.truncateSnippet(lastMessage.content)
      }

    } catch (error) {
      console.warn('Failed to extract last email info:', error)
      return {
        sender: 'Unknown',
        snippet: 'Error parsing content'
      }
    }
  }

  /**
   * Truncate snippet to first 20 words
   * @param {string} text - Text to truncate
   * @returns {string} Truncated text
   */
  truncateSnippet(text) {
    if (!text) return 'No preview available'
    
    const words = text.trim().split(/\s+/)
    if (words.length <= 20) {
      return text
    }
    
    return words.slice(0, 20).join(' ') + '...'
  }

  /**
   * Format date for display
   * @param {string} dateString - ISO date string
   * @returns {string} Formatted date
   */
  formatDate(dateString) {
    if (!dateString) return 'Unknown'
    
    try {
      const date = new Date(dateString)
      const now = new Date()
      const diffTime = Math.abs(now - date)
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

      if (diffDays === 1) return 'Today'
      if (diffDays === 2) return 'Yesterday'
      if (diffDays <= 7) return `${diffDays - 1} days ago`
      
      return date.toLocaleDateString()
    } catch (error) {
      console.warn('Failed to format date:', dateString, error)
      return 'Unknown'
    }
  }

  /**
   * Clean email address for display (remove angle brackets, etc.)
   * @param {string} email - Raw email string
   * @returns {string} Cleaned email
   */
  cleanEmailAddress(email) {
    if (!email) return 'Unknown'
    
    // Remove angle brackets and extract just the email if it's in format "Name <email@domain.com>"
    const emailMatch = email.match(/<([^>]+)>/)
    if (emailMatch) {
      return emailMatch[1]
    }
    
    // If it's already clean or just has the name part, return as is
    return email.trim()
  }

  /**
   * Parse thread content from gmail_thread_analysis to extract individual emails
   * @param {Object} analysis - Thread analysis data from database
   * @returns {Object} Formatted thread data for display
   */
  parseThreadContent(analysis) {
    const emails = []

    if (analysis.thread_content) {
      // Capture each message block up to the next message/separator or end
      const messagePattern = /Message (\d+) \((SENT BY USER|RECEIVED)\):\s*\n([\s\S]*?)(?=\n\nMessage \d+|\n\n==================================================|$)/g

      let match
      while ((match = messagePattern.exec(analysis.thread_content)) !== null) {
        const [, messageNum, direction, messageContent] = match

        // Extract From, To, Date, Subject
        const fromMatch = messageContent.match(/From:\s*(.+)/m)
        const toMatch = messageContent.match(/To:\s*(.+)/m)
        const dateMatch = messageContent.match(/Date:\s*(.+)/m)
        const subjectMatch = messageContent.match(/Subject:\s*(.+)/m)

        // Extract Content: capture everything to the end of this message block (avoid premature cutoff)
        const contentMatch = messageContent.match(/Content:\s*([\s\S]*)$/m)
        let content = contentMatch ? contentMatch[1] : 'No content available'

        content = content.trim()

        emails.push({
          id: `message-${messageNum}`,
          from: this.extractEmailName(fromMatch ? fromMatch[1].trim() : 'Unknown'),
          to: this.formatRecipientsFromString(toMatch ? toMatch[1].trim() : 'Unknown'),
          date: this.formatEmailDate(dateMatch ? dateMatch[1].trim() : ''),
          subject: subjectMatch ? subjectMatch[1].trim() : '',
          content,
          direction: direction
        })
      }
    }

    return {
      analysisId: analysis.id,
      threadId: analysis.thread_id,
      subject: analysis.thread_subject || 'No Subject',
      participants: analysis.thread_participants || [],
      messageCount: analysis.message_count || 0,
      emails: emails
    }
  }

  /**
   * Format recipients from a string
   * @param {string} recipientString - Recipients as a string
   * @returns {string} Formatted recipients
   */
  formatRecipientsFromString(recipientString) {
    if (!recipientString || recipientString === 'Unknown') return 'Unknown Recipients'
    
    // Split by comma and clean up each recipient
    const recipients = recipientString.split(',').map(r => this.extractEmailName(r.trim()))
    
    // If there are many recipients, show first few with count
    if (recipients.length > 3) {
      return `${recipients.slice(0, 2).join(', ')} & ${recipients.length - 2} more`
    }
    
    return recipients.join(', ')
  }

  /**
   * Extract name from email address for display
   * @param {string} fromEmail - Email with possible name
   * @returns {string} Display name or email
   */
  extractEmailName(fromEmail) {
    if (!fromEmail) return 'Unknown Sender'
    
    // If it's in format "Name <email@domain.com>", extract the name
    const nameMatch = fromEmail.match(/^([^<]+)</)
    if (nameMatch) {
      return nameMatch[1].trim()
    }
    
    // Otherwise just clean up the email address
    return this.cleanEmailAddress(fromEmail)
  }

  /**
   * Format email date for display (used in parseThreadContent)
   * @param {string} dateString - Date string from email
   * @returns {string} Formatted date
   */
  formatEmailDate(dateString) {
    if (!dateString) return 'Unknown time'
    
    try {
      const date = new Date(dateString)
      const now = new Date()
      const diffTime = Math.abs(now - date)
      const diffMinutes = Math.floor(diffTime / (1000 * 60))
      const diffHours = Math.floor(diffTime / (1000 * 60 * 60))
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

      if (diffMinutes < 60) {
        return `${diffMinutes} min ago`
      } else if (diffHours < 24) {
        return `${diffHours} hours ago`
      } else if (diffDays === 1) {
        return 'Yesterday at ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      } else if (diffDays <= 7) {
        return `${diffDays} days ago`
      }
      
      return date.toLocaleDateString() + ' at ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    } catch (error) {
      console.warn('Failed to format email date:', dateString, error)
      return 'Unknown time'
    }
  }

  /**
   * Remove quoted/replied content commonly included in email replies
   * Keeps only the author’s new content before standard quote markers
   * @param {string} text
   * @returns {string}
   */
  stripQuotedContent(text) {
    if (!text) return ''

    // Normalize newlines
    let cleaned = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

    // Remove lines that are explicit quotations
    cleaned = cleaned.replace(/^\s*>.*$/gm, '')

    // Find first occurrence of common reply headers and cut everything after
    const cutMarkers = [
      /\nOn .*wrote:/i,
      /\n-----Original Message-----/i,
      /\nFrom: .*/i
    ]

    for (const marker of cutMarkers) {
      const match = cleaned.match(marker)
      if (match && typeof match.index === 'number') {
        cleaned = cleaned.slice(0, match.index)
        break
      }
    }

    // Collapse excessive blank lines
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim()

    return cleaned
  }
}

export default new UpdatesAPI() 