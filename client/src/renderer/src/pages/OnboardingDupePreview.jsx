import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { FiArrowRight, FiUser, FiCamera, FiX, FiChevronDown, FiChevronRight, FiChevronUp } from 'react-icons/fi'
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
    title: 'Energy Trading and Financial Transactions Management',
    description: 'The focus is on regulatory and financial issues in energy trading, including support for the Feinstein Amendment to address regulatory gaps in electronic trading of energy and metals futures. Key discussions involve managing in-the-money and terminated positions with counterparties, particularly in gas and power markets, and the need for data validation and prioritization of counterparties for settlement. Additional topics include outstanding trades with Deutsche Bank, futures positions, and membership transfers within exchanges.',
    itemCount: 64,
    color: '#62add1'
  },
  {
    id: 'budget-variance',
    title: 'Gas and Financial Contract Management Expertise',
    description: 'Financial contract management and termination discussions, confirmation reviews with capital markets associate Mark Quaglia, and internal contract review processes are key topics. Additional subjects include personal scheduling conflicts, such as a doctors appointment, and training sessions on bankruptcy for the gas and power commercial group. Networking and job interview skills, as well as commercial handling of company departures, are also addressed.',
    itemCount: 34,
    color: '#f59e0b'
  },
  {
    id: 'cash-flow',
    title: 'Corporate Contract Termination and ISDA Management',
    description: 'This focuses on the management of corporate contract terminations, including ISDA agreements, with attention to termination processes, status updates, and documentation accuracy. It covers entities like Citibank and explores issues such as termination timing and implications, particularly in the context of bankruptcy.',
    itemCount: 42,
    color: '#10b981'
  },
  {
    id: 'unit-economics',
    title: 'Utility Company Demand Letter Management',
    description: 'Demand letters are being prepared and sent to address non-payment issues for various commodities and financial book counterparties, with a focus on collecting outstanding invoices or moving defaulting parties to terminated status. Coordination with key personnel, such as Brian Russo and Sara Shackleton, is ongoing to ensure all commodities are covered and default interest payments are pursued. Specific cases, like Nevada Power Company, are under review to verify payment status and address discrepancies.',
    itemCount: 15,
    color: '#8b5cf6'
  },
  {
    id: 'executive-reporting',
    title: 'Restructuring and Financial Challenges',
    description: 'Undergoing significant management restructuring following Ken Lays resignation, with Stephen Cooper appointed as interim CEO to lead the companys reorganization efforts. The company is also transitioning its stock to Over-the-Counter trading under the symbol ENRNQ after being delisted from the NYSE. Additionally, Enron is addressing IRS qualification requirements for employee plans and is the subject of a Texas Bar CLE course examining legal issues related to its collapse.',
    itemCount: 10,
    color: '#ef4444'
  },
  {
    id: 'compliance-audit',
    title: 'Financial Trade Settlement and Methodology',
    description: 'Settlement processes for financial trades involving entities like U.S. Brick and Goldman Sachs are being addressed, with specific focus on calculating settlement amounts and confirming trade details. Key activities include drafting follow-up letters, verifying live financial deals, and coordinating intercompany trade settlements, with contact points established for involved parties.',
    itemCount: 14,
    color: '#06b6d4'
  }
]

