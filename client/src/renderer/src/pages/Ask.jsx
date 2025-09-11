// renderer/src/pages/Search.jsx
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { pineconeAPI } from '../api'
import DupeSelector from '../components/DupeSelector'
import AskCard from '../components/AskCard'
import ChatMessage from '../components/ChatMessage'

const createUserMessage = (content) => ({
  id: Date.now(),
  type: 'user',
  content,
  timestamp: new Date()
})

const createAssistantMessage = (id, respondingKBs, dupeId = null, dupeName = null) => ({
  id,
  type: 'assistant',
  content: '',
  citations: [],
  isStreaming: true,
  timestamp: new Date(),
  respondingKBs,
  dupeId,
  dupeName
})

const createErrorMessage = (content) => ({
  id: Date.now(),
  type: 'error',
  content,
  timestamp: new Date()
})

export default function Ask() {
  const { knowledgeBases, loading: kbLoading } = useKnowledgeBases()
  const [selectedDupes, setSelectedDupes] = useState([])
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([])

  const [error, setError] = useState(null)
  const [hasStartedChat, setHasStartedChat] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingMessageId, setStreamingMessageId] = useState(null)
  const [lastResponseId, setLastResponseId] = useState(null)
  const [dupeMessages, setDupeMessages] = useState(new Map()) // Track per-dupe messages
  const [globalCitations, setGlobalCitations] = useState([]) // Store citations from metadata
  const citationsRef = useRef([]) // Non-stale holder for latest citations

  const messagesContainerRef = useRef(null)

  const availableKBs = useMemo(
    () =>
      knowledgeBases.map((kb) => ({
        ...kb,
        description: kb.description || `Knowledge base containing ${kb.documentCount || 0} items`
      })),
    [knowledgeBases]
  )

  const kbLookup = useMemo(() => new Map(availableKBs.map((kb) => [kb.id, kb])), [availableKBs])

  // Convert selected dupes to their KBs
  const selectedKBs = useMemo(() => {
    if (selectedDupes.length === 0) return []
    
    const kbIds = []
    selectedDupes.forEach(dupeId => {
      if (dupeId === 'my-dupe') {
        // Get all user's own KBs
        availableKBs.filter(kb => kb.is_own).forEach(kb => kbIds.push(kb.id))
      } else {
        // Get all KBs from this specific dupe - match the logic from DupeSelector
        availableKBs
          .filter(kb => 
            !kb.is_own && 
            (kb.owner_user_id === dupeId || kb.owner_display_name === dupeId)  // Fixed: handle both cases
          )
          .forEach(kb => kbIds.push(kb.id))
      }
    })
    
    return [...new Set(kbIds)] // Remove duplicates
  }, [selectedDupes, availableKBs])



  // const updateMessage = useCallback((messageId, updates) => {
  //   setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, ...updates } : msg)))
  // }, [])

  useEffect(() => {

    if (!kbLoading && knowledgeBases.length > 0 && selectedDupes.length === 0) {
      const hasOwnKBs = knowledgeBases.some((kb) => kb.is_own)
      if (hasOwnKBs) {
        setSelectedDupes(['my-dupe'])
      } else if (knowledgeBases.length > 0) {
        const firstKB = knowledgeBases[0]
        const firstDupeId = firstKB.owner_user_id || firstKB.owner_display_name || 'unknown'
        console.log('Auto-selecting first dupe:', firstDupeId)
        setSelectedDupes([firstDupeId])
      }
    }
  }, [kbLoading, knowledgeBases, selectedDupes.length])

  useEffect(() => {
    const el = messagesContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, isStreaming])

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

    const userMessage = createUserMessage(currentQuery)
    setMessages((prev) => [...prev, userMessage])
    setQuery('')

    // Clear previous dupe messages and citations for new query
    setDupeMessages(new Map())
    setGlobalCitations([])
    citationsRef.current = []
    
    const respondingKBsInfo = selectedKBs
      .map((kbId) => {
        const kb = kbLookup.get(kbId)
        if (!kb) return null

        return {
          id: kb.id,
          name: kb.name,
          is_own: kb.is_own,
          owner_display_name: kb.owner_display_name,
          owner_avatar_url: kb.owner_avatar_url
        }
      })
      .filter(Boolean)

    try {
      console.log(`Streaming question: "${currentQuery}" to KBs:`)

      await pineconeAPI.queryStreaming(
        selectedKBs,
        currentQuery,
        (chunk) => {
          switch (chunk.type) {
            case 'metadata':
              // Store overall citations for use in dupe messages
              setGlobalCitations(chunk.citations || [])
              citationsRef.current = chunk.citations || []
              break

            case 'chunk':
              // Handle per-dupe streaming chunks
              if (chunk.dupeId && chunk.dupeName && chunk.content) {
                setDupeMessages((prev) => {
                  const newMap = new Map(prev)
                  
                  if (!newMap.has(chunk.dupeId)) {
                    // Create new message for this dupe, but don't add to main messages yet
                    const messageId = Date.now() + Math.random() // Unique ID
                    
                    const dupeMessage = createAssistantMessage(
                      messageId, 
                      [], 
                      chunk.dupeId, 
                      chunk.dupeName
                    )
                    
                    // Add per-dupe citations using ref to avoid stale state
                    dupeMessage.citations = (citationsRef.current || []).filter(c => {
                      const raw = c?.pineconeData || {}
                      return raw?.source?.dupeId === chunk.dupeId
                    })
                    newMap.set(chunk.dupeId, dupeMessage)
                  }
                  
                  // Update the dupe's message content
                  const dupeMessage = newMap.get(chunk.dupeId)
                  if (dupeMessage) {
                    const newContent = (dupeMessage.content || '') + chunk.content
                    const updatedMessage = {
                      ...dupeMessage,
                      content: newContent,
                      citations: (dupeMessage.citations && dupeMessage.citations.length > 0)
                        ? dupeMessage.citations
                        : (citationsRef.current || []).filter(c => {
                            const raw = c?.pineconeData || {}
                            return raw?.source?.dupeId === chunk.dupeId
                          }) // Ensure per-dupe citations are used during streaming
                    }
                    newMap.set(chunk.dupeId, updatedMessage)
                    
                    // Only add to main messages once we have substantial content (>20 chars)
                    if (newContent.length > 20) {
                      setMessages((prevMessages) => {
                        const existingIndex = prevMessages.findIndex(msg => msg.id === dupeMessage.id)
                        if (existingIndex >= 0) {
                          // Update existing message
                          return prevMessages.map(msg => 
                            msg.id === dupeMessage.id ? updatedMessage : msg
                          )
                        } else {
                          // Add new message
                          return [...prevMessages, updatedMessage]
                        }
                      })
                    }
                  }
                  
                  return newMap
                })
              }
              break

            case 'dupe_complete':
              // Mark specific dupe as complete
              if (chunk.dupeId) {
                setDupeMessages((prev) => {
                  const newMap = new Map(prev)
                  const dupeMessage = newMap.get(chunk.dupeId)
                  
                  if (dupeMessage) {
                    const completedMessage = {
                      ...dupeMessage,
                      content: chunk.content || dupeMessage.content, // Use complete content if provided
                      isStreaming: false,
                      // Prefer per-dupe citations if provided on this chunk, else keep existing or use ref
                      citations: (chunk.citations && chunk.citations.length > 0)
                        ? chunk.citations
                        : (dupeMessage.citations && dupeMessage.citations.length > 0
                            ? dupeMessage.citations
                            : citationsRef.current),
                      ...(chunk.metadata && {
                        tokensUsed: chunk.metadata.tokens_used,
                        generationTime: chunk.metadata.generation_time_ms,
                        aiModel: chunk.metadata.ai_model
                      })
                    }
                    newMap.set(chunk.dupeId, completedMessage)
                    
                    // Ensure the message is in main messages (in case it wasn't added during streaming)
                    setMessages((prevMessages) => {
                      const existingIndex = prevMessages.findIndex(msg => msg.id === dupeMessage.id)
                      if (existingIndex >= 0) {
                        // Update existing message
                        return prevMessages.map(msg => 
                          msg.id === dupeMessage.id ? completedMessage : msg
                        )
                      } else {
                        // Add new message (if it wasn't added during streaming due to short content)
                        return [...prevMessages, completedMessage]
                      }
                    })
                  }
                  
                  return newMap
                })
              }
              break

            case 'dupe_error':
              // Handle per-dupe errors
              if (chunk.dupeId) {
                console.error(`Dupe ${chunk.dupeName} failed:`, chunk.error)
                setDupeMessages((prev) => {
                  const newMap = new Map(prev)
                  const dupeMessage = newMap.get(chunk.dupeId)
                  
                  if (dupeMessage) {
                    const errorMessage = {
                      ...dupeMessage,
                      type: 'error',
                      content: `Error from ${chunk.dupeName}: ${chunk.error}`,
                      isStreaming: false
                    }
                    newMap.set(chunk.dupeId, errorMessage)
                    
                    // Update in main messages
                    setMessages((prevMessages) => 
                      prevMessages.map(msg => 
                        msg.id === dupeMessage.id ? errorMessage : msg
                      )
                    )
                  }
                  
                  return newMap
                })
              }
              break

            case 'complete':
              // Overall completion - store response ID for conversation continuity
              if (chunk.metadata?.response_id) {
                setLastResponseId(chunk.metadata.response_id)
              }
              break

            case 'done':
              setIsStreaming(false)
              setStreamingMessageId(null)
              break

            case 'error':
              throw new Error(chunk.error)
          }
        },
        { 
          // Pass previous response ID for conversation continuity (responses API)
          previousResponseId: lastResponseId 
        }
      )

      console.log('Streaming completed successfully')
    } catch (err) {
      console.error('Streaming ask error:', err)
      setError(err.message || 'An error occurred while getting your answer. Please try again.')

      // Add a general error message
      const errorMessage = createErrorMessage(
        err.message || 'An error occurred while getting your answer. Please try again.'
      )
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsStreaming(false)
      setStreamingMessageId(null)
    }
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 min-h-0">
      {/* <div className="flex h-screen bg-stone-100"> */}

      <div className="flex-1 min-h-0 flex flex-col">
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
              <DupeSelector
                selectedDupes={selectedDupes}
                onSelectDupes={setSelectedDupes}
                availableKBs={availableKBs}
              />
            </div>

            {!hasStartedChat && (
              <motion.div
                initial={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              >
                <p className="text-stone-600 text-xl font-light leading-relaxed text-center mb-8 transition-all duration-500 ease-out">
                  anyone, anywhere, anytime.
                </p>

                <AskCard
                  query={query}
                  onQueryChange={setQuery}
                  onSearch={handleAsk}
                  placeholder="Ask me anything…"
                  showSuggestions={true}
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
            className="flex-1 min-h-0 px-8 pb-20 overflow-hidden"
          >
            <div className="w-full max-w-3xl mx-auto h-full">
              <div ref={messagesContainerRef} className="h-full overflow-y-auto space-y-4 scrollbar-hide overscroll-contain mt-5">
                {messages.map((message) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    availableKBs={availableKBs}
                    selectedKBs={selectedKBs}
                  />
                ))}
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
          className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-10 transition-all duration-700 ease-out w-full max-w-2xl px-6"
        >
          <AskCard
            query={query}
            onQueryChange={setQuery}
            onSearch={streamingMessageId ? null : handleAsk}
            placeholder={isStreaming ? 'Streaming response...' : 'Ask a follow-up…'}
            showSuggestions={false}
          />
        </motion.div>
      )}
    </div>
  )
}
