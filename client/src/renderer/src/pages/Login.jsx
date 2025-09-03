import { useAuth } from '../hooks/useAuth'
import { Navigate } from 'react-router-dom'
import { useEffect, useState, useRef } from 'react'
import { motion } from 'framer-motion'
import CustomAuth from '../components/CustomAuth'

const AuthNetworkViz = () => {
  const containerRef = useRef(null)
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 })
  const [rotation, setRotation] = useState(0) // degrees
  const rafRef = useRef(0)

  // Measure container size and keep it updated
  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      setContainerSize({ width: rect.width, height: rect.height })
    }
    updateSize()

    const ro = new ResizeObserver(updateSize)
    if (containerRef.current) ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  // Smooth rotation animation for Y-axis effect
  useEffect(() => {
    const tick = () => {
      setRotation((prev) => (prev + 0.2) % 360)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  const centerX = containerSize.width / 2
  const centerY = containerSize.height / 2

  // Responsive sizing - made much bigger
  const ringRadius = Math.max(300, Math.min(containerSize.width, containerSize.height) * 0.6)
  const userSize = Math.max(250, ringRadius * 0.7)



  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden">


      {/* Center user circle with Y-axis rotation and enhanced glow */}
      <div 
        className="absolute z-30 flex items-center justify-center"
        style={{
          left: centerX,
          top: centerY,
          transform: `translate(-50%, -50%) rotateY(${rotation}deg)`,
          transformStyle: 'preserve-3d'
        }}
      >
        <motion.div
          className="rounded-full bg-stone-700"
          style={{
            width: userSize,
            height: userSize,
            border: '3px solid white',
            boxShadow: '0 0 25px rgba(98, 173, 209, 0.7), 0 0 50px rgba(98, 173, 209, 0.4), 0 0 75px rgba(98, 173, 209, 0.2)',
          }}
          animate={{ 
            scale: [1, 1.03, 1],
            boxShadow: [
              '0 0 25px rgba(98, 173, 209, 0.7), 0 0 50px rgba(98, 173, 209, 0.4), 0 0 75px rgba(98, 173, 209, 0.2)',
              '0 0 30px rgba(98, 173, 209, 0.8), 0 0 60px rgba(98, 173, 209, 0.5), 0 0 90px rgba(98, 173, 209, 0.3)',
              '0 0 25px rgba(98, 173, 209, 0.7), 0 0 50px rgba(98, 173, 209, 0.4), 0 0 75px rgba(98, 173, 209, 0.2)'
            ]
          }}
          transition={{ 
            duration: 4, 
            repeat: Infinity, 
            ease: 'easeInOut' 
          }}
        />
      </div>

      {/* Gentle pulsing aura */}
      <motion.div
        className="absolute z-10 rounded-full"
        style={{
          left: centerX - (userSize * 1.8) / 2,
          top: centerY - (userSize * 1.8) / 2,
          width: userSize * 1.8,
          height: userSize * 1.8,
          background: 'radial-gradient(circle, rgba(98, 173, 209, 0.12) 0%, transparent 70%)',
        }}
        animate={{ 
          scale: [1, 1.15, 1], 
          opacity: [0.3, 0.1, 0.3] 
        }}
        transition={{ 
          duration: 5, 
          repeat: Infinity, 
          ease: 'easeInOut' 
        }}
      />
    </div>
  )
}

export default function Login() {
  const { session } = useAuth()
  const [isNewSignup, setIsNewSignup] = useState(false)

  useEffect(() => {
    // Check if this is a new signup from the localStorage flag
    const hasSignupFlag = localStorage.getItem('dupe_new_signup') === 'true'
    setIsNewSignup(hasSignupFlag)

    // Clear the flag once we've checked it
    if (hasSignupFlag) {
      localStorage.removeItem('dupe_new_signup')
    }
  }, [session])

  if (session) {
    // Route new signups to founder QA page, existing users to search
    if (isNewSignup) {
      return <Navigate to="/onboarding-founder-qa" replace />
    } else {
      return <Navigate to="/ask" replace />
    }
  }

  return (
    <div 
      className="h-screen flex overflow-hidden relative"
      style={{
        background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.95) 50%, rgba(249, 247, 240, 0.85) 100%)`
      }}
    >
      {/* Background Dots for entire screen */}
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <svg width="100%" height="100%">
          <defs>
            <pattern id="mainDots" width="30" height="30" patternUnits="userSpaceOnUse">
              <circle cx="15" cy="15" r="1.5" fill="#44403c" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mainDots)" />
        </svg>
      </div>
      {/* Left Side - Animated Network Visualization */}
      <div className="flex-1 relative flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1, ease: 'easeOut' }}
          className="w-full h-full max-w-lg"
        >
          <AuthNetworkViz />
        </motion.div>

      </div>

      {/* Right Side - Auth Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1, ease: 'easeOut', delay: 0.2 }}
          className="w-full max-w-md"
        >
          <CustomAuth />
        </motion.div>
      </div>
    </div>
  )
}
