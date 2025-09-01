'use client'

import { useEffect } from 'react'
import { motion, useSpring } from 'framer-motion'
import { Particle } from '../../types/particles'

interface FloatingParticleProps {
  particle: Particle
  activeSection: number
}

export function FloatingParticle({ particle, activeSection }: FloatingParticleProps) {
  // collect your formations into arrays
  const xs = [
    particle.heroX,       // index 0: HeroSection (scattered)
    particle.contentX,    // index 1: ContentSection (circle)
    particle.kbX,         // index 2: KnowledgeWebSection (three groups)
    particle.demoX,       // index 3: ProductDemoSection (centered)
    particle.ctaX,        // index 4: CTASection (scattered)
    particle.footerX      // index 5: FooterSection (scattered)
  ]
  const ys = [
    particle.heroY,
    particle.contentY,
    particle.kbY,
    particle.demoY,
    particle.ctaY,
    particle.footerY
  ]

  // clamp activeSection so we never go out of bounds
  const idx = Math.min(xs.length - 1, Math.max(0, activeSection))



  // spring to the new target
  const smoothX = useSpring(xs[0], { stiffness: 85, damping: 20, mass: 0.5 })
  const smoothY = useSpring(ys[0], { stiffness: 85, damping: 20, mass: 0.5 })

  // Update spring targets when activeSection changes
  useEffect(() => {
    smoothX.set(xs[idx])
    smoothY.set(ys[idx])
  }, [idx, xs, ys, smoothX, smoothY])



  return (
    <motion.div
      className="absolute"
      style={{ x: smoothX, y: smoothY, willChange: 'transform' }}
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
          boxShadow: '0 0 10px #62ADD1, 0 0 20px #62ADD1'
        }}
        animate={{
          x: [-20, 20, -20],
          y: [20, -20, 20],
          scale: [1, 1.25, 1]
        }}
        transition={{
          x: { duration: Math.random() * 4 + 3, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
          y: { duration: Math.random() * 4 + 3, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
          scale: { duration: Math.random() * 4 + 3, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }
        }}
      />
    </motion.div>
  )
} 