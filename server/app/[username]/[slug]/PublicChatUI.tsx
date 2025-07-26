'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'

// Add missing global styles that are present in client-side index.css
const globalStyles = `
  :root {
    /* Colors */
    --color-bg-base: #f8f7f5;           /* warm off-white gradient stop */
    --color-bg-gradient-stop: #f0eee9;
    --color-raised-surface: #ffffff;    /* cards/drawers */
    --color-rail: #1c1917;              /* stone-800 */
    --color-rail-icon: #292524;         /* stone-700 */
    --color-text-primary: #1c1917;      /* stone-800 */
    --color-text-muted: #5a5854;        /* stone-500 */
    --color-accent: #62add1;            /* brand blue */
    --color-accent-subtle: rgba(98,173,209,0.12);
    --color-danger: #e25656;

    /* Elevation */
    --elevation-1: 0 1px 2px rgba(0,0,0,0.04);
    --elevation-2: 0 3px 6px rgba(0,0,0,0.06);
    --elevation-3: 0 8px 16px rgba(0,0,0,0.08);

    /* Motion */
    --motion-fast: 120ms cubic-bezier(.4,0,.2,1);
    --motion-medium: 240ms cubic-bezier(.4,0,.2,1);
    --motion-slow: 420ms cubic-bezier(.4,0,.2,1);

    /* Blur (cluster certainty) */
    --blur-high: 8px;   /* low confidence */
    --blur-low: 2px;    /* high confidence */
  }

  /* Hide scrollbars globally */
  .scrollbar-hide {
    /* Firefox */
    scrollbar-width: none;
    /* Safari and Chrome */
    -ms-overflow-style: none;
  }
  
  .scrollbar-hide::-webkit-scrollbar {
    display: none;
  }

  /* Apply to all scrollable elements */
  * {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  
  *::-webkit-scrollbar {
    display: none;
  }

  /* Improve font rendering */
  body {
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
`

interface KnowledgeBase {
  id: string
  name: string
  dupe_id: string
  description?: string
  documentCount?: number
  is_own?: boolean
  owner_display_name?: string
  owner_avatar_url?: string
}

interface DupeInfo {
  id: string
  display_name: string
  avatar_url: string | null
}

interface Message {
  id: number
  type: 'user' | 'assistant' | 'error'
  content: string
  citations?: Citation[]
  isStreaming?: boolean
  timestamp: Date
  respondingKB?: KnowledgeBase
  respondingKBs?: KnowledgeBase[]
  selectedKBs?: string[]
  tokensUsed?: number
  generationTime?: number
  aiModel?: string
  metadata?: Record<string, unknown>
}

interface Citation {
  id: number | string
  title: string
  snippet: string
  score: number
  sourceUrl?: string | null
  kb_id?: string | null
  chunk_index?: number | null
  pineconeData?: unknown
}

interface QueryOptions {
  top_k?: number
  min_score?: number
  [key: string]: unknown
}

interface StreamChunk {
  type: 'metadata' | 'chunk' | 'complete' | 'error' | 'done'
  citations?: Citation[]
  content?: string
  fullText?: string
  metadata?: Record<string, unknown>
  error?: string
}

interface RawCitation {
  id?: number | string
  text?: string
  score?: number
  source?: {
    title?: string
    kb_id?: string
    chunk_index?: number
  }
}

