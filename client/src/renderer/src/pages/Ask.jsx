// renderer/src/pages/Search.jsx
import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { dupeResponseAPI } from '../api'
import KBSelector from '../components/KBSelector'
import AskCard from '../components/AskCard'
import ChatMessage from '../components/ChatMessage'
import SourcesPane from '../components/SourcesPane'

export default function Ask() {
  // Get real knowledge bases
  const { knowledgeBases, loading: kbLoading } = useKnowledgeBases()

  // Selected KB IDs - start with first KB if available
  const [selectedKBs, setSelectedKBs] = useState([])

  // Query text
  const [query, setQuery] = useState('')

  // Chat state - array of messages
  const [messages, setMessages] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [hoveredCitation, setHoveredCitation] = useState(null)
  const [error, setError] = useState(null)
  const [hasStartedChat, setHasStartedChat] = useState(false)

  // Ref for auto-scrolling
  const messagesEndRef = useRef(null)

  // Format knowledge bases for KBSelector component
  const availableKBs = knowledgeBases.map((kb) => ({
    ...kb, // Preserve all original fields
    // Add fallback description if missing
    description: kb.description || `Knowledge base containing ${kb.documentCount || 0} items`
  }))

  // Auto-select first KB when KBs load and none are selected
  useEffect(() => {
    if (!kbLoading && knowledgeBases.length > 0 && selectedKBs.length === 0) {
      setSelectedKBs([knowledgeBases[0].id])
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
    setIsSearching(true)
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

    try {
      console.log(`Asking question: "${currentQuery}" to KBs:`, selectedKBs)
      
      // Debug: Log the selected KBs with their details
      const selectedKBDetails = selectedKBs.map(kbId => {
        const kb = knowledgeBases.find(k => k.id === kbId)
        return {
          id: kbId,
          name: kb?.name,
          is_own: kb?.is_own,
          access_type: kb?.access_type,
          visibility: kb?.visibility
        }
      })
      console.log('Selected KB details:', selectedKBDetails)
      console.log('All available KBs:', knowledgeBases.map(kb => ({
        id: kb.id,
        name: kb.name,
        is_own: kb.is_own,
        access_type: kb.access_type,
        visibility: kb.visibility
      })))

      // Call the real API
      const response = await dupeResponseAPI.getDupeResponse(selectedKBs, currentQuery)

      if (!response.success) {
        throw new Error(response.error || 'Failed to get response')
      }

      // Format citations for display
      const formattedCitations = dupeResponseAPI.formatCitations(response.citations)
      console.log('Formatted citations for UI:', formattedCitations)

      // Format the response
      const formattedResponse = dupeResponseAPI.formatResponseWithCitations(
        response.response,
        formattedCitations
      )

      // Add assistant message to chat
      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: formattedResponse,
        citations: formattedCitations,
        conversationId: response.conversation_id,
        tokensUsed: response.tokens_used,
        completionTime: response.completion_time,
        timestamp: new Date()
      }
      setMessages((prev) => [...prev, assistantMessage])

      console.log(`Successfully received response. Conversation ID: ${response.conversation_id}`)
      console.log(`Number of citations: ${formattedCitations.length}`)
    } catch (err) {
      console.error('Ask error:', err)
      setError(err.message || 'An error occurred while getting your answer. Please try again.')

      // Add error message to chat
      const errorMessage = {
        id: Date.now() + 1,
        type: 'error',
        content: err.message || 'An error occurred while getting your answer. Please try again.',
        timestamp: new Date()
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsSearching(false)
    }
  }

  // Get all citations from current conversation for sources pane
  const allCitations = messages
    .filter((msg) => msg.type === 'assistant' && msg.citations)
    .flatMap((msg) => msg.citations)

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
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Header Section - Smooth transitions for padding changes */}
        <div 
          className="flex flex-col items-center px-8 pb-8 relative flex-shrink-0 transition-all duration-700 ease-out"
          style={{
            paddingTop: hasStartedChat ? '4rem' : '13rem'
          }}
        >
          <div className="w-full max-w-3xl mx-auto">
            {/* Title and KB Selector */}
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
                transition={{ duration: 0.5, ease: "easeOut" }}
              >
                <p className="text-stone-600 text-xl font-light leading-relaxed text-center mb-8 transition-all duration-500 ease-out">
                  ask anyone, anything, anytime.
                </p>

                {/* Initial search bar */}
                <AskCard
                  query={query}
                  onQueryChange={setQuery}
                  onSearch={handleAsk}
                  placeholder="Ask me anything…"
                  showSuggestions={true}
                />
              </motion.div>
            )}

            {/* Error State */}
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="mt-6 p-4 bg-red-50/80 backdrop-blur border border-red-200/60 rounded-xl"
              >
                <p className="text-red-700 text-sm text-center">{error}</p>
              </motion.div>
            )}
          </div>
        </div>

        {/* Messages Area - fills remaining space */}
        {hasStartedChat && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ 
              duration: 0.6, 
              ease: "easeOut",
              delay: 0.3 
            }}
            className="flex-1 px-8 pb-24 overflow-hidden"
          >
            <div className="w-full max-w-3xl mx-auto h-full">
              <div className="h-full overflow-y-auto space-y-4 scrollbar-hide">
                {messages.map((message) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    onHoverCitation={setHoveredCitation}
                    hoveredCitation={hoveredCitation}
                    availableKBs={availableKBs}
                    selectedKBs={selectedKBs}
                  />
                ))}

                {/* Loading indicator */}
                {isSearching && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="flex justify-start"
                  >
                    <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-2xl p-4 max-w-xs">
                      <div className="flex items-center space-x-3">
                        <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: '#62add1' }}></div>
                        <div className="w-1.5 h-1.5 rounded-full animate-pulse [animation-delay:0.2s]" style={{ backgroundColor: '#62add1' }}></div>
                        <div className="w-1.5 h-1.5 rounded-full animate-pulse [animation-delay:0.4s]" style={{ backgroundColor: '#62add1' }}></div>
                        <span className="text-stone-600 text-sm">Getting your answer...</span>
                      </div>
                    </div>
                  </motion.div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Fixed Bottom Search Bar - appears when chat starts */}
      {hasStartedChat && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ 
            type: "spring", 
            stiffness: 200, 
            damping: 25,
            mass: 1,
            duration: 0.8
          }}
          className="fixed bottom-6 left-6 z-10 transition-all duration-700 ease-out"
          style={{ right: allCitations.length > 0 ? '350px' : '24px' }}
        >
          <AskCard
            query={query}
            onQueryChange={setQuery}
            onSearch={handleAsk}
            placeholder="Ask a follow-up question..."
            showSuggestions={false}
          />
        </motion.div>
      )}

      {/* Sources Panel - Only show if there are citations */}
      {allCitations.length > 0 && hasStartedChat && (
        <motion.div 
          initial={{ x: 300, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ 
            type: "spring", 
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
      )}
    </div>
  )
}
