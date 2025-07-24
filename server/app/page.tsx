'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, useScroll, useTransform, MotionValue, useInView, useSpring } from 'framer-motion'
import Image from 'next/image'

const DUPE_AVATAR_URL =
  'https://gupuvhguurujhgtfnyqd.supabase.co/storage/v1/object/public/user-profile-photo/3d1d6efa-eae8-4225-a225-496a8c801cfc/avatar-1749236907151.jpg'

const USER_AVATAR_URL =
  'https://gupuvhguurujhgtfnyqd.supabase.co/storage/v1/object/public/user-profile-photo/e1e69a7b-80de-4e6e-9d20-3c39f36dfeeb/avatar-1749263600986.jpg'

interface Particle {
  id: string
  startX: number
  startY: number
  targetX: number
  targetY: number
  targetX2: number
  targetY2: number
  targetX3: number
  targetY3: number
  size: number
}

function FloatingParticle({
  particle,
  scrollYProgress
}: {
  particle: Particle
  scrollYProgress: MotionValue<number>
}) {
  const x = useTransform(
    scrollYProgress,
    [0.1, 0.3, 0.60, 0.7],
    [particle.startX, particle.targetX, particle.targetX2, particle.targetX3],
    {
      clamp: true
    }
  )
  const y = useTransform(
    scrollYProgress,
    [0.1, 0.35, 0.75, 0.7],
    [particle.startY, particle.targetY, particle.targetY2, particle.targetY3],
    {
      clamp: true
    }
  )

  const smoothX = useSpring(x, { stiffness: 150, damping: 20, mass: 0.5 })
  const smoothY = useSpring(y, { stiffness: 150, damping: 20, mass: 0.5 })

  return (
    <motion.div
      className="absolute"
      style={{
        x: smoothX,
        y: smoothY,
        willChange: 'transform'
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: Math.random() * 2 + 1, ease: 'easeInOut' }}
    >
      <motion.div
        className="rounded-full"
        style={{
          width: `${particle.size}px`,
          height: `${particle.size}px`,
          backgroundColor: '#62ADD1',
          boxShadow: `0 0 10px #62ADD1, 0 0 20px #62ADD1`
        }}
        animate={{
          x: [-20, 20, -20],
          y: [20, -20, 20],
          scale: [1, 1.25, 1]
        }}
        transition={{
          x: {
            duration: Math.random() * 4 + 3,
            repeat: Infinity,
            repeatType: 'reverse',
            ease: 'easeInOut'
          },
          y: {
            duration: Math.random() * 4 + 3,
            repeat: Infinity,
            repeatType: 'reverse',
            ease: 'easeInOut'
          },
          scale: {
            duration: Math.random() * 4 + 3,
            repeat: Infinity,
            repeatType: 'reverse',
            ease: 'easeInOut'
          }
        }}
      />
    </motion.div>
  )
}

