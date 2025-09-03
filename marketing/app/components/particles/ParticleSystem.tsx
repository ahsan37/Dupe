'use client'

import { useState, useLayoutEffect, useEffect, useCallback, useMemo } from 'react'
import { Particle } from '../../../types/particles'
import { FloatingParticle } from './FloatingParticle'
import { useInView } from 'framer-motion'

interface ParticleSystemProps {
  sectionRefs: React.RefObject<HTMLDivElement | null>[]
  // The container that bounds the particles (e.g., a wrapper around Hero + Content)
  containerRef?: React.RefObject<HTMLDivElement | null>
}

export function ParticleSystem({ sectionRefs, containerRef }: ParticleSystemProps) {
  const [activeSection, setActiveSection] = useState(0)
  const [particles, setParticles] = useState<Particle[]>([])
  const isMobile = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches, [])

  // whenever a section crosses the middle of the viewport,
  // update our activeSection index
  
  const section0InView = useInView(sectionRefs[0], { margin: '-50% 0px -50% 0px' })
  const section1InView = useInView(sectionRefs[1], { margin: '-50% 0px -50% 0px' })

  useEffect(() => {
    if (section0InView) setActiveSection(0)
  }, [section0InView])

  useEffect(() => {
    if (section1InView) setActiveSection(1)
  }, [section1InView])

  // For all sections beyond content (section 1), particles stay fixed in brain formation
  // No longer update activeSection for sections 2-5

  const updateParticles = useCallback(() => {
    // wait until all refs are mounted
    if (sectionRefs.some(ref => !ref.current)) return
    if (!containerRef?.current) return

    const containerRect = containerRef.current.getBoundingClientRect()
    const heroRect = sectionRefs[0].current!.getBoundingClientRect()
    const contentRect = sectionRefs[1].current!.getBoundingClientRect()

    // local offsets so particles are positioned within container's coordinate system
    const heroOffsetX = heroRect.left - containerRect.left
    const heroOffsetY = heroRect.top - containerRect.top
    const contentOffsetX = contentRect.left - containerRect.left
    const contentOffsetY = contentRect.top - containerRect.top
    
    // Only two formations: hero (scattered) and content (brain)
    // Lower counts on mobile to reduce DOM and animation load
    const HERO_COUNT = isMobile ? 120 : 200
    const BRAIN_COUNT = isMobile ? 220 : 400
    const count = activeSection === 1 ? BRAIN_COUNT : HERO_COUNT
    
    const newParticles: Particle[] = Array.from({ length: count }, (_, i) => {
      // Hero section - scattered formation within the hero section bounds
      const heroX = heroOffsetX + Math.random() * heroRect.width
      const heroY = heroOffsetY + Math.random() * heroRect.height

      // Content section / mobile anchor positioning
      // Desktop: right column center of content
      const rightColumnCenterXDesktop = contentOffsetX + contentRect.width * 0.75
      const centerYDesktop            = contentOffsetY + contentRect.height * 0.5
      // Mobile: place cluster between hero bottom and content top, centered horizontally
      const heroBottomY               = heroRect.bottom - containerRect.top
      const contentTopY               = contentRect.top - containerRect.top
      const gapMidY                   = heroBottomY + (contentTopY - heroBottomY) * 0.22
      const centerXMobile             = containerRect.width * 0.5
      const centerYMobile             = gapMidY
      const centerX                   = isMobile ? centerXMobile : rightColumnCenterXDesktop
      const centerY                   = isMobile ? centerYMobile : centerYDesktop

      // Base scale proportional to section size; make the brain a bit larger on mobile
      const baseScale  = Math.min(contentRect.width, contentRect.height)
      const brainScale = baseScale * (isMobile ? 0.35 : 0.25)

      // Pick an angle for this point
      const angle = Math.random() * Math.PI * 2;

      // Same two‑wave distortion for organic lobes
      const wave1 = Math.sin(angle * 4) * 0.1;
      const wave2 = Math.cos(angle * 6) * 0.07;
      const distortion = wave1 + wave2;

      // Compute the max radius at this angle
      const maxRadius = brainScale * (1 + distortion);

      // Uniformly sample a point anywhere inside that distorted circle
      const radial = Math.sqrt(Math.random()) * maxRadius;

      // Final position
      const contentX = centerX + radial * Math.cos(angle);
      const contentY = centerY + radial * Math.sin(angle);

      // We only need hero and content formations now
      // All other sections will use the content formation

      return {
        id: `p-${i}`,
        startX: Math.random() * window.innerWidth,
        startY: Math.random() * window.innerHeight,
        heroX, heroY,
        contentX, contentY,
        size: Math.random() * 3 + 1.5
      }
    })



    setParticles(newParticles)
  }, [activeSection, sectionRefs, containerRef, isMobile])

  // whenever the active section flips, rebuild the cloud
  useEffect(() => {
    updateParticles()
  }, [activeSection, updateParticles])

  useLayoutEffect(() => {
    // A small delay to ensure layout is stable, especially on initial load.
    const timeoutId = setTimeout(updateParticles, 50)
    window.addEventListener('resize', updateParticles)
    return () => {
      clearTimeout(timeoutId)
      window.removeEventListener('resize', updateParticles)
    }
  }, [sectionRefs, updateParticles])

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-0">
      {particles.map(p => (
        <FloatingParticle
          key={p.id}
          particle={p}
          activeSection={activeSection}
          isMobile={isMobile}
        />
      ))}
    </div>
  )
} 