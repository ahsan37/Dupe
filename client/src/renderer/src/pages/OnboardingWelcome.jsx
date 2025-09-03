import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { motion } from 'framer-motion'
import { FiArrowRight } from 'react-icons/fi'
import { SiGmail, SiNotion, SiGoogledrive, SiSlack, SiGithub, SiAtlassian } from 'react-icons/si'

const DupeNetworkViz = ({ userName }) => {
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

  // Smooth rotation animation - slowed down
  useEffect(() => {
    const tick = () => {
      setRotation((prev) => (prev + 0.15) % 360) // reduced from 0.3 to 0.15
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  const centerX = containerSize.width / 2
  const centerY = containerSize.height / 2

  // Responsive sizing
  const ringRadius = Math.max(140, Math.min(containerSize.width, containerSize.height) * 0.28)
  const maxPossible = Math.min(centerX, centerY) - 24
  const outerRingRadius = Math.min(ringRadius * 1.35, maxPossible)
  const userSize = Math.max(100, ringRadius * 0.6)
  const iconSize = 42
  const dupeSize = 36

  const providers = [
    { key: 'gmail', Icon: SiGmail, color: '#44403c', baseAngle: 0 },
    { key: 'notion', Icon: SiNotion, color: '#44403c', baseAngle: 60 },
    { key: 'drive', Icon: SiGoogledrive, color: '#44403c', baseAngle: 120 },
    { key: 'slack', Icon: SiSlack, color: '#44403c', baseAngle: 180 },
    { key: 'github', Icon: SiGithub, color: '#44403c', baseAngle: 240 },
    { key: 'atlassian', Icon: SiAtlassian, color: '#44403c', baseAngle: 300 },
  ]



  const getPos = (r, angleDeg, size) => {
    const rad = (angleDeg * Math.PI) / 180
    const x = centerX + r * Math.cos(rad) - size / 2
    const y = centerY + r * Math.sin(rad) - size / 2
    return { left: x, top: y }
  }

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden">
      {/* Background Grid */}
      <div className="absolute inset-0 opacity-10">
        <svg width="100%" height="100%">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#62add1" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      {/* Orbit rings */}
      <svg className="absolute inset-0 z-15 pointer-events-none" width="100%" height="100%">
        <circle cx={centerX || 0} cy={centerY || 0} r={ringRadius} fill="none" stroke="rgba(98, 173, 209, 0.25)" strokeWidth="2" />
        {/* {outerRingRadius > ringRadius && (
          <circle cx={centerX || 0} cy={centerY || 0} r={outerRingRadius} fill="none" stroke="rgba(98, 173, 209, 0.15)" strokeWidth="2" />
        )} */}
      </svg>

      {/* Provider icons on inner ring - slowed down */}
      {providers.map(({ key, Icon, color, baseAngle }) => {
        const { left, top } = getPos(ringRadius, baseAngle + rotation * 0.6, iconSize) // reduced from 1 to 0.6
        return (
          <div
            key={key}
            className="absolute z-20 rounded-full border shadow-sm flex items-center justify-center bg-white"
            style={{
              left,
              top,
              width: iconSize,
              height: iconSize,
              borderColor: 'rgba(98, 173, 209, 0.25)'
            }}
          >
            <Icon size={22} color={color} />
          </div>
        )
      })}



      {/* Center user circle with black core, white border, and blue glow */}
      <div
        className="absolute z-30 rounded-full bg-stone-700"
        style={{
          left: centerX,
          top: centerY,
          width: userSize,
          height: userSize,
          transform: 'translate(-50%, -50%)',
          border: '3px solid white',
          boxShadow: '0 0 20px rgba(98, 173, 209, 0.6), 0 0 40px rgba(98, 173, 209, 0.4), 0 0 60px rgba(98, 173, 209, 0.2)',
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

      {/* Gentle pulsing aura around user */}
      <motion.div
        className="absolute z-10 rounded-full"
        style={{
          left: centerX,
          top: centerY,
          width: userSize * 1.6,
          height: userSize * 1.6,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle, rgba(98, 173, 209, 0.10) 0%, transparent 70%)',
        }}
        animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.15, 0.3] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />

    </div>
  )
}

export default function OnboardingWelcome() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [selectedGoals, setSelectedGoals] = useState([])

  // Check if user completed the founder QA flow
  useEffect(() => {
    const founderQAComplete = sessionStorage.getItem('onboarding-founder-qa-complete')
    if (!founderQAComplete) {
      navigate('/onboarding-founder-qa', { replace: true })
    }
  }, [navigate])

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





  const handleContinue = () => {
    sessionStorage.setItem('onboarding-goals', JSON.stringify(selectedGoals))
    sessionStorage.setItem('onboarding-welcome-complete', 'true')
    navigate('/onboarding-integrations')
  }

  return (
    <div 
      className="h-screen flex overflow-hidden"
      style={{
        background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.9) 70%, rgba(98, 173, 209, 0.1) 100%)`
      }}
    >
      {/* Left Side - Content */}
      <div className="flex-1 flex flex-col justify-center px-15 py-8 max-w-2xl ml-10">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
        >
          {/* Header */}
          <div className="mb-12">
            <h1 className="text-4xl font-light tracking-tight mb-6 leading-tight">
              <span className="text-stone-700">Welcome to Dupe, </span>
              <span style={{ color: '#62add1' }}>{getFirstName()}</span>
            </h1>
            <p className="text-xl text-stone-600 font-light leading-relaxed">
              Your AI duplicate that learns from your work and scales your expertise across teams.
            </p>
          </div>

          {/* Steps */}
          <div className="mb-12 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="flex items-start gap-4"
            >
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-stone-700 text-white flex items-center justify-center text-sm font-medium">
                1
              </div>
              <div>
                <h3 className="text-lg font-medium text-stone-700 mb-2">Connect your tools</h3>
                <p className="text-stone-600">Link email, docs, and chat so Dupe can learn from your work.</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.6 }}
              className="flex items-start gap-4"
            >
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-stone-700 text-white flex items-center justify-center text-sm font-medium">
                2
              </div>
              <div>
                <h3 className="text-lg font-medium text-stone-700 mb-2">Review your knowledge</h3>
                <p className="text-stone-600">See how Dupe organizes your content into knowledge areas.</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.6 }}
              className="flex items-start gap-4"
            >
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-stone-700 text-white flex items-center justify-center text-sm font-medium">
                3
              </div>
              <div>
                <h3 className="text-lg font-medium text-stone-700 mb-2">Start asking & sharing</h3>
                <p className="text-stone-600">Query your Dupe and share it with teammates to save time.</p>
              </div>
            </motion.div>
          </div>

        
          {/* Continue Button */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.0, duration: 0.6 }}
          >
            <button
              onClick={handleContinue}
              className="inline-flex items-center gap-3 px-4 py-2 bg-stone-700 hover:bg-stone-800 text-white rounded-3xl transition-all duration-200 text-lg font-medium hover:shadow-lg hover:scale-105"
            >
              Continue
              <FiArrowRight size={20} />
            </button>
          </motion.div>
        </motion.div>
      </div>

      {/* Right Side - Animated Visualization */}
      <div className="flex-1 relative">
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="h-full"
        >
          <DupeNetworkViz userName={getFirstName()} />
        </motion.div>
      </div>
    </div>
  )
}
