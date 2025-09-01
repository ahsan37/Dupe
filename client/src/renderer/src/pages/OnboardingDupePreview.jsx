import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { FiArrowRight, FiUser, FiCamera, FiX } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useUserProfile } from '../hooks/useUserProfile'
import { pineconeAPI } from '../api'
import AskCard from '../components/AskCard'
import ChatMessage from '../components/ChatMessage'

// Real KB areas from OnboardingClustering for demo/test mode
const DEMO_AREAS = [
  {
    id: 'revenue-analysis',
    title: 'Revenue Analysis & Forecasting',
    description: 'MRR/ARR trends, pipeline conversion, cohort behavior, and forecast adjustments',
    itemCount: 64,
    color: '#62add1'
  },
  {
    id: 'budget-variance',
    title: 'Budget vs Actuals & Variance Drivers',
    description: 'Budget adherence, variance explanations by function, and run-rate analysis',
    itemCount: 34,
    color: '#f59e0b'
  },
  {
    id: 'cash-flow',
    title: 'Cash Flow & Working Capital',
    description: 'Cash runway, burn rate, collections, AP aging, DSO/DPO trends',
    itemCount: 42,
    color: '#10b981'
  },
  {
    id: 'unit-economics',
    title: 'Unit Economics & Pricing',
    description: 'Gross margin by SKU, CAC/LTV, payback periods, and pricing experiments',
    itemCount: 15,
    color: '#8b5cf6'
  },
  {
    id: 'executive-reporting',
    title: 'Executive & Board Reporting',
    description: 'Monthly KPI packs, board deck metrics, narrative, and scenario analysis',
    itemCount: 10,
    color: '#ef4444'
  },
  {
    id: 'compliance-audit',
    title: 'Compliance, Audit & Rev Rec',
    description: 'SOX controls, audit PBC requests, policy updates, and revenue recognition',
    itemCount: 14,
    color: '#06b6d4'
  }
]

// Fallback question suggestions if no generated questions available
const FALLBACK_QUESTIONS = [
  "How do I typically analyze revenue trends?",
  "What's my approach to budget variance analysis?",
  "How do I handle cash flow forecasting?",
  "What are my key metrics for board reporting?"
]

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

