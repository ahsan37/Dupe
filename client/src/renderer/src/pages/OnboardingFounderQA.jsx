import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { FiArrowRight } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'




// Centered typing text for the first question, then hands off to bubble
const CenteredQuestionTyping = ({ text, onComplete }) => {
  const [displayedText, setDisplayedText] = useState('')
  const [isTyping, setIsTyping] = useState(false) // Start with false to show cursor first
  const [showCursor, setShowCursor] = useState(true) // Show cursor initially
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    let index = 0
    let intervalId
    let timeoutId
    let startTypingTimer

    startTypingTimer = setTimeout(() => {
      setIsTyping(true)
      
      if (text === "Hey! What's Dupe?") {
        // First type "So..."
        intervalId = setInterval(() => {
          if (index <= 4) { // "So..." is 3 characters
            setDisplayedText(text.slice(0, index))
            index++
          } else {
            clearInterval(intervalId)
            // Wait a bit, then type the rest
            timeoutId = setTimeout(() => {
              intervalId = setInterval(() => {
                if (index <= text.length) {
                  setDisplayedText(text.slice(0, index))
                  index++
                } else {
                  setIsTyping(false)
                  setShowCursor(false)
                  clearInterval(intervalId)
                  // Longer pause before handing off to the bubble
                  timeoutId = setTimeout(() => {
                    onCompleteRef.current?.()
                  }, 1200)
                }
              }, 80) // Slowed down from 50ms to 80ms
            }, 1000) // Wait 1000ms after "So..."
          }
        }, 80) // Slowed down from 50ms to 80ms
      } else {
        // Normal typing behavior for other questions
        intervalId = setInterval(() => {
          if (index <= text.length) {
            setDisplayedText(text.slice(0, index))
            index++
          } else {
            setIsTyping(false)
            setShowCursor(false)
            clearInterval(intervalId)
            // Longer pause before handing off to the bubble
            timeoutId = setTimeout(() => {
              onCompleteRef.current?.()
            }, 1200)
          }
        }, 60) // Slowed down from 30ms to 60ms
      }
    }, 2000) // Wait 2 seconds before starting to type

    return () => {
      clearTimeout(startTypingTimer)
      clearInterval(intervalId)
      clearTimeout(timeoutId)
    }
  }, [text])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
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
}

// Founder message component
const FounderMessage = ({ avatar, name, message, delay = 0, onComplete }) => {
  const [isVisible, setIsVisible] = useState(false)
  const [displayedText, setDisplayedText] = useState('')
  const [isTyping, setIsTyping] = useState(false)

  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    let visibilityTimer
    let startTypingTimer
    let typingInterval

    visibilityTimer = setTimeout(() => {
      setIsVisible(true)
      setIsTyping(true)

      startTypingTimer = setTimeout(() => {
        let currentIndex = 0
        typingInterval = setInterval(() => {
          if (currentIndex <= message.length) {
            setDisplayedText(message.slice(0, currentIndex))
            currentIndex++
          } else {
            clearInterval(typingInterval)
            setIsTyping(false)
            setTimeout(() => onCompleteRef.current?.(), 800)
          }
        }, 50) // Slowed down from 30ms to 50ms
      }, 800)
    }, delay)

    return () => {
      clearTimeout(visibilityTimer)
      clearTimeout(startTypingTimer)
      clearInterval(typingInterval)
    }
  }, [message, delay])

  if (!isVisible) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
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
}

// Question component with user avatar
const Question = ({ text, delay = 0, onComplete, shouldType = false, showTypingIndicator = false }) => {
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

    let typingInterval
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
      let index = 0
      typingInterval = setInterval(() => {
        if (index <= text.length) {
          setDisplayedText(text.slice(0, index))
          index++
        } else {
          clearInterval(typingInterval)
          setIsTyping(false)
          if (!completedRef.current) {
            completedRef.current = true
            setTimeout(() => onCompleteRef.current?.(), 300)
          }
        }
      }, 30)
    } else {
      if (!completedRef.current) {
        completedRef.current = true
        setTimeout(() => onCompleteRef.current?.(), 400)
      }
    }

    return () => {
      clearInterval(typingInterval)
      clearTimeout(typingTimer)
    }
  }, [isVisible, shouldType, showTypingIndicator, text])

  if (!isVisible) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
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
}

export default function OnboardingFounderQA() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [currentStep, setCurrentStep] = useState(0)
  const [showContinue, setShowContinue] = useState(false)
  const [introPhase, setIntroPhase] = useState('typingQuestion') // typingQuestion -> chat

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
      answer: `Hi ${getFirstName()}! It's like having another version of you at work, one that never forgets, never gets tired of explaining, and is always ready to share what you know.`,
      founder: "Ahsan Dupe",
      avatar: ahsanAvatar
    },
    {
      question: "How do I make one?",
      answer: "Start by giving your Dupe something to learn, we recommend connecting your email but you can also just upload any documents. Then share your dupe with your colleagues and head to the beach!",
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
      {/* Chat Container */}
      <div className={`flex-1 flex justify-center items-center px-8 py-8 overflow-hidden`}>
        <div className="w-full max-w-xl flex flex-col">
          {/* Centered Intro Area */}
          {introPhase !== 'chat' && (
            <div className="flex items-center justify-center">
              <CenteredQuestionTyping 
                text={qaFlow[0].question}
                onComplete={() => {
                  // Move to chat and show first question bubble only.
                  // The bubble's onComplete will trigger the first answer.
                  setIntroPhase('chat')
                  setCurrentStep(1)
                }}
              />
            </div>
          )}

          {/* Chat Messages Area */}
          {introPhase === 'chat' && (
            <div className="overflow-y-auto space-y-4" style={{ scrollbarGutter: 'stable' }}>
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
