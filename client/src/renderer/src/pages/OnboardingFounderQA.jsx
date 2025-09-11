import { useState, useEffect, useCallback, useRef, memo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { FiArrowRight } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'




// Centered typing text for the first question, then hands off to bubble
const CenteredQuestionTyping = memo(({ text, onComplete }) => {
  const [displayedText, setDisplayedText] = useState('')
  const [isTyping, setIsTyping] = useState(false) // Start with false to show cursor first
  const [showCursor, setShowCursor] = useState(true) // Show cursor initially
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  const startDelayMs = 2000
  const baseCharMs = 60
  const longPauseMs = 1200

  useEffect(() => {
    let rafId
    let startTimeoutId
    let pauseTimeoutId
    let completeTimeoutId
    let startTime
    let currentIndex = 0
    let isPaused = false
    let hasPaused = false  

    const typeWithRaf = (charDelayMs, pauseAfterIndex = -1, pauseDuration = 0) => {
      const step = (ts) => {
        if (!startTime) startTime = ts
        if (isPaused) return
    
        const elapsed = ts - startTime
        const nextIndex = Math.floor(elapsed / charDelayMs)
    
        if (nextIndex !== currentIndex) {
          currentIndex = Math.min(nextIndex, text.length)
          setDisplayedText(text.slice(0, currentIndex))
    
          if (pauseAfterIndex > -1 && currentIndex >= pauseAfterIndex && !hasPaused) {
            hasPaused = true
            isPaused = true
            pauseTimeoutId = setTimeout(() => {
              isPaused = false
              startTime = performance.now() - currentIndex * charDelayMs
              rafId = requestAnimationFrame(step)
            }, pauseDuration)
            return
          }
        }
    
        if (currentIndex < text.length) {
          rafId = requestAnimationFrame(step)
        } else {
          setIsTyping(false)
          setShowCursor(false)
          completeTimeoutId = setTimeout(() => onCompleteRef.current?.(), longPauseMs)
        }
      }
      rafId = requestAnimationFrame(step)
    }
    

    startTimeoutId = setTimeout(() => {
      setIsTyping(true)
      startTime = undefined
      currentIndex = 0
  
      if (text === "Hey! What's Dupe?") {
        typeWithRaf(baseCharMs, 4, 1000) // pause after "Hey!"
      } else {
        typeWithRaf(baseCharMs)
      }
    }, startDelayMs)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      clearTimeout(startTimeoutId)
      clearTimeout(pauseTimeoutId)
      clearTimeout(completeTimeoutId)
    }
  }, [text, baseCharMs, longPauseMs])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ type: 'tween', duration: 0.6, ease: 'easeOut' }}
      className="max-w-lg text-center px-6"
    >
      <p className="text-2xl text-stone-700 font-medium leading-relaxed">
        {displayedText}
        {(isTyping || showCursor) && (
          <motion.span
            animate={{ opacity: [1, 0] }}
            transition={{ duration: 0.8, repeat: Infinity }}
            className="inline-block w-0.5 h-6 bg-stone-500 align-middle ml-1"
          />
        )}
      </p>
    </motion.div>
  )
})

// Founder message component
const FounderMessage = memo(({ avatar, name, message, delay = 0, onComplete }) => {
  const [isVisible, setIsVisible] = useState(false)
  const [displayedText, setDisplayedText] = useState('')
  const [isTyping, setIsTyping] = useState(false)

  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    let visibilityTimer
    let startTypingTimer
    let rafId
    let startTime
    let currentIndex = 0

    visibilityTimer = setTimeout(() => {
      setIsVisible(true)
      setIsTyping(true)

      startTypingTimer = setTimeout(() => {
        const charDelayMs = 25
        const step = (ts) => {
          if (!startTime) startTime = ts
          const elapsed = ts - startTime
          const nextIndex = Math.floor(elapsed / charDelayMs)
          if (nextIndex !== currentIndex) {
            currentIndex = Math.min(nextIndex, message.length)
            setDisplayedText(message.slice(0, currentIndex))
          }
          if (currentIndex < message.length) {
            rafId = requestAnimationFrame(step)
          } else {
            setIsTyping(false)
            setTimeout(() => onCompleteRef.current?.(), 800)
          }
        }
        rafId = requestAnimationFrame(step)
      }, 800)
    }, delay)

    return () => {
      clearTimeout(visibilityTimer)
      clearTimeout(startTypingTimer)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [message, delay])

  if (!isVisible) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'tween', duration: 0.4, ease: 'easeOut' }}
      className="flex items-end gap-3 mb-6"
    >
      {/* Avatar with blue circle - positioned at bottom left */}
      <div className="relative flex-shrink-0">
        <div 
          className="w-8 h-8 rounded-full border-2 overflow-hidden shadow-sm"
          style={{ borderColor: '#62add1' }}
        >
          <img 
            src={avatar} 
            alt={name}
            className="w-full h-full object-cover"
          />
        </div>
      </div>
      
      {/* Message */}
      <div className="flex-1 max-w-md">
        <div className="mb-1">
          <span className="text-xs font-medium text-stone-700">{name}: Co-founder</span>
        </div>
        <div className="bg-white rounded-xl px-3 py-2 shadow-sm border border-stone-200">
          <p className="text-sm text-stone-700 leading-relaxed">
            {displayedText}
            {isTyping && (
              <motion.span
                animate={{ opacity: [1, 0] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className="inline-block w-0.5 h-4 bg-stone-400 ml-1"
              />
            )}
          </p>
        </div>
      </div>
    </motion.div>
  )
})