function ParticleSystem({
  scrollYProgress,
  animatedChatRef,
  isChatInView
}: {
  scrollYProgress: MotionValue<number>
  animatedChatRef: React.RefObject<HTMLDivElement | null>
  isChatInView: boolean
}) {
  const [particles, setParticles] = useState<Particle[]>([])

  useEffect(() => {
    const generateParticles = (count: number): Particle[] => {
      if (typeof window === 'undefined') return []

      const circleRadius = Math.min(window.innerWidth, window.innerHeight) * 0.25
      const circleCenterX = window.innerWidth * 0.75
      const circleCenterY = window.innerHeight * 0.5

      const chatRect = animatedChatRef?.current?.getBoundingClientRect()

      const kbClusters = [
        { x: window.innerWidth * 0.2, y: window.innerHeight * 2.4, radius: 80 },
        { x: window.innerWidth * 0.5, y: window.innerHeight * 2.3, radius: 100 },
        { x: window.innerWidth * 0.8, y: window.innerHeight * 2.4, radius: 90 },
      ]

      return Array.from({ length: count }, (_, i) => {
        const sx = Math.random() * window.innerWidth
        const sy = Math.random() * window.innerHeight

        const angle = Math.random() * 2 * Math.PI
        const radius = Math.sqrt(Math.random()) * circleRadius
        const targetX = circleCenterX + radius * Math.cos(angle)
        const targetY = circleCenterY + radius * Math.sin(angle)

        let targetX2 = 0
        let targetY2 = 0

        if (chatRect) {
          const verticalOffset = 65 // Pixels to push the circle down
          const circle2CenterX = chatRect.left + chatRect.width / 2
          const circle2CenterY = chatRect.top + chatRect.height / 2 + verticalOffset
          const circle2Radius = chatRect.width * 0.7
          const angle2 = Math.random() * 2 * Math.PI
          const radius2 = Math.sqrt(Math.random()) * circle2Radius
          targetX2 = circle2CenterX + radius2 * Math.cos(angle2)
          targetY2 = circle2CenterY + radius2 * Math.sin(angle2)
        } else {
          targetX2 = Math.random() * window.innerWidth
          targetY2 = Math.random() * window.innerHeight
        }

        const clusterIndex = i % kbClusters.length
        const cluster = kbClusters[clusterIndex]
        const angle3 = Math.random() * 2 * Math.PI
        const radius3 = Math.sqrt(Math.random()) * cluster.radius
        const targetX3 = cluster.x + radius3 * Math.cos(angle3)
        const targetY3 = cluster.y + radius3 * Math.sin(angle3)

        return {
          id: `particle-${i}`,
          startX: sx,
          startY: sy,
          targetX,
          targetY,
          targetX2,
          targetY2,
          targetX3,
          targetY3,
          size: Math.random() * 2.5 + 1.5
        }
      })
    }

    const handleResize = () => {
      setParticles(generateParticles(200))
    }

    handleResize()

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [animatedChatRef, isChatInView])

  return (
    <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
      {particles.map((p) => (
        <FloatingParticle key={p.id} particle={p} scrollYProgress={scrollYProgress} />
      ))}
    </div>
  )
}

function HeroSection() {
  return (
    <div className="relative z-10 min-h-screen flex items-center justify-center px-8 text-stone-200">
      <div className="text-center max-w-2xl">
        <h1 className="text-6xl lg:text-7xl font-extralight tracking-tight mb-8">
          <span className="text-stone-700">Share your mind</span>
          <br />
          <span className="font-light" style={{ color: '#62ADD1' }}>not your minutes</span>
        </h1>
        <p className="text-xl font-light text-stone-700 mb-12 leading-relaxed">
          Dupe creates an AI version of you by organizing your work into searchable, shareable knowledge.
        </p>
        <button
          className="px-6 py-3 rounded-4xl font-medium text-lg  bg-stone-800 transition-all duration-300 hover:scale-105 shadow-lg"
          onMouseEnter={(e) => {
            const target = e.target as HTMLButtonElement
            target.style.backgroundColor = '#4a8fb8'
            target.style.boxShadow = '0 0 20px rgba(98, 173, 209, 0.4)'
          }}
          onMouseLeave={(e) => {
            const target = e.target as HTMLButtonElement
            target.style.backgroundColor = '#62ADD1'
            target.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
          }}
        >
          Coming Soon
        </button>
      </div>
    </div>
  )
}

function ContentSection() {
  return (
    <div className="relative z-10 text-stone-800">
      <div className="min-h-screen py-24 px-8 flex items-center">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-16 items-center">
          {/* Left Column: Sticky Text */}
          <div className="space-y-12">
            <div>
              <h2 className="text-4xl font-light text-stone-800 mb-4">An extension of your mind.</h2>
              <p className="text-lg text-stone-600 font-light leading-relaxed">Dupe is a new way to interact with knowledge. We turn the chaos of digital work into a clear, searchable, and shareable resource.</p>
            </div>
             <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-3">Connect Everything</h3>
                <p className="text-stone-600 font-light">Securely link your work platforms. Google Drive, Notion, Slack, Gmail—Dupe integrates with your existing tools to ingest and unify your knowledge without you lifting a finger.</p>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-3">Uncover Hidden Themes</h3>
                <p className="text-stone-600 font-light">Our AI doesn&apos;t just store your data; it understands it. By analyzing content, it automatically groups related information into logical clusters, revealing connections you never knew existed.</p>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-3">Ask, Find, Share</h3>
                <p className="text-stone-600 font-light">Go beyond simple keyword search. Ask complex questions in natural language and get instant, synthesized answers drawn from across all your connected sources.</p>
              </div>
          </div>
          {/* Right Column: This is now a placeholder for the particle orb */}
          <div></div>
        </div>
      </div>
    </div>
  )
}

function DemoUserAvatar({ size = 32, imageUrl }: { size?: number; imageUrl?: string }) {
  return (
    <div
      className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow"
      style={{
        width: size,
        height: size,
        backgroundColor: '#62add1'
      }}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt="User Avatar"
          width={size}
          height={size}
          className="object-cover object-top scale-150"
        />
      ) : (
        <span className="text-white text-sm font-medium">U</span>
      )}
    </div>
  )
}

