"use client"

import { useEffect, useMemo } from 'react'
import { motion, useSpring } from 'framer-motion'
import { Particle } from '../../../types/particles'

interface FloatingParticleProps {
  particle: Particle
  activeSection: number
  isMobile?: boolean
}

export function FloatingParticle({ particle, activeSection, isMobile }: FloatingParticleProps) {
  // Only two formations: hero (scattered) and content (brain)
  const xs = useMemo(() => [
    particle.heroX,       // index 0: HeroSection (scattered)
    particle.contentX,    // index 1: ContentSection (brain) - used for all subsequent sections
  ], [particle.heroX, particle.contentX])
  
  const ys = useMemo(() => [
    particle.heroY,
    particle.contentY,
  ], [particle.heroY, particle.contentY])

  // clamp activeSection so we never go out of bounds
  const idx = Math.min(xs.length - 1, Math.max(0, activeSection))

  // spring to the new target (runs only when section changes)
  const smoothX = useSpring(xs[0], { stiffness: 85, damping: 20, mass: 0.5 })
  const smoothY = useSpring(ys[0], { stiffness: 85, damping: 20, mass: 0.5 })

  // Update spring targets when activeSection changes
  useEffect(() => {
    smoothX.set(xs[idx])
    smoothY.set(ys[idx])
  }, [idx, xs, ys, smoothX, smoothY])

  // Lightweight CSS-based float config (per-particle, stable by id)
  const floatConfig = useMemo(() => {
    // Deterministic pseudo-random from id
    const hash = (s: string) => {
      let h = 2166136261
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i)
        h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)
      }
      return h >>> 0
    }
    const toUnit = (n: number) => (n % 1000) / 1000
    const r1 = toUnit(hash(particle.id + 'x'))
    const r2 = toUnit(hash(particle.id + 'y'))
    const r3 = toUnit(hash(particle.id + 's'))
    const r4 = toUnit(hash(particle.id + 'd'))

    const dx = 8 + r1 * 10 // 8px - 18px
    const dy = 8 + r2 * 10 // 8px - 18px
    const scale = 1 + r3 * 0.2 // 1.0 - 1.2
    const duration = 4 + r4 * 4 // 4s - 8s
    return { dx, dy, scale, duration }
  }, [particle.id])

  return (
    <motion.div
      className="absolute"
      style={{ x: smoothX, y: smoothY, willChange: 'transform' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1, ease: 'easeInOut' }}
    >
      <div
        className="rounded-full dupe-particle"
        style={{
          width: `${particle.size}px`,
          height: `${particle.size}px`,
          backgroundColor: '#62ADD1',
          boxShadow: isMobile ? 'none' : '0 0 6px #62ADD1',
          // CSS variables for keyframe animation
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore - CSS variables
          '--dx': `${floatConfig.dx}px`,
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore - CSS variables
          '--dy': `${floatConfig.dy}px`,
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore - CSS variables
          '--scale': `${floatConfig.scale}`,
          animationDuration: `${floatConfig.duration}s`,
        } as React.CSSProperties}
      />
    </motion.div>
  )
}