// Question component with user avatar
const Question = memo(({ text, delay = 0, onComplete, shouldType = false, showTypingIndicator = false }) => {
  const [isVisible, setIsVisible] = useState(false)
  const [displayedText, setDisplayedText] = useState(shouldType ? '' : text)
  const [isTyping, setIsTyping] = useState(shouldType)
  const [showTyping, setShowTyping] = useState(showTypingIndicator)
  const completedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    const t = setTimeout(() => setIsVisible(true), delay)
    return () => clearTimeout(t)
  }, [delay])

  useEffect(() => {
    if (!isVisible) return

    let rafId
    let startTime
    let currentIndex = 0
    let typingTimer

    if (showTypingIndicator) {
      // Show typing indicator first, then display full text
      typingTimer = setTimeout(() => {
        setShowTyping(false)
        setDisplayedText(text)
        if (!completedRef.current) {
          completedRef.current = true
          setTimeout(() => onCompleteRef.current?.(), 400)
        }
      }, 1200) // Show typing indicator for 1.2 seconds
    } else if (shouldType) {
      setIsTyping(true)
      const charDelayMs = 30
      const step = (ts) => {
        if (!startTime) startTime = ts
        const elapsed = ts - startTime
        const nextIndex = Math.floor(elapsed / charDelayMs)
        if (nextIndex !== currentIndex) {
          currentIndex = Math.min(nextIndex, text.length)
          setDisplayedText(text.slice(0, currentIndex))
        }
        if (currentIndex < text.length) {
          rafId = requestAnimationFrame(step)
        } else {
          setIsTyping(false)
          if (!completedRef.current) {
            completedRef.current = true
            setTimeout(() => onCompleteRef.current?.(), 300)
          }
        }
      }
      rafId = requestAnimationFrame(step)
    } else {
      if (!completedRef.current) {
        completedRef.current = true
        setTimeout(() => onCompleteRef.current?.(), 400)
      }
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      clearTimeout(typingTimer)
    }
  }, [isVisible, shouldType, showTypingIndicator, text])

  if (!isVisible) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'tween', duration: 0.4, ease: 'easeOut' }}
      className="flex items-end gap-3 mb-6 justify-end"
    >
      {/* Message */}
      <div className="flex-1 flex flex-col items-end max-w-md">
        <div className="mb-1 mr-1">
          <span className="text-xs font-medium text-stone-500">You</span>
        </div>
        <div 
          className={`${showTyping ? 'bg-stone-100 rounded-xl px-3 py-2' : 'rounded-xl px-3 py-2 shadow-sm text-white'}`}
          style={showTyping ? {} : { backgroundColor: '#62add1' }}
        >
          {showTyping ? (
            <div className="flex items-center gap-1 justify-center">
              <motion.div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: '#62add1' }}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: 0 }}
              />
              <motion.div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: '#62add1' }}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: 0.2 }}
              />
              <motion.div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: '#62add1' }}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: 0.4 }}
              />
            </div>
          ) : (
            <p className="text-sm leading-relaxed">
              {displayedText}
              {isTyping && (
                <motion.span
                  animate={{ opacity: [1, 0] }}
                  transition={{ duration: 0.8, repeat: Infinity }}
                  className="inline-block w-0.5 h-4 bg-white ml-1"
                />
              )}
            </p>
          )}
        </div>
      </div>

      {/* User Avatar - positioned at bottom right */}
      <div className="relative flex-shrink-0">
        <div 
          className="w-8 h-8 rounded-full border-2 border-stone-700"
        >
        </div>
      </div>
    </motion.div>
  )
})