function DemoDupeAvatar({ size = 32, imageUrl }: { size?: number; imageUrl?: string }) {
  return (
    <div
      className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow border-2"
      style={{
        width: size,
        height: size,
        background: imageUrl ? 'white' : 'linear-gradient(to bottom right, #62add1, #4a8fb8)',
        borderColor: '#62add1'
      }}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt="Dupe Avatar"
          width={size}
          height={size}
          className="object-cover object-top scale-150"
        />
      ) : (
        <span className="text-white text-sm font-bold">D</span>
      )}
    </div>
  )
}

function DemoUserMessage({ text }: { text: string }) {
  return (
    <motion.div
      className="flex justify-end items-start gap-3 w-full"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <div
        className="text-white rounded-3xl rounded-br-md px-3 py-1.5 shadow-sm max-w-[65%]"
        style={{ backgroundColor: '#62add1' }}
      >
        <p className="text-xs leading-relaxed">{text}</p>
      </div>
      <DemoUserAvatar size={32} imageUrl={USER_AVATAR_URL} />
    </motion.div>
  )
}

function DemoDupeMessage({ text }: { text: string }) {
  return (
    <motion.div
      className="flex justify-start items-start gap-3 w-full"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <DemoDupeAvatar size={32} imageUrl={DUPE_AVATAR_URL} />
      <div className="flex flex-col items-start max-w-[65%]">
        <div className="text-xs text-stone-800 mb-1 px-1">Alice Dupe</div>
        <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-3xl rounded-bl-md shadow-sm">
          <div className="px-3 py-1.5">
            <p className="text-xs text-stone-700 leading-relaxed">{text}</p>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

function DemoKBSelector() {
  return (
    <div className="inline-flex items-center bg-stone-50/90 backdrop-blur-2xl text-stone-700 text-sm font-medium pl-2 pr-3 py-1 rounded-3xl border border-stone-800 shadow-sm">
      <div className="flex -space-x-1 mr-2">
        <DemoDupeAvatar size={24} imageUrl={DUPE_AVATAR_URL} />
      </div>
      <div className="flex items-center space-x-1.5">
        <span className="font-medium text-sm">Alice Dupe</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 9l6 6 6-6"
          />
        </svg>
      </div>
    </div>
  )
}

function DemoAskCard() {
  return (
    <div className="w-full">
      <div className="relative bg-stone-50/90 backdrop-blur-2xl border border-stone-800 shadow-lg shadow-black/5 overflow-hidden rounded-full">
        <div className="flex items-center pl-5 pr-2 py-1">
          <p className="flex-1 text-stone-500 bg-transparent border-none outline-none font-normal text-base">
            Ask a follow-up...
          </p>
          <button
            disabled
            className="flex-shrink-0 ml-2 rounded-full flex items-center justify-center h-9 w-9 bg-stone-800 cursor-not-allowed"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              style={{ color: '#62ADD1' }}
            >
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 12h14m-7-7 7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

function AnimatedChat() {
  const [messages, setMessages] = useState<{ type: 'user' | 'dupe'; text: string }[]>([])
  const [key, setKey] = useState(0)

  const demoConversation = [
    { type: 'user' as const, text: 'What were the key takeaways from the Q3 planning session?' },
    { type: 'dupe' as const, text: 'The key takeaways were: 1) We are prioritizing international expansion, 2) The new "Orion" feature is set for a Q4 launch, and 3) We need to increase the marketing budget by 15%.' },
    { type: 'user' as const, text: 'Great, can you draft an email to the leadership team summarizing this?' },
    { type: 'dupe' as const, text: "Of course, I&apos;ve drafted an email for you. It&apos;s ready for your review in your drafts folder." }
  ]

  useEffect(() => {
    const timeouts: NodeJS.Timeout[] = []

    const scheduleMessages = () => {
      demoConversation.forEach((msg, index) => {
        const timeout = setTimeout(() => {
          setMessages((prev) => [...prev, msg])
        }, index * 2500 + (index === 0 ? 500 : 1500))
        timeouts.push(timeout)
      })

      const loopTimeout = setTimeout(() => {
        setMessages([])
        setKey((prev) => prev + 1)
      }, demoConversation.length * 2500 + 3000)
      timeouts.push(loopTimeout)
    }

    scheduleMessages()

    return () => {
      timeouts.forEach(clearTimeout)
    }
  }, [key])

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex items-center justify-center gap-4">
        <h1 className="text-3xl font-extralight tracking-tight bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent">
          Ask
        </h1>
        <DemoKBSelector />
      </div>
      <div className="space-y-4 min-h-[340px] px-2 flex flex-col justify-end">
        {messages.map((msg, i) =>
          msg.type === 'user' ? (
            <DemoUserMessage key={i} text={msg.text} />
          ) : (
            <DemoDupeMessage key={i} text={msg.text} />
          )
        )}
        {messages.length > 0 &&
          messages.length < demoConversation.length &&
          messages[messages.length - 1].type === 'user' && (
            <motion.div
              className="flex justify-start items-start gap-3"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut', delay: 0.5 }}
            >
              <DemoDupeAvatar size={32} imageUrl={DUPE_AVATAR_URL} />
              <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-3xl rounded-bl-md shadow-sm">
                <div className="px-4 py-3">
                  <div className="flex items-center space-x-1.5">
                    <div className="w-2 h-2 bg-stone-400 rounded-full animate-pulse" />
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.2s' }}
                    />
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.4s' }}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
      </div>
      <div className="mt-auto pt-2">
        <DemoAskCard />
      </div>
    </div>
  )
}

function ProductDemoSection({
  animatedChatRef
}: {
  animatedChatRef: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <div className="relative z-10 text-stone-800 py-24 px-8">
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-24 items-center">
        <div className="w-full max-w-md mx-auto border-2 border-stone-800 rounded-2xl p-6" ref={animatedChatRef}>
          <AnimatedChat />
        </div>
        <div className="space-y-8">
          <h2 className="text-4xl font-light text-stone-800">Your knowledge, instantly accessible.</h2>
          <p className="text-lg text-stone-600 font-light leading-relaxed">
            Tired of digging through folders and endless message threads? Dupe brings all your information to one
            place and puts it at your fingertips.
          </p>
          <div className="space-y-6 pt-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-sky-100/70 rounded-lg flex items-center justify-center flex-shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 text-sky-600"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-1">Ask, Don&apos;t Search</h3>
                <p className="text-stone-600 font-light">
                  Stop sifting through documents. Ask complex questions and receive synthesized answers, complete with
                  sources from your knowledge.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-sky-100/70 rounded-lg flex items-center justify-center flex-shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 text-sky-600"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-1">Share Insights, Not Files</h3>
                <p className="text-stone-600 font-light">
                  Create a shareable link to your Dupe. Now colleagues can get answers from your brain without needing
                  to book a meeting or interrupting your flow.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function KnowledgeBaseSection() {
  return (
    <div className="relative z-10 text-stone-800 py-32 px-8">
      <div className="max-w-4xl mx-auto text-center mb-16">
        <h2 className="text-4xl lg:text-5xl font-light text-stone-800 mb-6">Your Expertise, Automatically Mapped</h2>
        <p className="text-lg text-stone-600 font-light leading-relaxed max-w-2xl mx-auto">
          Dupe doesn&apos;t just store your information; it understands it. By analyzing your connected sources, it
          identifies recurring themes and automatically organizes them into distinct Knowledge Bases.
        </p>
      </div>
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 items-start relative">
        <div className="backdrop-blur-lg border-2 border-stone-800 rounded-2xl p-6 shadow-md md:mt-16 z-10">
          <h3 className="text-xl font-semibold text-stone-800 mb-2">Q3 Product Strategy</h3>
          <p className="text-stone-600 font-light text-sm">
            A synthesis of your team&apos;s planning documents, meeting notes, and market analysis for the upcoming quarter.
          </p>
        </div>
        <div className="backdrop-blur-lg border-2 border-stone-800 rounded-2xl p-6 shadow-md z-10">
          <h3 className="text-xl font-semibold text-stone-800 mb-2">Project Phoenix Comms</h3>
          <p className="text-stone-600 font-light text-sm">
            All internal and external communication drafts, stakeholder updates, and launch announcements related to Project
            Phoenix.
          </p>
        </div>
        <div className="backdrop-blur-lg border-2 border-stone-800 rounded-2xl p-6 shadow-md md:mt-16 z-10">
          <h3 className="text-xl font-semibold text-stone-800 mb-2">Competitor Analysis</h3>
          <p className="text-stone-600 font-light text-sm">
            An aggregated view of all reports, articles, and internal discussions about key competitors in your market.
          </p>
        </div>
      </div>
    </div>
  )
}

function CTASection() {
  return (
    <div className="relative z-10 py-24 px-8">
      <div className="max-w-3xl mx-auto text-center">
        <h2 className="text-4xl lg:text-5xl font-light text-stone-800 mb-6">Ready to Share Your Mind?</h2>
        <p className="text-lg text-stone-600 font-light mb-10">Stop searching, start knowing. Create your AI duplicate and turn your scattered work into your most powerful asset.</p>
        <button
          className="px-8 py-4 rounded-xl font-medium text-lg transition-all duration-300 hover:scale-105 shadow-lg"
          style={{ backgroundColor: '#62ADD1', color: 'white' }}
           onMouseEnter={(e) => {
              const target = e.target as HTMLButtonElement
              target.style.backgroundColor = '#4a8fb8'
              target.style.boxShadow = '0 0 20px rgba(98, 173, 209, 0.4)'
            }}
            onMouseLeave={(e) => {
              const target = e.target as HTMLButtonElement
              target.style.backgroundColor = '#62ADD1'
              target.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
            }}
        >
          Get Started for Free
        </button>
      </div>
    </div>
  )
}

function PageFooter() {
  return (
     <footer className="pb-8 px-8">
        <div className="max-w-6xl mx-auto pt-8 border-t border-stone-300/70 flex justify-between items-center">
          <div className="text-stone-500 font-light">
            &copy; {new Date().getFullYear()} Dupe, Inc. All rights reserved.
          </div>
          <div className="flex gap-6">
            <a href="#" className="text-stone-500 hover:text-stone-800 transition-colors font-light">Home</a>
            <a href="#" className="text-stone-500 hover:text-stone-800 transition-colors font-light">Pricing</a>
            <a href="#" className="text-stone-500 hover:text-stone-800 transition-colors font-light">Contact</a>
          </div>
        </div>
      </footer>
  )
}

export default function HomePage() {

  const mainRef = useRef(null)
  const animatedChatRef = useRef<HTMLDivElement | null>(null)
  const isChatInView = useInView(animatedChatRef, {
    margin: '0px 0px -80% 0px',
    once: true
  })
  const { scrollYProgress } = useScroll({
    target: mainRef,
    offset: ['start start', 'end end']
  })

  const backgroundColor = useTransform(scrollYProgress, [0, 0.15], ['#FAEBD7', '#FAEBD7'])

  return (
    <main ref={mainRef} className="bg-stone-800 p-4">
      <motion.div style={{ backgroundColor }} className="relative rounded-xl overflow-hidden">
        <ParticleSystem
          scrollYProgress={scrollYProgress}
          animatedChatRef={animatedChatRef}
          isChatInView={isChatInView}
        />
        <HeroSection />
        <ContentSection />
        <ProductDemoSection animatedChatRef={animatedChatRef} />
        <KnowledgeBaseSection />
        <CTASection />
        <PageFooter />
      </motion.div>
    </main>
  )
} 