// Fallback question suggestions if no generated questions available
const FALLBACK_QUESTIONS = [
  "How did you prioritize counterparties for settlement in the EGM liquidation process, especially for in-the-money positions with terminated financial masters?",
  "What steps do you follow to internally approve the auction process for financial trading contracts, and how do you coordinate with the creditors' committee and bankruptcy lawyers?",
  "How do you coordinate the verification of live financial deals with entities like Goldman Sachs to ensure accurate settlement amounts?",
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
  const [expandedAreas, setExpandedAreas] = useState({})
  
  // Combined conversational summary of KBs
  const combinedSummary = useMemo(() => {
    if (areasLoading || !areasOfFocus || areasOfFocus.length === 0) return ''
    const total = areasOfFocus.length
    const sorted = [...areasOfFocus].sort((a, b) => (b.itemCount || 0) - (a.itemCount || 0))
    const top = sorted.slice(0, 3).map((a) => a.title)
    const formatList = (arr) => {
      if (arr.length === 1) return arr[0]
      if (arr.length === 2) return `${arr[0]} and ${arr[1]}`
      return `${arr[0]}, ${arr[1]}, and ${arr[2]}`
    }
    const examples = formatList(top)
    return `I grouped your work into ${total} knowledge bases — like ${examples}. I can help you explore them, answer follow-ups, and connect the dots.`
  }, [areasLoading, areasOfFocus])
  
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
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  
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
            Here's what your Dupe learned about you:
          </p>
          {!areasLoading && combinedSummary && (
           <p className="text-stone-600 text-base font-light leading-relaxed mt-2 italic">
           &ldquo;{combinedSummary}&rdquo;
         </p>
         
          )}
        </div>

        {/* Areas of Focus */}
        <div className="flex-1 flex flex-col">
          {/* <h2 className="text-lg font-medium text-stone-700 mb-4">General areas you're knowledgeable about:</h2> */}
          
          {/* Fixed height scrollable container */}
          <div className="flex-1 overflow-y-auto pb-28">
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
                    className="py-2 -ml-1"
                  >
                    <button
                      onClick={() => setExpandedAreas((prev) => ({ ...prev, [area.id]: !prev[area.id] }))}
                      aria-expanded={!!expandedAreas[area.id]}
                      aria-label={expandedAreas[area.id] ? 'Collapse summary' : 'Expand summary'}
                      className="w-full text-left flex items-start group"
                    >
                      <div className="flex-shrink-0 text-stone-800 group-hover:text-stone-800 mt-1">
                        {expandedAreas[area.id] ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
                      </div>
                      <div className="ml-1">
                        <h3 className="text-md font-medium text-stone-700">{area.title}</h3>
                        {expandedAreas[area.id] && (
                          <p className="text-sm text-stone-600 mt-1">{area.description}</p>
                        )}
                      </div>
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom actions pinned */}
        {!hasClickedContinue && (
          <div className="absolute left-8 right-8 bottom-8">
            <div className="mb-3 flex items-center justify-center">
              <p className="text-sm font-medium text-stone-600 ">
                Something off? No worries, you can edit this later!
              </p>
            </div>

            {!personalizationComplete ? (
              <button
                onClick={handleContinue}
                className="w-full inline-flex items-center justify-center gap-2 px-2 py-3 bg-stone-700 text-white hover:bg-stone-800 rounded-3xl transition-all duration-200 text-base font-medium"
              >
                Personalize Dupe
              </button>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={handlePersonalizeDupe}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 border-2 border-stone-700 hover:bg-stone-800 hover:text-white rounded-3xl transition-all duration-200 text-base font-medium"
                >
                  Personalize Dupe
                </button>

                <button
                  onClick={handleTalkToDupe}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3.5 bg-stone-700 hover:bg-stone-800 text-white rounded-3xl transition-all duration-200 text-base font-medium"
                >
                  Talk to your Dupe
                  <FiArrowRight size={16} />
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
          <div className="flex items-center justify-center gap-6 mb-4 mt-1">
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

        {/* Suggested Questions - Show at top when no messages */}
        {messages.length === 0 && (
          <div className="mb-6 flex justify-center flex-1">
            <div className="w-full max-w-2xl flex flex-col">
              <h3 className="text-sm font-medium text-stone-700 mb-3">Try suggested questions like:</h3>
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

        {/* Suggested Questions Dropdown - Show at bottom when there are messages */}
        {messages.length > 0 && (
          <div className="mt-4 flex justify-center">
            <div className="w-full max-w-2xl">
              {/* Dropdown Toggle Button */}
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full flex items-center justify-center gap-2 p-3 bg-white/20 hover:bg-white/30 border border-stone-200/50 rounded-3xl transition-all duration-200 text-sm font-medium text-stone-700 hover:text-stone-900"
              >
                <span>Try other suggested questions like:</span>
                {isDropdownOpen ? (
                  <FiChevronUp size={16} />
                ) : (
                  <FiChevronDown size={16} />
                )}
              </button>

              {/* Dropdown Content */}
              {isDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -10, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto' }}
                  exit={{ opacity: 0, y: -10, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mt-2 border border-stone-200/50 rounded-3xl bg-white/10 backdrop-blur-sm overflow-hidden"
                >
                  <div className="p-2 space-y-1">
                    {suggestedQuestions.map((question, index) => (
                      <motion.button
                        key={`dropdown-${index}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05, duration: 0.2 }}
                        onClick={() => {
                          handleQuestionClick(question)
                          setIsDropdownOpen(false) // Close dropdown after selection
                        }}
                        disabled={isStreaming}
                        className="w-full text-left p-3 hover:bg-white/30 hover:border-stone-300 rounded-3xl border border-transparent transition-all duration-200 text-sm text-stone-700 hover:text-stone-900 disabled:opacity-50 cursor-pointer"
                      >
                        {question}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}
            </div>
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
