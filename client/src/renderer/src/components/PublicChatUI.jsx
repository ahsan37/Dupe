import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import DupeSelector from './DupeSelector'
import AskCard from './AskCard'
import ChatMessage from './ChatMessage'

const createUserMessage = (content) => ({
  id: Date.now(),
  type: 'user',
  content,
  timestamp: new Date()
})

const createAssistantMessage = (id, respondingKBs) => ({
  id,
  type: 'assistant',
  content: '',
  citations: [],
  isStreaming: true,
  timestamp: new Date(),
  respondingKBs
})

const createErrorMessage = (content) => ({
  id: Date.now(),
  type: 'error',
  content,
  timestamp: new Date()
})

function formatCitations(raw) {
  if (!Array.isArray(raw)) return []
  return raw.map((c, i) => ({
    id: c?.id || i + 1,
    title: c?.source?.title || `Document ${i + 1}`,
    snippet: c?.text || 'No preview available',
    score: c?.score || 0,
    sourceUrl: null,
    kb_id: c?.source?.kb_id || null,
    chunk_index: c?.source?.chunk_index || null,
    pineconeData: c
  }))
}

export default function PublicChatUI({ knowledgeBases, dupeInfo, username, slug, passwordParam }) {
  const availableKBs = useMemo(() => knowledgeBases.map((kb) => ({
    ...kb,
    description: kb.description || `Knowledge base containing ${kb.documentCount || 0} items`,
    is_own: false,
    owner_display_name: dupeInfo.display_name,
    owner_avatar_url: dupeInfo.avatar_url || undefined
  })), [knowledgeBases, dupeInfo.display_name, dupeInfo.avatar_url])

  const firstName = useMemo(() => (dupeInfo.display_name || '').trim().split(' ')[0] || 'Someone', [dupeInfo.display_name])

  const [selectedDupes, setSelectedDupes] = useState([])
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([])
  const [error, setError] = useState(null)
  const [hasStartedChat, setHasStartedChat] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingMessageId, setStreamingMessageId] = useState(null)

  const messagesEndRef = useRef(null)

  // Convert selected dupes to their KBs (same logic as Ask.jsx)
  const selectedKBs = useMemo(() => {
    if (selectedDupes.length === 0) return []
    
    const kbIds = []
    selectedDupes.forEach(dupeId => {
      if (dupeId === 'my-dupe') {
        // Get all user's own KBs
        availableKBs.filter(kb => kb.is_own).forEach(kb => kbIds.push(kb.id))
      } else {
        // Get all KBs from this specific dupe
        availableKBs
          .filter(kb => 
            !kb.is_own && 
            (kb.owner_user_id === dupeId || kb.owner_display_name === dupeId)
          )
          .forEach(kb => kbIds.push(kb.id))
      }
    })
    
    return [...new Set(kbIds)] // Remove duplicates
  }, [selectedDupes, availableKBs])

  // Auto-select the dupe when KBs load
  useEffect(() => {
    if (availableKBs.length > 0 && selectedDupes.length === 0) {
      // For public shares, auto-select the dupe whose KBs we have
      const firstKB = availableKBs[0]
      if (firstKB) {
        const dupeId = firstKB.owner_user_id || firstKB.owner_display_name || 'unknown'
        setSelectedDupes([dupeId])
      }
    }
  }, [availableKBs, selectedDupes.length])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const updateMessage = useCallback((messageId, updates) => {
    setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, ...updates } : msg)))
  }, [])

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

    const assistantMessageId = Date.now() + 1
    setStreamingMessageId(assistantMessageId)

    const respondingKBsInfo = selectedKBs
      .map((kbId) => {
        const kb = availableKBs.find((k) => k.id === kbId)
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

    const assistantMessage = createAssistantMessage(assistantMessageId, respondingKBsInfo)
    setMessages((prev) => [...prev, assistantMessage])

    try {
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
      if (!API_BASE_URL) throw new Error('VITE_API_BASE_URL not set')
      const response = await fetch(`${API_BASE_URL}/public-query-stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          slug,
          password: passwordParam,
          kb_ids: selectedKBs,
          question: currentQuery,
          options: { top_k: 5, min_score: 0.008 }
        })
      })

      if (!response.ok) {
        let msg = `Request failed (${response.status})`
        try { const t = await response.text(); if (t) msg = JSON.parse(t)?.error || msg } catch {}
        throw new Error(msg)
      }

      const contentType = response.headers.get('content-type')
      if (!contentType?.includes('text/event-stream')) {
        const result = await response.json()
        updateMessage(assistantMessageId, { content: result.answer || '', isStreaming: false })
        setIsStreaming(false)
        setStreamingMessageId(null)
        return
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error('Failed to get stream reader')
      const decoder = new TextDecoder()
      let buffer = ''
      let fullAnswer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const evt = JSON.parse(line.slice(6))
            if (evt.type === 'metadata') {
              updateMessage(assistantMessageId, {
                citations: formatCitations(evt.citations),
                metadata: evt.metadata
              })
            } else if (evt.type === 'chunk') {
              fullAnswer += evt.content || ''
              updateMessage(assistantMessageId, { content: fullAnswer })
            } else if (evt.type === 'complete') {
              updateMessage(assistantMessageId, { content: evt.content || fullAnswer, isStreaming: false })
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Stream error')
            } else if (evt.type === 'done') {
              setIsStreaming(false)
              setStreamingMessageId(null)
            }
          } catch {}
        }
      }
    } catch (err) {
      setError(err?.message || 'An error occurred while getting your answer. Please try again.')
      setMessages((prev) => prev.map((msg) => (msg.id === assistantMessageId ? createErrorMessage(err?.message || 'Error') : msg)))
    } finally {
      setIsStreaming(false)
      setStreamingMessageId(null)
    }
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-b from-stone-800 to-stone-900">
      <div className="flex-1 h-screen p-3">
        <div className="h-full bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 rounded-2xl overflow-auto scrollbar-hide border border-stone-200/60">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200/40">
            {/* Dupe Logo */}
            <a href="https://askdupe.com" className="flex items-center gap-3 hover:opacity-80 transition-opacity duration-200">
              <div className="relative">
                {/* Main circle with brown background, white border, and blue glow */}
                <div
                  className="w-8 h-8 rounded-full bg-stone-700 relative"
                  style={{
                    border: '1.5px solid white',
                    boxShadow: '0 0 15px rgba(98, 173, 209, 0.5), 0 0 30px rgba(98, 173, 209, 0.3)',
                  }}
                >
                  <motion.div
                    className="w-full h-full rounded-full"
                    animate={{ 
                      scale: [1, 1.02, 1],
                      opacity: [0.95, 1, 0.95]
                    }}
                    transition={{ 
                      duration: 4, 
                      repeat: Infinity, 
                      ease: 'easeInOut' 
                    }}
                  />
                </div>

                {/* Gentle pulsing aura around logo */}
                <motion.div
                  className="absolute rounded-full -z-10"
                  style={{
                    left: '50%',
                    top: '50%',
                    width: '160%',
                    height: '160%',
                    transform: 'translate(-50%, -50%)',
                    background: 'radial-gradient(circle, rgba(98, 173, 209, 0.10) 0%, transparent 70%)',
                  }}
                  animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.15, 0.3] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
              <span className="text-2xl font-light text-stone-700">Dupe</span>
            </a>

            {/* Signup Button */}
            <a
              href="/login"
              className="px-4 py-2 rounded-3xl transition-all duration-200 text-sm font-medium bg-stone-700 hover:bg-stone-900 text-white hover:shadow-md"
            >
              Create your own Dupe
            </a>
          </div>

          <div className="flex-1 flex flex-col">
        <div
          className="flex flex-col items-center px-8 pb-8 relative flex-shrink-0 transition-all duration-700 ease-out"
          style={{ paddingTop: hasStartedChat ? '2.5rem' : '13rem' }}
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
                  {firstName.toLowerCase()}, anything, anytime.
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
            transition={{ duration: 0.6, ease: 'easeOut', delay: 0.3 }}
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
        </div>
      </div>

      {hasStartedChat && (
        <motion.div
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 25, mass: 1, duration: 0.8 }}
          className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-10 transition-all duration-700 ease-out w-full max-w-2xl px-6"
        >
          <AskCard
            query={query}
            onQueryChange={setQuery}
            onSearch={streamingMessageId ? null : handleAsk}
            placeholder={isStreaming ? 'Streaming response...' : 'Ask a follow-up…'}
          />
        </motion.div>
              )}
    </div>
  )
}