export default function OnboardingDupePreview() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const { profile, uploadAvatar, loading: profileLoading } = useUserProfile()
  const { knowledgeBases, loading: kbLoading } = useKnowledgeBases()
  
  const isTestMode = searchParams.get('test') === 'true'
  
  // Areas of focus state
  const [areasOfFocus, setAreasOfFocus] = useState([])
  const [areasLoading, setAreasLoading] = useState(true)
  
  // Ask interface state
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingMessageId, setStreamingMessageId] = useState(null)
  const [error, setError] = useState(null)
  const [hasClickedContinue, setHasClickedContinue] = useState(false)
  const [isLeftPanelCollapsed, setIsLeftPanelCollapsed] = useState(false)
  const [isLeftPanelHovered, setIsLeftPanelHovered] = useState(false)
  const [suggestedQuestions, setSuggestedQuestions] = useState(FALLBACK_QUESTIONS)
  
  // Personalization flow state
  const [showPersonalization, setShowPersonalization] = useState(false)
  const [personalizationComplete, setPersonalizationComplete] = useState(false)
  const [uploading, setUploading] = useState(false)
  
  const messagesContainerRef = useRef(null)
  const fileInputRef = useRef(null)

  // Check if user completed clustering
  useEffect(() => {
    const clusteringComplete = sessionStorage.getItem('onboarding-clustering-complete')
    if (!clusteringComplete) {
      navigate('/onboarding-clustering', { replace: true })
    }
  }, [navigate])

  // Get user's first name for personalization
  const getFirstName = () => {
    if (user?.user_metadata?.display_name) {
      const displayName = user.user_metadata.display_name.trim()
      if (displayName) {
        const firstName = displayName.split(' ')[0]
        return firstName || 'there'
      }
    }
    if (user?.email) {
      return user.email.split('@')[0] || 'there'
    }
    return 'there'
  }

  // Load areas of focus and generated questions
  useEffect(() => {
    const loadAreasOfFocus = async () => {
      setAreasLoading(true)
      
      try {
        // Try to load real clustering results first
        const storedClusters = sessionStorage.getItem('onboarding-clustering-results')
        if (storedClusters) {
          const clusteringResults = JSON.parse(storedClusters)
          if (clusteringResults?.clusters) {
            // Convert clustering results to areas of focus
            const realAreas = clusteringResults.clusters
              .filter(cluster => cluster.id !== -1) // Filter out noise
              .map((cluster, index) => ({
                id: `cluster-${cluster.id}`,
                title: cluster.name || `Knowledge Area ${cluster.id}`,
                description: cluster.summary || 'Clustered knowledge area from your work',
                itemCount: cluster.size || cluster.items?.length || 0,
                color: DEMO_AREAS[index % DEMO_AREAS.length]?.color || '#62add1'
              }))
            
            if (realAreas.length > 0) {
              setAreasOfFocus(realAreas)
              console.log(`Loaded ${realAreas.length} real areas of focus from clustering`)
              setAreasLoading(false)
              return
            }
          }
        }
      } catch (error) {
        console.error('Failed to load clustering results:', error)
      }
      
      // Fallback to demo data
      await new Promise(resolve => setTimeout(resolve, 1500))
      setAreasOfFocus(DEMO_AREAS)
      setAreasLoading(false)
    }

    // Load generated questions from clustering if available
    const loadGeneratedQuestions = () => {
      try {
        const storedQuestions = sessionStorage.getItem('onboarding-suggested-questions')
        if (storedQuestions) {
          const questions = JSON.parse(storedQuestions)
          if (questions && questions.length > 0) {
            // Convert to simple question strings for the UI
            const questionTexts = questions.map(q => q.question)
            setSuggestedQuestions(questionTexts)
            console.log(`Loaded ${questions.length} personalized questions from clustering`)
          }
        }
      } catch (error) {
        console.error('Failed to load generated questions:', error)
        // Keep fallback questions
      }
    }

    loadAreasOfFocus()
    loadGeneratedQuestions()
  }, [])

  // Get user's own KBs for asking
  const userKBs = useMemo(() => {
    return knowledgeBases.filter(kb => kb.is_own).map(kb => kb.id)
  }, [knowledgeBases])

  // Update message helper function
  const updateMessage = useCallback((messageId, updates) => {
    setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, ...updates } : msg)))
  }, [])

  // Handle asking questions (using same logic as Ask page)
  const handleAsk = useCallback(async (questionText = query) => {
    if (!questionText.trim() || isStreaming) return
    if (userKBs.length === 0) {
      setError('No knowledge bases available. Please connect your tools first.')
      return
    }

    const currentQuery = questionText.trim()
    setIsStreaming(true)
    setError(null)

    const userMessage = createUserMessage(currentQuery)
    setMessages((prev) => [...prev, userMessage])
    setQuery('')

    const assistantMessageId = Date.now() + 1
    setStreamingMessageId(assistantMessageId)
    
    // Create responding KBs info (same as Ask page)
    const respondingKBsInfo = userKBs
      .map((kbId) => {
        const kb = knowledgeBases.find(kb => kb.id === kbId)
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
      console.log(`Streaming question: "${currentQuery}" to KBs:`, userKBs)

      await pineconeAPI.queryStreaming(
        userKBs,
        currentQuery,
        // Streaming callback (same as Ask page)
        (chunk) => {
          switch (chunk.type) {
            case 'metadata':
              // Update message with citations and metadata
              updateMessage(assistantMessageId, {
                citations: pineconeAPI.formatCitations(chunk.citations),
                metadata: chunk.metadata
              })
              break

            case 'chunk':
              // Update message content incrementally
              updateMessage(assistantMessageId, { content: chunk.fullText })
              break

            case 'complete':
              // Final content update
              updateMessage(assistantMessageId, {
                content: chunk.content,
                isStreaming: false,
                ...(chunk.metadata && {
                  tokensUsed: chunk.metadata.tokens_used,
                  generationTime: chunk.metadata.generation_time_ms,
                  aiModel: chunk.metadata.ai_model,
                  ...(chunk.metadata.response_id && { responseId: chunk.metadata.response_id })
                })
              })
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
            ? createErrorMessage(
                err.message || 'An error occurred while getting your answer. Please try again.'
              )
            : msg
        )
      )
    } finally {
      setIsStreaming(false)
      setStreamingMessageId(null)
    }
  }, [query, userKBs, isStreaming, knowledgeBases, updateMessage])

  // Handle clicking suggested questions
  const handleQuestionClick = (question) => {
    setQuery(question)
    handleAsk(question)
  }

  // Handle personalize dupe button click
  const handlePersonalizeDupe = () => {
    setShowPersonalization(true)
  }

  // Handle avatar upload
  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setUploading(true)
      await uploadAvatar(file)
    } catch (err) {
      console.error('Failed to upload avatar:', err)
      setError(err.message || 'Failed to upload avatar. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  // Handle skip personalization
  const handleSkipPersonalization = () => {
    setPersonalizationComplete(true)
    setShowPersonalization(false)
    // Don't unblur yet - wait for "Talk to your Dupe" button
  }

  // Handle talk to dupe button
  const handleTalkToDupe = () => {
    setHasClickedContinue(true)
    setIsLeftPanelCollapsed(true)
  }

  // Handle continue to next step
  const handleContinue = () => {
    if (!personalizationComplete) {
      // First click - show personalization
      handlePersonalizeDupe()
      return
    }
    
    // Continue to username sharing page
    sessionStorage.setItem('onboarding-dupe-preview-complete', 'true')
    navigate(isTestMode ? '/onboarding-username-sharing?test=true' : '/onboarding-username-sharing')
  }

  // Auto-scroll chat container to bottom
  useEffect(() => {
    const el = messagesContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, isStreaming])

  return (
    <div 
      className="h-screen flex overflow-hidden relative min-h-0"
      style={{
        background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.9) 70%, rgba(98, 173, 209, 0.1) 100%)`
      }}
    >
      {/* Test mode indicator */}
      {isTestMode && (
        <div
          className="absolute top-4 left-4 z-30 px-3 py-2 rounded-lg text-sm font-medium border"
          style={{ borderColor: '#62add1', color: '#62add1', backgroundColor: 'rgba(249, 247, 240, 0.9)' }}
        >
          TEST MODE
        </div>
      )}
      {/* Left Panel - Areas of Focus */}
      <div 
        className={`${
          isLeftPanelCollapsed 
            ? (isLeftPanelHovered ? 'w-1/2' : 'w-16') 
            : 'w-1/2'
        } p-8 flex flex-col transition-all duration-500 ease-in-out relative bg-transparent`}
        onMouseEnter={() => isLeftPanelCollapsed && setIsLeftPanelHovered(true)}
        onMouseLeave={() => isLeftPanelCollapsed && setIsLeftPanelHovered(false)}
      >
        {/* Collapsed State Indicator */}
        {isLeftPanelCollapsed && !isLeftPanelHovered && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="transform -rotate-90 text-stone-600 text-sm font-medium whitespace-nowrap">
              Areas of Focus
            </div>
          </div>
        )}
        {/* Content Container - Hidden when collapsed and not hovered */}
        <div className={`${isLeftPanelCollapsed && !isLeftPanelHovered ? 'opacity-0 pointer-events-none' : 'opacity-100'} transition-opacity duration-300`}>
          {/* Progress Indicator */}
          <div className="mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-8 h-0.5" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-8 h-0.5" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
            </div>
            <p className="text-xs text-stone-600 text-center">Step 3 of 3</p>
          </div>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-light text-stone-700 tracking-tight mb-4 mt-16">
            Meet your Dupe, <span style={{ color: '#62add1' }}>{getFirstName()}</span>
          </h1>
          <p className="text-stone-600 text-lg font-light leading-relaxed">
            Here's what your Dupe learned about you.
          </p>
        </div>

        {/* Areas of Focus */}
        <div className="flex-1 flex flex-col">
          {/* <h2 className="text-lg font-medium text-stone-700 mb-4">General areas you're knowledgeable about:</h2> */}
          
          {/* Fixed height scrollable container */}
          <div className="flex-1 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 400px)' }}>
            {areasLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="bg-white/60 rounded-lg p-4 animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-stone-300 rounded-lg"></div>
                      <div className="flex-1">
                        <div className="h-4 bg-stone-300 rounded mb-2"></div>
                        <div className="h-3 bg-stone-200 rounded w-2/3"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {areasOfFocus.map((area, index) => (
                  <motion.div
                    key={area.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05, duration: 0.3 }}
                    className="py-2"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-stone-700">{area.title}</h3>
                    </div>
                    <p className="text-xs text-stone-600 mt-1">{area.description}</p>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 flex items-center justify-center">
          <p className="text-sm font-medium text-stone-600 ">
            Something off? No worries, you can edit this later!
          </p>
        </div>

          {/* Buttons Section */}
          {!hasClickedContinue && (
            <div className="mt-3">
              {!personalizationComplete ? (
                /* Single button when not personalized */
                <button
                  onClick={handleContinue}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-stone-700 text-white hover:bg-stone-800 rounded-3xl transition-all duration-200 text-sm font-medium"
                  // style={{ color: '#62add1' }}
                >
                  Personalize Dupe
                  {/* <FiArrowRight size={16} /> */}
                </button>
              ) : (
                /* Two buttons side by side after personalization */
                <div className="flex gap-3">
                  <button
                    onClick={handlePersonalizeDupe}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 border-2 border-stone-700 hover:bg-stone-800 hover:text-white rounded-3xl transition-all duration-200 text-sm font-medium"
                  >
                    Personalize Dupe
                    {/* <FiArrowRight size={14} /> */}
                  </button>

                  <button
                    onClick={handleTalkToDupe}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-stone-700 hover:bg-stone-800 text-white rounded-3xl transition-all duration-200 text-sm font-medium"
                  >
                    Talk to your Dupe
                    <FiArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

            {/* Right Panel - Ask Interface */}
      <div className={`flex-1 min-h-0 p-8 flex flex-col relative transition-all duration-500 ${!hasClickedContinue ? 'blur-sm pointer-events-none' : ''}`}>
        {/* Ask Header with Selector (matching Ask page layout) */}
        <div className="sticky top-0 z-10 bg-gradient-to-b from-[#f9f7f0] to-transparent pt-10 pb-4">
          <div className="flex items-center justify-center gap-6 mb-8 mt-15">
            <h1 className="text-5xl font-extralight tracking-tight bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent">
              Ask
            </h1>
            
            {/* Simple User Dupe Display (styled like DupeSelector) */}
            <div className="inline-flex items-center bg-stone-50/90 backdrop-blur-2xl text-stone-700 text-sm font-medium px-3 py-2 rounded-3xl border border-stone-500 shadow-sm">
              {/* User Avatar */}
              <div className="flex -space-x-1 mr-3">
                <div className="relative" style={{ zIndex: 10 }}>
                  <div
                    className="w-7 h-7 rounded-full border-2 overflow-hidden bg-white"
                    style={{ borderColor: '#62add1' }}
                  >
                    {profile?.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt="My Dupe"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{ backgroundColor: '#62add1' }}
                      >
                        <span className="text-white text-xs font-medium">
                          {user?.user_metadata?.display_name?.charAt(0)?.toUpperCase() ||
                            user?.email?.charAt(0)?.toUpperCase() ||
                            'U'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center space-x-.5">
                <span className="font-md text-md">My Dupe</span>
              </div>
            </div>
          </div>
          
          <p className="text-stone-600 text-lg font-light leading-relaxed text-center mb-8">
            Try asking your Dupe by selecting a suggested question or asking your own.
          </p>
        </div>

        {/* Ask Input - show at top only when no messages */}
        {messages.length === 0 && (
          <div className="mb-6">
            <AskCard
              query={query}
              onQueryChange={setQuery}
              onSearch={() => handleAsk()}
              placeholder="Ask me anything about your work..."
              showSuggestions={false}
            />
          </div>
        )}

        {/* Suggested Questions */}
        {messages.length === 0 && (
          <div className="mb-6 flex justify-center flex-1">
            <div className="w-full max-w-2xl flex flex-col">
              <h3 className="text-sm font-medium text-stone-700 mb-3">Try these questions:</h3>
              <div className="overflow-y-auto flex-1" style={{ maxHeight: 'calc(100vh - 500px)' }}>
                <div className="grid grid-cols-1 gap-2 p-2">
                  {suggestedQuestions.map((question, index) => (
                    <motion.button
                      key={index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1, duration: 0.3 }}
                      onClick={() => handleQuestionClick(question)}
                      disabled={isStreaming}
                      className="text-left p-3 hover:bg-white/30 hover:border-stone-300 hover:shadow-md hover:scale-[1.02] rounded-lg border border-stone-200/50 transition-all duration-200 text-sm text-stone-700 hover:text-stone-900 disabled:opacity-50 cursor-pointer"
                    >
                      {question}
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Chat Messages */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto min-h-0 mb-4 flex justify-center overscroll-contain">
          <div className="w-full max-w-2xl space-y-4">
            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                availableKBs={knowledgeBases}
                selectedKBs={userKBs}
              />
            ))}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Bottom section - Ask Input (when there are messages) and Continue Button */}
        {messages.length > 0 && (
          <div className="pt-4 sticky bottom-0 bg-transparent">
            <AskCard
              query={query}
              onQueryChange={setQuery}
              onSearch={() => handleAsk()}
              placeholder="Ask a follow-up question..."
              showSuggestions={false}
            />
          </div>
        )}

        {/* Continue Button - show at bottom right when clicked */}
        {hasClickedContinue && (
          <div className="mt-4 flex justify-center">
            <button
              onClick={handleContinue}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-3xl bg-stone-700 hover:bg-stone-800 text-white transition-all duration-200 text-sm font-medium hover:opacity-90 hover:scale-105"
            >
                Next
              <FiArrowRight size={15} />
            </button>
          </div>
        )}
      </div>

      {/* Personalization Modal */}
      {showPersonalization && (
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className="bg-white rounded-2xl p-8 max-w-md mx-4 relative"
          >
            {/* Close button */}
            <button
              onClick={() => setShowPersonalization(false)}
              className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-600 transition-colors"
            >
              <FiX size={20} />
            </button>

            {/* Avatar Upload Section */}
            <div className="text-center">
              <h2 className="text-2xl font-medium text-stone-800 mb-2">Personalize Your Dupe</h2>
              <p className="text-stone-600 mb-8 text-sm">Upload a profile photo to make your Dupe uniquely yours</p>
              
              {/* Avatar Display */}
              <div className="mb-6 flex justify-center">
                <div className="relative">
                  <div 
                    className="w-24 h-24 rounded-full overflow-hidden bg-stone-100 border-4 flex items-center justify-center"
                    style={{ borderColor: '#62add1' }}
                  >
                    {profile?.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FiUser size={32} className="text-stone-400" />
                    )}
                  </div>
                  
                  {/* Upload button */}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="absolute -bottom-1 -right-1 w-8 h-8 text-white rounded-full transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                    style={{ 
                      backgroundColor: '#62add1'
                    }}
                    onMouseEnter={(e) => e.target.style.backgroundColor = '#5599c7'}
                    onMouseLeave={(e) => e.target.style.backgroundColor = '#62add1'}
                    title="Upload photo"
                  >
                    <FiCamera size={16} />
                  </button>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Upload status */}
              {uploading && (
                <div className="flex items-center justify-center gap-2 mb-4" style={{ color: '#62add1' }}>
                  <div 
                    className="w-4 h-4 border-2 rounded-full animate-spin"
                    style={{ 
                      borderColor: '#62add1',
                      borderTopColor: 'transparent'
                    }}
                  ></div>
                  <span className="text-sm">Uploading...</span>
                </div>
              )}

              {/* Actions */}
              <div className="space-y-3 flex flex-col items-center">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="px-8 py-2 bg-stone-700 hover:bg-stone-800 text-white rounded-3xl transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            
                >
                  {profile?.avatar_url ? 'Change Photo' : 'Upload Photo'}
                </button>
                
                <button
                  onClick={handleSkipPersonalization}
                  disabled={uploading}
                  className="text-stone-500 hover:text-stone-700 text-sm transition-colors disabled:opacity-50"
                >
                  Skip for now
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
