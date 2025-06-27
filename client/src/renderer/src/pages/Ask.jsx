// renderer/src/pages/Search.jsx
import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { pineconeAPI } from '../api'
import KBSelector from '../components/KBSelector'
import AskCard from '../components/AskCard'
import ChatMessage from '../components/ChatMessage'
// import SourcesPane from '../components/SourcesPane'

export default function Ask() {
  // Get real knowledge bases
  const { knowledgeBases, loading: kbLoading } = useKnowledgeBases()

  // Selected KB IDs - start with first KB if available
  const [selectedKBs, setSelectedKBs] = useState([])

  // Query text
  const [query, setQuery] = useState('')

  // Chat state - array of messages
  const [messages, setMessages] = useState([])

  const [error, setError] = useState(null)
  const [hasStartedChat, setHasStartedChat] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingMessageId, setStreamingMessageId] = useState(null)

  const messagesEndRef = useRef(null)

  // Format knowledge bases for KBSelector component
  const availableKBs = knowledgeBases.map((kb) => ({
    ...kb,
    description: kb.description || `Knowledge base containing ${kb.documentCount || 0} items`
  }))

  // Auto-select first KB from user's own collection when KBs load and none are selected
  useEffect(() => {
    if (!kbLoading && knowledgeBases.length > 0 && selectedKBs.length === 0) {
      // Find the first KB that belongs to the user (is_own: true)
      const firstOwnKB = knowledgeBases.find((kb) => kb.is_own)
      if (firstOwnKB) {
        setSelectedKBs([firstOwnKB.id])
      } else {
        // Fallback to first KB if user has no own KBs
        setSelectedKBs([knowledgeBases[0].id])
      }
    }
  }, [kbLoading, knowledgeBases.length, selectedKBs.length])

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Handler: when user asks a question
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
    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: currentQuery,
      timestamp: new Date()
    }
    setMessages((prev) => [...prev, userMessage])
    setQuery('') // Clear input immediately

    // Create placeholder assistant message for streaming
    const assistantMessageId = Date.now() + 1
    setStreamingMessageId(assistantMessageId)

    // Capture the responding KB information at the time of message creation
    const respondingKBInfo = (() => {
      const respondingKB = availableKBs.find((kb) => selectedKBs.includes(kb.id)) || availableKBs[0]
      if (!respondingKB) return null

      return {
        id: respondingKB.id,
        name: respondingKB.name,
        is_own: respondingKB.is_own,
        owner_display_name: respondingKB.owner_display_name,
        owner_avatar_url: respondingKB.owner_avatar_url,
        selectedKBs: [...selectedKBs] // Snapshot of selected KBs at this moment
      }
    })()

    const assistantMessage = {
      id: assistantMessageId,
      type: 'assistant',
      content: '',
      citations: [],
      isStreaming: true,
      timestamp: new Date(),
      respondingKB: respondingKBInfo // Store the KB that's responding to this message
    }
    setMessages((prev) => [...prev, assistantMessage])

    try {
      console.log(`Streaming question: "${currentQuery}" to KBs:`, selectedKBs)

      // Use streaming API
      await pineconeAPI.queryStreaming(
        selectedKBs,
        currentQuery,
        {
          top_k: 5,
          min_score: 0.008 // Optimized for RRF scores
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
                        citations: pineconeAPI.formatCitations(chunk.citations),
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
                  msg.id === assistantMessageId ? { ...msg, content: chunk.fullText } : msg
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
                        content: chunk.content,
                        isStreaming: false,
                        ...(chunk.metadata && {
                          tokensUsed: chunk.metadata.tokens_used,
                          generationTime: chunk.metadata.generation_time_ms,
                          aiModel: chunk.metadata.ai_model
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
        }
      )

      console.log('Streaming completed successfully')
    } catch (err) {
      console.error('Streaming ask error:', err)
      setError(err.message || 'An error occurred while getting your answer. Please try again.')

      // Replace streaming message with error
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? {
                id: Date.now() + 2,
                type: 'error',
                content:
                  err.message || 'An error occurred while getting your answer. Please try again.',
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

  // Get all citations from current conversation for sources pane
  // const allCitations = messages
  //   .filter((msg) => msg.type === 'assistant' && msg.citations)
  //   .flatMap((msg) => msg.citations)

  // Show loading if knowledge bases are still loading AND no cached data
  // if (kbLoading && knowledgeBases.length === 0) {
  //   return (
  //     <div className="flex flex-col h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
  //       <div className="flex items-center justify-center h-full">
  //         <div className="flex items-center space-x-3">
  //           <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-sky-400"></div>
  //           <span className="text-stone-600 text-sm font-medium">
  //             Loading your knowledge bases...
  //           </span>
  //         </div>
  //       </div>
  //     </div>
  //   )
  // }

  return (
    <div className="flex h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      {/* <div className="flex h-screen bg-stone-100"> */}

      <div className="flex-1 flex flex-col">
        <div
          className="flex flex-col items-center px-8 pb-8 relative flex-shrink-0 transition-all duration-700 ease-out"
          style={{
            paddingTop: hasStartedChat ? '4rem' : '13rem'
          }}
        >
          <div className="w-full max-w-3xl mx-auto">
            <div className="flex items-center justify-center gap-6 mb-8 transition-all duration-500 ease-out">
              <h1 className="text-6xl font-extralight tracking-tight bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent transition-all duration-500 ease-out">
                Ask
              </h1>
              <div className="bg-stone-100/80 backdrop-blur-2xl rounded-2xl border border-amber-100/40 shadow-lg shadow-stone-900/10 transition-all duration-500 ease-out">
                <KBSelector
                  selectedKBs={selectedKBs}
                  onSelectKBs={setSelectedKBs}
                  availableKBs={availableKBs}
                />
              </div>
            </div>

            {!hasStartedChat && (
              <motion.div
                initial={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              >
                <p className="text-stone-600 text-xl font-light leading-relaxed text-center mb-8 transition-all duration-500 ease-out">
                  ask anyone, anytime.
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
            className="flex-1 px-8 pb-20 overflow-hidden"
          >
            <div className="w-full max-w-3xl mx-auto h-full">
              <div className="h-full overflow-y-auto space-y-4 scrollbar-hide">
                {messages.map((message) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    availableKBs={availableKBs}
                    selectedKBs={selectedKBs}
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
          initial={{ y: 100, opacity: 0 }}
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

      {/* {allCitations.length > 0 && hasStartedChat && (
        <motion.div
          initial={{ x: 300, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{
            type: 'spring',
            stiffness: 200,
            damping: 25,
            mass: 1,
            duration: 0.8,
            delay: 0.2
          }}
          className="w-80 bg-stone-50/90 backdrop-blur-xl rounded-2xl border border-amber-100/40 shadow-lg overflow-hidden m-6"
        >
          <SourcesPane citations={allCitations} hoveredCitation={hoveredCitation} />
        </motion.div>
      )} */}
    </div>
  )
}
