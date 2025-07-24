'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, useScroll, useTransform, MotionValue } from 'framer-motion'

interface Particle {
  id: string
  startX: number
  startY: number
  targetX: number
  targetY: number
  size: number
}

function FloatingParticle({
  particle,
  scrollYProgress
}: {
  particle: Particle
  scrollYProgress: MotionValue<number>
}) {
  const x = useTransform(scrollYProgress, [0.1, 0.4], [particle.startX, particle.targetX], {
    clamp: true
  })
  const y = useTransform(scrollYProgress, [0.1, 0.4], [particle.startY, particle.targetY], {
    clamp: true
  })

  return (
    <motion.div
      className="absolute"
      style={{
        x,
        y,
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

function ParticleSystem({ scrollYProgress }: { scrollYProgress: MotionValue<number> }) {
  const [particles, setParticles] = useState<Particle[]>([])

  useEffect(() => {
    const generateParticles = (count: number): Particle[] => {
      if (typeof window === 'undefined') return []

      const circleRadius = Math.min(window.innerWidth, window.innerHeight) * 0.25
      const circleCenterX = window.innerWidth * 0.75
      const circleCenterY = window.innerHeight * 0.5

      return Array.from({ length: count }, (_, i) => {
        // Start particles randomly within the viewport
        const sx = Math.random() * window.innerWidth
        const sy = Math.random() * window.innerHeight

        const angle = Math.random() * 2 * Math.PI
        const radius = Math.sqrt(Math.random()) * circleRadius
        const targetX = circleCenterX + radius * Math.cos(angle)
        const targetY = circleCenterY + radius * Math.sin(angle)

        return {
          id: `particle-${i}`,
          startX: sx,
          startY: sy,
          targetX,
          targetY,
          size: Math.random() * 2.5 + 1.5
        }
      })
    }
    setParticles(generateParticles(200))
  }, [])

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-0">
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
          <span className="text-stone-800">Share your mind</span>
          <br />
          <span className="font-light" style={{ color: '#62ADD1' }}>not your minutes</span>
        </h1>
        <p className="text-xl font-light text-stone-800 mb-12 leading-relaxed">
          Dupe creates an AI version of you by organizing your work into searchable, shareable knowledge.
        </p>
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
          Get Started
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
  const { scrollYProgress } = useScroll({
    target: mainRef,
    offset: ['start start', 'end end']
  })

  const backgroundColor = useTransform(scrollYProgress, [0, 0.15], ['#FAEBD7', '#FAEBD7'])

  return (
    <main ref={mainRef} className="bg-stone-800 p-3">
      <motion.div style={{ backgroundColor }} className="relative rounded-2xl overflow-hidden">
        <ParticleSystem scrollYProgress={scrollYProgress} />
        <HeroSection />
        <ContentSection />
        <CTASection />
        <PageFooter />
      </motion.div>
    </main>
  )
} 