export default function OnboardingFounderQA() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [currentStep, setCurrentStep] = useState(0)
  const [showContinue, setShowContinue] = useState(false)
  const [introPhase, setIntroPhase] = useState('typingQuestion') // typingQuestion -> chat
  const chatRef = useRef(null)

  // Gentle auto-scroll to keep latest message in view
  useEffect(() => {
    if (introPhase !== 'chat') return
    const el = chatRef.current
    if (!el) return
    
    // Only scroll if we're near the bottom to avoid jarring jumps
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100
    if (isNearBottom) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }, [currentStep, introPhase])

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

  // Stabilized callbacks to prevent child effect restarts
  const handleQ1Done = useCallback(() => setCurrentStep(2), [])
  const handleA1Done = useCallback(() => setCurrentStep(3), [])
  const handleQ2Done = useCallback(() => setCurrentStep(4), [])
  const handleA2Done = useCallback(() => setShowContinue(true), [])

  // Founder avatar URLs
  const ahsanAvatar = "https://gupuvhguurujhgtfnyqd.supabase.co/storage/v1/object/public/user-profile-photo/90ddc40b-adbd-47ca-89f8-5e6e7e9dc6a5/avatar-1748817708420.jpg"
  const parasAvatar = "https://gupuvhguurujhgtfnyqd.supabase.co/storage/v1/object/public/user-profile-photo/9023eebc-0475-42f2-8d40-e8fd833dfd98/avatar-1749258240867.jpg"

  const qaFlow = [
    {
      question: "Hey! What's Dupe?",
      answer: `Hi ${getFirstName()}! It's like having another version of you that never gets annoyed or tired of explaining, and is always available to answer any question on your behalf.`,
      founder: "Ahsan Dupe",
      avatar: ahsanAvatar
    },
    {
      question: "How do I make one?",
      answer: "Start by giving your Dupe something to learn from, we recommend connecting your email (it's private and secure) but you can also just upload any document. Then share your Dupe with your colleagues and head to the beach!",
      founder: "Paras Dupe",
      avatar: parasAvatar
    }
  ]



  const handleContinue = () => {
    sessionStorage.setItem('onboarding-founder-qa-complete', 'true')
    navigate('/onboarding-welcome')
  }

  return (
    <div 
      className="h-screen flex flex-col overflow-hidden"
      style={{
        background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.9) 70%, rgba(98, 173, 209, 0.1) 100%)`
      }}
    >
      {/* Chat Container - Fixed height, messages flow from top */}
      <div className="flex-1 flex justify-center px-8 py-8 overflow-hidden">
        <div className="w-full max-w-xl h-full flex flex-col">
          {/* Centered Intro Area */}
          {introPhase !== 'chat' && (
            <div className="flex items-center justify-center h-full">
              <CenteredQuestionTyping 
                text={qaFlow[0].question}
                onComplete={() => {
                  setIntroPhase('chat')
                  setCurrentStep(1)
                }}
              />
            </div>
          )}

          {/* Chat Messages Area - Start from top, fixed position */}
          {introPhase === 'chat' && (
            <div className="h-full flex flex-col mt-20">
              {/* Messages container with top padding to position first message higher */}
              <div ref={chatRef} className="flex-1 overflow-y-auto pt-16 pb-8" style={{ scrollbarGutter: 'stable' }}>
                <div className="space-y-4">
                  {/* First Question bubble (after handoff) */}
                  {currentStep >= 1 && (
                    <Question 
                      key="q1"
                      text={qaFlow[0].question}
                      delay={0}
                      shouldType={false}
                      onComplete={handleQ1Done}
                    />
                  )}

                  {/* First Answer */}
                  {currentStep >= 2 && (
                    <FounderMessage
                      key="a1"
                      avatar={qaFlow[0].avatar}
                      name={qaFlow[0].founder}
                      message={qaFlow[0].answer}
                      delay={0}
                      onComplete={handleA1Done}
                    />
                  )}

                  {/* Second Question */}
                  {currentStep >= 3 && (
                    <Question 
                      key="q2"
                      text={qaFlow[1].question}
                      delay={0}
                      showTypingIndicator={true}
                      onComplete={handleQ2Done}
                    />
                  )}

                  {/* Second Answer */}
                  {currentStep >= 4 && (
                    <FounderMessage
                      key="a2"
                      avatar={qaFlow[1].avatar}
                      name={qaFlow[1].founder}
                      message={qaFlow[1].answer}
                      delay={0}
                      onComplete={() => {
                        // small pause before showing the button
                        setTimeout(handleA2Done, 600)
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Continue Button */}
          <AnimatePresence>
            {showContinue && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.6 }}
                className="flex justify-center pt-6"
              >
                <button
                  onClick={handleContinue}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-stone-700 hover:bg-stone-800 text-white rounded-3xl transition-all duration-200 text-base font-medium hover:opacity-90 active:scale-95"
                >
                  <FiArrowRight size={18} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