// Real pinecone API for public queries
const publicPineconeAPI = {
  queryStreaming: async (
    selectedKBs: string[],
    query: string,
    options: QueryOptions,
    streamingCallback: (chunk: StreamChunk) => void,
    username: string,
    slug: string,
    password?: string
  ) => {
    try {
      const apiUrl = '/api/public-query-stream'
      console.log(`Starting public streaming query to ${selectedKBs.length} KBs: "${query}"`)

      const requestBody = {
        username,
        slug,
        password,
        kb_ids: selectedKBs,
        question: query,
        options: {
          top_k: options.top_k || 5,
          min_score: options.min_score || 0.008,
          ...options
        }
      }

      // Use fetch with streaming support
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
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
        if (streamingCallback) {
          streamingCallback({
            type: 'metadata',
            citations: publicPineconeAPI.formatCitations(result.citations),
            metadata: result.metadata
          })
          streamingCallback({
            type: 'complete',
            content: result.answer || 'No response generated'
          })
          streamingCallback({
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
      let citations: Citation[] = []
      let metadata: Record<string, unknown> = {}

      if (!reader) {
        throw new Error('Failed to get stream reader')
      }

      console.log('Processing SSE stream...')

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
                    citations = publicPineconeAPI.formatCitations(eventData.citations)
                    metadata = eventData.metadata
                    if (streamingCallback) {
                      streamingCallback({
                        type: 'metadata',
                        citations,
                        metadata
                      })
                    }
                    break

                  case 'chunk':
                    if (eventData.content) {
                      fullAnswer += eventData.content
                      if (streamingCallback) {
                        streamingCallback({
                          type: 'chunk',
                          content: eventData.content,
                          fullText: fullAnswer
                        })
                      }
                    }
                    break

                  case 'complete':
                    if (eventData.content) {
                      fullAnswer = eventData.content // Use complete content if provided
                    }
                    if (streamingCallback) {
                      streamingCallback({
                        type: 'complete',
                        content: fullAnswer,
                        metadata: eventData.metadata
                      })
                    }
                    break

                  case 'error':
                    throw new Error(eventData.error || 'Stream error occurred')

                  case 'done':
                    if (streamingCallback) {
                      streamingCallback({
                        type: 'done'
                      })
                    }
                    return {
                      success: true,
                      answer: fullAnswer,
                      citations,
                      metadata,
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
        isStreaming: true
      }

    } catch (error) {
      console.error('Public streaming query error:', error)
      if (streamingCallback) {
        streamingCallback({
          type: 'error',
          error: error instanceof Error ? error.message : 'Unknown error occurred'
        })
      }
      throw error
    }
  },

  formatCitations: (pineconeSubjects: RawCitation[]) => {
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
}

// KBSelector component adapted for public use
function KBSelector({ 
  selectedKBs, 
  onSelectKBs, 
  availableKBs,
  dupeInfo
}: {
  selectedKBs: string[]
  onSelectKBs: (kbs: string[]) => void
  availableKBs: KnowledgeBase[]
  dupeInfo: DupeInfo
}) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [tempSelectedKBs, setTempSelectedKBs] = useState(selectedKBs)
  const [isMultiSelectEnabled, setIsMultiSelectEnabled] = useState(selectedKBs.length > 1)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isModalOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isModalOpen])

  useEffect(() => {
    if (isModalOpen) {
      setTempSelectedKBs(selectedKBs)
      setIsMultiSelectEnabled(selectedKBs.length > 1)
      setSearchQuery('')
    }
  }, [isModalOpen, selectedKBs])

  const handleCancel = () => {
    setIsModalOpen(false)
    setSearchQuery('')
  }

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isModalOpen) {
        handleCancel()
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isModalOpen])

  const getDisplayText = () => {
    if (selectedKBs.length === 0) return 'Select Knowledge Space'
    if (selectedKBs.length === 1) {
      const kb = availableKBs.find(kb => kb.id === selectedKBs[0])
      return kb ? kb.name : 'Unknown KB'
    }
    return `${selectedKBs.length} Spaces selected`
  }

  // Filter KBs based on search query
  const filteredKBs = availableKBs.filter(
    (kb) =>
      searchQuery === '' ||
      kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      kb.description?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleToggleKB = (kbId: string) => {
    setTempSelectedKBs((prev) => {
      if (isMultiSelectEnabled) {
        // Multi-select mode: toggle selection
        if (prev.includes(kbId)) {
          return prev.filter((id) => id !== kbId)
        } else {
          return [...prev, kbId]
        }
      } else {
        // Single-select mode: replace selection
        if (prev.includes(kbId)) {
          return [] // Deselect if clicking the same one
        } else {
          return [kbId] // Select only this one
        }
      }
    })
  }

  const handleToggleMultiSelect = () => {
    setIsMultiSelectEnabled((prev) => {
      const newValue = !prev
      // If switching to single-select and multiple are selected, keep only the first one
      if (!newValue && tempSelectedKBs.length > 1) {
        setTempSelectedKBs([tempSelectedKBs[0]])
      }
      return newValue
    })
  }

  const handleApply = () => {
    onSelectKBs(tempSelectedKBs)
    setIsModalOpen(false)
    setSearchQuery('')
  }

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="inline-flex items-center bg-stone-50/90 backdrop-blur-2xl text-stone-700 text-sm font-medium px-3 py-2 rounded-3xl border border-stone-500 shadow-sm hover:bg-stone-100/90 hover:shadow-md transition-all duration-300 group"
      >
        {/* Show avatar for the dupe when KBs are selected */}
        {selectedKBs.length > 0 && (
          <div className="flex -space-x-1 mr-3">
            <div className="relative">
              <div
                className="w-8 h-8 rounded-full border-2 overflow-hidden bg-white"
                style={{ borderColor: '#62add1' }}
              >
                {dupeInfo.avatar_url ? (
                  <Image
                    src={dupeInfo.avatar_url}
                    alt={dupeInfo.display_name}
                    width={32}
                    height={32}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{ backgroundColor: '#62add1' }}
                  >
                    <span className="text-white text-xs font-medium">
                      {dupeInfo.display_name?.charAt(0)?.toUpperCase() || 'U'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center space-x-2">
          <span className="font-md text-md">{getDisplayText()}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </button>

      {isModalOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/50 z-[100]"
          />

          {/* Modal */}
          <div 
            className="fixed inset-0 flex items-center justify-center z-[110] p-4"
            onClick={handleCancel}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ 
                duration: 0.2, 
                ease: [0.4, 0.0, 0.2, 1],
                type: 'tween'
              }}
              className="bg-stone-800 backdrop-blur-2xl rounded-xl shadow-xl border border-stone-700/60 max-w-2xl w-full max-h-[80vh] flex flex-col"
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-700/50">
                <h2 className="text-lg font-medium text-stone-100">
                  Choose Knowledge Space{isMultiSelectEnabled ? 's' : ''}
                </h2>

                {/* Multi-select toggle switch */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-stone-400">Single</span>
                  <button
                    onClick={handleToggleMultiSelect}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-sky-400/30 ${
                      isMultiSelectEnabled ? 'bg-sky-400' : 'bg-stone-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform duration-200 ${
                        isMultiSelectEnabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <span className="text-xs text-stone-400">Multi</span>
                </div>
              </div>

              {/* Search bar */}
              <div className="px-6 py-4 border-b border-stone-700/50">
                <div className="relative">
                  <svg
                    className="absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <path
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0z"
                    />
                  </svg>
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search for a knowledge space..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-stone-700/60 border border-stone-600/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400/30 focus:border-sky-400 transition-all duration-200 text-stone-100 placeholder-stone-400 text-sm"
                  />
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto px-6 py-4 scrollbar-hide">
                {filteredKBs.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-12 h-12 bg-stone-700 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <svg className="text-stone-400" width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                        />
                      </svg>
                    </div>
                    <p className="text-stone-400 text-sm">No knowledge spaces found</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredKBs.map((kb, index) => {
                      const isSelected = tempSelectedKBs.includes(kb.id)
                      return (
                        <motion.div
                          key={kb.id}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ 
                            duration: 0.15, 
                            delay: index * 0.03,
                            ease: 'easeOut'
                          }}
                          onClick={() => handleToggleKB(kb.id)}
                          className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                            isSelected
                              ? 'border-sky-400/60 bg-sky-400/10'
                              : 'border-stone-600/40 bg-stone-800/60 hover:border-stone-500/60 hover:bg-stone-700/80'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-medium text-stone-100 mb-1 text-sm">
                                {kb.name}
                              </h4>
                              {kb.description && (
                                <p className="text-xs text-stone-300 mb-2">
                                  {kb.description}
                                </p>
                              )}
                              <div className="flex items-center gap-3 text-xs text-stone-400">
                                {kb.documentCount && (
                                  <span>{kb.documentCount} documents</span>
                                )}
                              </div>
                            </div>
                            <div
                              className={`ml-3 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                                isSelected
                                  ? 'bg-sky-400 border-sky-400'
                                  : 'border-stone-500 bg-stone-800'
                              }`}
                            >
                              {isSelected && (
                                <motion.div
                                  initial={{ scale: 0 }}
                                  animate={{ scale: 1 }}
                                  transition={{ duration: 0.15, type: 'spring' }}
                                >
                                  <svg className="text-white" width="12" height="12" viewBox="0 0 24 24" fill="none">
                                    <path
                                      stroke="currentColor"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M20 6L9 17l-5-5"
                                    />
                                  </svg>
                                </motion.div>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-stone-700/50 flex items-center justify-between">
                <div className="text-xs text-stone-400">
                  {isMultiSelectEnabled
                    ? `${tempSelectedKBs.length} knowledge space${tempSelectedKBs.length !== 1 ? 's' : ''} selected`
                    : tempSelectedKBs.length > 0
                      ? '1 knowledge space selected'
                      : 'Select a knowledge space'}
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleCancel}
                    className="px-4 py-2 text-stone-300 hover:bg-stone-700/60 rounded-lg transition-all duration-200 text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleApply}
                    className="px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                    disabled={tempSelectedKBs.length === 0}
                  >
                    Start Asking
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </>
  )
}

// AskCard component (same as Ask.jsx)
function AskCard({
  query,
  onQueryChange,
  onSearch,
  placeholder
}: {
  query: string
  onQueryChange: (value: string) => void
  onSearch: (() => void) | null
  placeholder: string
}) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && onSearch) {
      onSearch()
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative group">
        {/* Subtle glow effect */}
        <div
          className="absolute -inset-2.5 rounded-full blur-xl opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-500"
          style={{
            backgroundColor: 'rgba(98, 173, 209, 0.2)'
          }}
        ></div>

        {/* Main ask container */}
        <div className="relative bg-stone-50/90 backdrop-blur-2xl border border-stone-600/60 shadow-xl shadow-amber-900/15 overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-amber-900/20 focus-within:shadow-2xl focus-within:shadow-amber-900/20 group rounded-full">
          <div className="flex items-center pl-6 pr-3 py-2">
            <input
              type="text"
              className="flex-1 placeholder-stone-400 text-stone-800 bg-transparent border-none outline-none font-normal text-lg"
              placeholder={placeholder}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
            />

            <button
              onClick={onSearch || (() => {})}
              disabled={!query.trim() || !onSearch}
              className={`flex-shrink-0 ml-1 rounded-full flex items-center justify-center transition-all duration-200 shadow-lg h-9 w-9 ${
                query.trim() && onSearch
                  ? 'bg-stone-700 hover:bg-stone-700 hover:scale-105' 
                  : 'bg-stone-600 cursor-not-allowed'
              }`}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                style={{ color: query.trim() && onSearch ? '#62add1' : '#62add1' }}
              >
                <path
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 12h14m-7-7 7 7-7 7"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ChatMessage component (adapted from Ask.jsx)
function ChatMessage({ 
  message, 
  availableKBs, 
  selectedKBs,
  dupeInfo
}: { 
  message: Message
  availableKBs: KnowledgeBase[]
  selectedKBs: string[]
  dupeInfo: DupeInfo
}) {
  const { type, content, citations, timestamp, respondingKB, respondingKBs } = message
  const [expandedCitation, setExpandedCitation] = useState<number | string | null>(null)

  // Format timestamp
  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(date)
  }

  // Parse citations from response text and get actual citation numbers used
  const getUsedCitationNumbers = (text: string) => {
    if (!text) return []
    const matches = text.match(/\[(\d+)\]/g) || []
    const citationNumbers = matches.map((match) => Number(match.replace(/[[\]]/g, '')))
    return [...new Set(citationNumbers)].sort((a, b) => a - b) // Remove duplicates and sort
  }

  // Get contributing dupes based on citations or fallback to selected KBs
  const getContributingDupes = () => {
    // Handle backward compatibility - convert old respondingKB to array format
    let allRespondingKBs = []
    
    if (respondingKBs && Array.isArray(respondingKBs)) {
      allRespondingKBs = respondingKBs
    } else if (respondingKB) {
      // Backward compatibility for old messages
      allRespondingKBs = [respondingKB]
    } else {
      // Fallback to current selection for very old messages
      allRespondingKBs = selectedKBs.map(kbId => 
        availableKBs.find(kb => kb.id === kbId)
      ).filter(Boolean)
    }

    // If no citations, return all responding KBs
    if (!citations || citations.length === 0) {
      return allRespondingKBs
    }

    return allRespondingKBs
  }

  const contributingDupes = getContributingDupes()

  // Group contributing dupes by owner for display
  const getUniqueOwners = () => {
    const ownerMap = new Map()
    
    contributingDupes.forEach((kb: KnowledgeBase | undefined) => {
      if (!kb) return
      let ownerKey, ownerInfo
      
      if (kb?.is_own) {
        ownerKey = 'current_user'
        ownerInfo = {
          isOwn: true,
          displayName: dupeInfo.display_name || 'My Dupe',
          avatarUrl: dupeInfo.avatar_url || null,
          kbs: []
        }
      } else {
        ownerKey = kb?.owner_display_name || 'Unknown User'
        ownerInfo = {
          isOwn: false,
          displayName: kb?.owner_display_name || 'Unknown User',
          avatarUrl: kb?.owner_avatar_url || null,
          kbs: []
        }
      }
      
      if (!ownerMap.has(ownerKey)) {
        ownerMap.set(ownerKey, ownerInfo)
      }
      
      ownerMap.get(ownerKey).kbs.push(kb)
    })
    
    return Array.from(ownerMap.values())
  }

  const uniqueOwners = getUniqueOwners()
  const usedCitationNumbers = getUsedCitationNumbers(content || '')

  // Parse citations from response text
  const renderMessageWithCitations = (text: string) => {
    if (!text) return null

    const tokens = text.split(/(\[\d+\])/g)

    return tokens.map((token, idx) => {
      const match = token.match(/^\[(\d+)\]$/)
      if (match) {
        const citeId = Number(match[1])
        const isExpanded = expandedCitation === citeId
        const isAllExpanded = expandedCitation === 'all'

        const toggleCitation = () => {
          if (expandedCitation === citeId) {
            setExpandedCitation(null)
          } else {
            setExpandedCitation(citeId)
          }
        }

        return (
          <span
            key={idx}
            className={`inline-flex items-center justify-center w-4 h-4 font-normal text-white rounded-full cursor-pointer hover:scale-110 transition-all duration-200 mx-1 hover:shadow-lg ${
              isExpanded
                ? 'ring-2 ring-stone-400 scale-110'
                : isAllExpanded
                  ? 'ring-1 ring-stone-300'
                  : ''
            }`}
            style={{
              backgroundColor: isExpanded
                ? 'rgb(41 37 36)'
                : isAllExpanded
                  ? 'rgb(68 64 60)'
                  : 'rgb(87 83 78)',
              fontSize: '10px'
            }}
            onClick={toggleCitation}
            title={`Click to ${isExpanded ? 'hide' : 'show'} citation`}
          >
            {citeId}
          </span>
        )
      }
      return <span key={idx}>{token}</span>
    })
  }

  // User Avatar Component
  const UserAvatar = ({ size = 32 }: { size?: number }) => (
    <div
      className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md"
      style={{ 
        width: size, 
        height: size, 
        backgroundColor: '#62add1'
      }}
    >
      <span className="text-white text-sm font-medium">U</span>
    </div>
  )

  // Assistant Avatar Component
  const AssistantAvatar = ({ size = 32 }: { size?: number }) => {
    if (uniqueOwners.length > 1) {
      const visibleCount = Math.min(uniqueOwners.length, 3)
      const hasMoreIndicator = uniqueOwners.length > 3
      const totalAvatars = hasMoreIndicator ? 4 : visibleCount
      const containerWidth = size + (totalAvatars - 1) * (size * 0.6)
      
      return (
        <div 
          className="flex -space-x-2" 
          style={{ width: containerWidth, height: size }}
        >
          {uniqueOwners.slice(0, 3).map((owner, index) => (
            <div
              key={owner.displayName}
              className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2 relative"
              style={{
                width: size * 0.8,
                height: size * 0.8,
                background: owner.avatarUrl
                  ? 'transparent'
                  : owner.isOwn 
                  ? 'linear-gradient(to bottom right, #62add1, #4a8fb8)'
                  : 'linear-gradient(to bottom right, #78716c, #57534e)',
                borderColor: '#62add1',
                zIndex: 10 - index
              }}
            >
              {owner.avatarUrl ? (
                <Image
                  src={owner.avatarUrl}
                  alt={owner.displayName}
                  width={size * 0.8}
                  height={size * 0.8}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-white text-xs font-bold">
                  {owner.displayName?.charAt(0).toUpperCase() || 'AI'}
                </span>
              )}
            </div>
          ))}
          {uniqueOwners.length > 3 && (
            <div
              className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2 bg-stone-600"
              style={{
                width: size * 0.8,
                height: size * 0.8,
                borderColor: '#62add1',
                zIndex: 7
              }}
            >
              <span className="text-white text-xs font-bold">+{uniqueOwners.length - 3}</span>
            </div>
          )}
        </div>
      )
    }

    // Single avatar for single owner
    const owner = uniqueOwners[0]
    if (!owner) {
      return (
        <div
          className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2"
          style={{
            width: size,
            height: size,
            background: 'linear-gradient(to bottom right, #62add1, #4a8fb8)',
            borderColor: '#62add1'
          }}
        >
          <span className="text-white text-sm font-bold">
            {dupeInfo.display_name?.charAt(0).toUpperCase() || 'AI'}
          </span>
        </div>
      )
    }

    return (
      <div
        className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2"
        style={{
          width: size,
          height: size,
          background: owner.avatarUrl
            ? 'transparent'
            : owner.isOwn 
            ? 'linear-gradient(to bottom right, #62add1, #4a8fb8)'
            : 'linear-gradient(to bottom right, #78716c, #57534e)',
          borderColor: '#62add1'
        }}
      >
        {owner.avatarUrl ? (
          <Image
            src={owner.avatarUrl}
            alt={owner.displayName}
            width={size}
            height={size}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-white text-sm font-bold">
            {owner.displayName?.charAt(0).toUpperCase() || 'AI'}
          </span>
        )}
      </div>
    )
  }

  if (type === 'user') {
    return (
      <div className="flex justify-end items-end gap-2 mb-4">
        <div className="flex flex-col items-end max-w-[70%]">
          <div
            className="text-white rounded-3xl rounded-br-md px-4 py-2 shadow-sm"
            style={{ backgroundColor: '#62add1' }}
          >
            <p className="text-sm leading-relaxed">{content}</p>
          </div>
          <span className="text-xs text-stone-500 mt-1 px-1">{formatTime(timestamp)}</span>
        </div>
        <UserAvatar size={32} />
      </div>
    )
  }

  // Error message
  if (type === 'error') {
    return (
      <div className="flex justify-start items-end gap-2 mb-4">
        <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0 shadow-md">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              stroke="white"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v4m0 4h.01M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z"
            />
          </svg>
        </div>
        <div className="flex flex-col items-start max-w-[70%]">
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
            <p className="text-sm leading-relaxed">{content}</p>
          </div>
          <span className="text-xs text-stone-500 mt-1 px-1">{formatTime(timestamp)}</span>
        </div>
      </div>
    )
  }

  if (type === 'assistant') {
    const getDupeName = () => {
      if (uniqueOwners.length === 0) return dupeInfo.display_name || 'Assistant'
      
      if (uniqueOwners.length === 1) {
        const owner = uniqueOwners[0]
        return owner.displayName
      }
      
      // Multiple owners logic
      const ownKBCount = uniqueOwners.filter(owner => owner.isOwn).length
      const otherOwners = uniqueOwners.filter(owner => !owner.isOwn)
      
      if (ownKBCount > 0 && otherOwners.length === 0) {
        return dupeInfo.display_name || 'My Dupe'
      } else if (ownKBCount === 0 && otherOwners.length > 0) {
        if (otherOwners.length === 1) {
          return otherOwners[0].displayName
        } else {
          const names = otherOwners.map(owner => {
            const name = owner.displayName
            return name.endsWith(' Dupe') ? name.slice(0, -5) : name
          })
          
          if (names.length <= 3) {
            return `${names.join(', ')} Dupe`
          } else {
            return `${names.slice(0, 2).join(', ')} +${names.length - 2} Dupe`
          }
        }
      } else {
        const otherNames = otherOwners.map(owner => {
          const name = owner.displayName
          return name.endsWith(' Dupe') ? name.slice(0, -5) : name
        })
        
        if (otherNames.length === 0) {
          return dupeInfo.display_name || 'My Dupe'
        } else if (otherNames.length <= 2) {
          return `My & ${otherNames.join(', ')} Dupe`
        } else {
          return `My, ${otherNames.slice(0, 1).join(', ')} +${otherNames.length - 1} Dupes`
        }
      }
    }

    return (
      <div className="flex justify-start items-end gap-2 mb-4">
        <AssistantAvatar size={32} />
        <div className="flex flex-col items-start max-w-[75%]">
          {/* Dupe name - subtle header */}
          <div className="text-xs text-stone-800 mb-1 px-1">{getDupeName()}</div>

          <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-3xl rounded-bl-md shadow-sm">
            <div className="px-4 py-2">
              <div className="text-stone-800 leading-relaxed text-sm">
                {content ? (
                  renderMessageWithCitations(content)
                ) : message.isStreaming ? (
                  <div className="flex items-center space-x-1">
                    <div className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"></div>
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.2s' }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.4s' }}
                    ></div>
                  </div>
                ) : null}
              </div>

              {citations && citations.length > 0 && usedCitationNumbers.length > 0 && (
                <div
                  className="flex items-center justify-between mt-3 pt-2 border-t border-stone-200/50 cursor-pointer hover:bg-stone-50/60 -mx-4 px-4 py-2 rounded-lg transition-all duration-200 group"
                  onClick={() => {
                    if (expandedCitation === 'all') {
                      setExpandedCitation(null)
                    } else {
                      setExpandedCitation('all')
                    }
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-stone-800"></div>
                    <span className="text-xs text-stone-500 group-hover:text-stone-700 transition-colors duration-200">
                      {usedCitationNumbers.length} source{usedCitationNumbers.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="text-xs text-stone-500 group-hover:text-stone-700 transition-colors duration-200 flex items-center gap-1">
                    {expandedCitation === 'all' ? (
                      <>
                        Hide{' '}
                        <motion.div
                          animate={{ rotate: 0 }}
                          initial={{ rotate: 180 }}
                          transition={{ duration: 0.2 }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                            <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 15l-6-6-6 6" />
                          </svg>
                        </motion.div>
                      </>
                    ) : (
                      <>
                        Show all{' '}
                        <motion.div
                          animate={{ rotate: 0 }}
                          initial={{ rotate: -180 }}
                          transition={{ duration: 0.2 }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                            <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 9l6 6 6-6" />
                          </svg>
                        </motion.div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Citations display */}
              {expandedCitation && citations && citations.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="mt-4 overflow-hidden"
                >
                  <div className="space-y-3">
                    {expandedCitation === 'all'
                      ? usedCitationNumbers.map((citeId, index) => {
                          const citation = citations[citeId - 1] as Citation
                          if (!citation) return null

                          const citationText =
                            (citation.pineconeData as { snippet?: string })?.snippet ||
                            citation.snippet ||
                            'No text available'
                          const citationTitle =
                            (citation.pineconeData as { title?: string })?.title ||
                            citation.title ||
                            `Source ${citeId}`

                          return (
                            <motion.div
                              key={citeId}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.2,
                                delay: index * 0.05,
                                ease: 'easeOut'
                              }}
                              className="p-4 bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl shadow-sm"
                            >
                              <div className="flex items-start gap-3">
                                <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm bg-stone-800">
                                  <span className="text-white text-xs font-medium">{citeId}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="font-medium text-stone-900 text-sm mb-2 leading-snug">
                                    {citationTitle}
                                  </h4>
                                  <p className="text-sm text-stone-700 leading-relaxed">
                                    {citationText}
                                  </p>
                                </div>
                              </div>
                            </motion.div>
                          )
                        })
                      : (() => {
                          const citation = citations[expandedCitation as number - 1] as Citation
                          if (!citation) return null

                          const citationText =
                            (citation.pineconeData as { snippet?: string })?.snippet ||
                            citation.snippet ||
                            'No text available'
                          const citationTitle =
                            (citation.pineconeData as { title?: string })?.title ||
                            citation.title ||
                            `Source ${expandedCitation}`

                          return (
                            <motion.div
                              key={expandedCitation}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.2, ease: 'easeOut' }}
                              className="p-4 bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl shadow-sm"
                            >
                              <div className="flex items-start gap-3">
                                <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm bg-stone-800">
                                  <span className="text-white text-xs font-medium">
                                    {expandedCitation}
                                  </span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="font-medium text-stone-900 text-sm mb-2 leading-snug">
                                    {citationTitle}
                                  </h4>
                                  <p className="text-sm text-stone-700 leading-relaxed">
                                    {citationText}
                                  </p>
                                </div>
                              </div>
                            </motion.div>
                          )
                        })()}
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          <span className="text-xs text-stone-500 mt-1 px-1">{formatTime(timestamp)}</span>
        </div>
      </div>
    )
  }

  return null
}

export default function PublicChatUI({
  knowledgeBases,
  dupeInfo,
  username,
  slug
}: {
  knowledgeBases: KnowledgeBase[]
  dupeInfo: DupeInfo
  username: string
  slug: string
}) {
  // Convert passed-in KBs to the format expected by the component
  const availableKBs = knowledgeBases.map((kb) => ({
    ...kb,
    description: kb.description || `Knowledge base containing items`,
    is_own: false, // These are shared KBs, not owned by the current user
    owner_display_name: dupeInfo.display_name,
    owner_avatar_url: dupeInfo.avatar_url || undefined
  }))

  const [selectedKBs, setSelectedKBs] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [error, setError] = useState<string | null>(null)
  const [hasStartedChat, setHasStartedChat] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingMessageId, setStreamingMessageId] = useState<number | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Initialize with all available KBs selected
  useEffect(() => {
    if (availableKBs.length > 0 && selectedKBs.length === 0) {
      setSelectedKBs(availableKBs.map(kb => kb.id))
    }
  }, [availableKBs, selectedKBs.length])

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleAsk() {
    if (!query.trim()) return
    if (selectedKBs.length === 0) {
      setError('Please select at least one knowledge base to ask.')
      return
    }

    const currentQuery = query.trim()
    setHasStartedChat(true)
    setIsStreaming(true)
    setError(null)

    // Add user message to chat
    const userMessage: Message = {
      id: Date.now(),
      type: 'user',
      content: currentQuery,
      timestamp: new Date()
    }
    setMessages((prev) => [...prev, userMessage])
    setQuery('')

    // Create placeholder assistant message for streaming
    const assistantMessageId = Date.now() + 1
    setStreamingMessageId(assistantMessageId)

    // Store information about all selected KBs
    const respondingKBsInfo = selectedKBs
      .map((kbId) => {
        const kb = availableKBs.find((kb) => kb.id === kbId)
        if (!kb) return null

        return {
          id: kb.id,
          name: kb.name,
          is_own: kb.is_own,
          owner_display_name: kb.owner_display_name,
          owner_avatar_url: kb.owner_avatar_url,
          dupe_id: kb.dupe_id
        }
      })
      .filter((kb): kb is NonNullable<typeof kb> => kb !== null)

    const assistantMessage: Message = {
      id: assistantMessageId,
      type: 'assistant',
      content: '',
      citations: [],
      isStreaming: true,
      timestamp: new Date(),
      respondingKBs: respondingKBsInfo,
      selectedKBs: [...selectedKBs]
    }
    setMessages((prev) => [...prev, assistantMessage])

    try {
      console.log(`Streaming question: "${currentQuery}" to KBs:`, selectedKBs)

      await publicPineconeAPI.queryStreaming(
        selectedKBs,
        currentQuery,
        {
          top_k: 5,
          min_score: 0.008
        },
        // Streaming callback
        (chunk) => {
          switch (chunk.type) {
            case 'metadata':
              // Update message with citations and metadata
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMessageId
                    ? {
                        ...msg,
                        citations: publicPineconeAPI.formatCitations(chunk.citations || []),
                        metadata: chunk.metadata
                      }
                    : msg
                )
              )
              break

            case 'chunk':
              // Update message content incrementally
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMessageId ? { ...msg, content: chunk.fullText || '' } : msg
                )
              )
              break

            case 'complete':
              // Final content update
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMessageId
                    ? {
                        ...msg,
                        content: chunk.content || '',
                        isStreaming: false,
                        ...(chunk.metadata && {
                          tokensUsed: typeof chunk.metadata.tokens_used === 'number' ? chunk.metadata.tokens_used : undefined,
                          generationTime: typeof chunk.metadata.generation_time_ms === 'number' ? chunk.metadata.generation_time_ms : undefined,
                          aiModel: typeof chunk.metadata.ai_model === 'string' ? chunk.metadata.ai_model : undefined
                        })
                      }
                    : msg
                )
              )
              break

            case 'done':
              setIsStreaming(false)
              setStreamingMessageId(null)
              break

            case 'error':
              throw new Error(chunk.error)
          }
        },
        username,
        slug
      )

      console.log('Streaming completed successfully')
    } catch (err: unknown) {
      console.error('Streaming ask error:', err)
      setError(err instanceof Error ? err.message : 'An error occurred while getting your answer. Please try again.')

      // Replace streaming message with error
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? {
                id: Date.now() + 2,
                type: 'error' as const,
                content:
                  err instanceof Error ? err.message : 'An error occurred while getting your answer. Please try again.',
                timestamp: new Date()
              }
            : msg
        )
      )
    } finally {
      setIsStreaming(false)
      setStreamingMessageId(null)
    }
  }

  return (
    <>
      <style jsx global>{globalStyles}</style>
      <div className="min-h-screen flex bg-gradient-to-b from-stone-800 to-stone-900" style={{
        scrollbarWidth: 'none',
        msOverflowStyle: 'none'
      }}>
        {/* Main content area to match Layout structure */}
        <div className="flex-1 h-screen p-3">
          {/* Content container with warm background and curved border */}
          <div className="h-full bg-gradient-to-br from-amber-50/95 via-stone-50/95 to-yellow-50/90 rounded-2xl shadow-lg shadow-stone-900/20 overflow-auto scrollbar-hide relative" style={{
            scrollbarWidth: 'none',
            msOverflowStyle: 'none'
          }}>
            <div className="flex h-full">
              <div className="flex-1 flex flex-col">
                <div
                  className="flex flex-col items-center px-8 pb-8 relative flex-shrink-0 transition-all duration-700 ease-out"
                  style={{
                    paddingTop: hasStartedChat ? '2.5rem' : '13rem'
                  }}
                >
                  <div className="w-full max-w-3xl mx-auto">
                    <div
                      className={`flex items-center justify-center gap-6 transition-all duration-500 ease-out ${hasStartedChat ? '-mb-4' : 'mb-8'}`}
                    >
                      <h1 className="text-6xl font-extralight tracking-tight bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent transition-all duration-500 ease-out">
                        Ask
                      </h1>
                      <KBSelector
                        selectedKBs={selectedKBs}
                        onSelectKBs={setSelectedKBs}
                        availableKBs={availableKBs}
                        dupeInfo={dupeInfo}
                      />
                    </div>

                    {!hasStartedChat && (
                      <motion.div
                        initial={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -15 }}
                        transition={{ duration: 0.5, ease: 'easeOut' }}
                      >
                        <p className="text-stone-600 text-xl font-light leading-relaxed text-center mb-8 transition-all duration-500 ease-out">
                          ask {username} anything, anytime
                        </p>

                        <AskCard
                          query={query}
                          onQueryChange={setQuery}
                          onSearch={handleAsk}
                          placeholder="Ask me anything…"
                        />
                      </motion.div>
                    )}

                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: 'easeOut' }}
                        className="mt-6 p-4 bg-red-50/80 backdrop-blur border border-red-200/60 rounded-xl"
                      >
                        <p className="text-red-700 text-sm text-center">{error}</p>
                      </motion.div>
                    )}
                  </div>
                </div>

                {hasStartedChat && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.6,
                      ease: 'easeOut',
                      delay: 0.3
                    }}
                    className="flex-1 px-8 pb-20 overflow-hidden"
                  >
                    <div className="w-full max-w-3xl mx-auto h-full">
                      <div className="h-full overflow-y-auto space-y-4 scrollbar-hide" style={{
                        scrollbarWidth: 'none',
                        msOverflowStyle: 'none'
                      }}>
                        {messages.map((message) => (
                          <ChatMessage
                            key={message.id}
                            message={message}
                            availableKBs={availableKBs}
                            selectedKBs={selectedKBs}
                            dupeInfo={dupeInfo}
                          />
                        ))}

                        <div ref={messagesEndRef} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>

              {hasStartedChat && (
                <motion.div
                  initial={{ y: -10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 200,
                    damping: 25,
                    mass: 1,
                    duration: 0.8
                  }}
                  className="absolute bottom-6 left-0 right-0 z-10 transition-all duration-700 ease-out"
                >
                  <div className="w-full max-w-3xl mx-auto px-8">
                    <AskCard
                      query={query}
                      onQueryChange={setQuery}
                      onSearch={streamingMessageId ? null : handleAsk}
                      placeholder={isStreaming ? 'Streaming response...' : 'Ask a follow-up…'}
                    />
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
} 