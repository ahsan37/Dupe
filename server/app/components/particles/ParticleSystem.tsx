'use client'

import { useState, useLayoutEffect, useEffect } from 'react'
import { Particle } from '../../types/particles'
import { FloatingParticle } from './FloatingParticle'
import { useInView } from 'framer-motion'

interface ParticleSystemProps {
  sectionRefs: React.RefObject<HTMLDivElement | null>[]
}

export function ParticleSystem({ sectionRefs }: ParticleSystemProps) {
  const [activeSection, setActiveSection] = useState(0)
  const [particles, setParticles] = useState<Particle[]>([])

  // whenever a section crosses the middle of the viewport,
  // update our activeSection index
  
  const section0InView = useInView(sectionRefs[0], { margin: '-50% 0px -50% 0px' })
  const section1InView = useInView(sectionRefs[1], { margin: '-50% 0px -50% 0px' })
  const section2InView = useInView(sectionRefs[2], { margin: '-50% 0px -50% 0px' })
  const section3InView = useInView(sectionRefs[3], { margin: '-50% 0px -50% 0px' })
  const section4InView = useInView(sectionRefs[4], { margin: '-30% 0px -30% 0px' })
  const section5InView = useInView(sectionRefs[5], { margin: '-30% 0px -30% 0px'  })

  useEffect(() => {
    if (section0InView) setActiveSection(0)
  }, [section0InView])

  useEffect(() => {
    if (section1InView) setActiveSection(1)
  }, [section1InView])

  useEffect(() => {
    if (section2InView) setActiveSection(2)
  }, [section2InView])

  useEffect(() => {
    if (section3InView) setActiveSection(3)
  }, [section3InView])

  useEffect(() => {
    if (section4InView) setActiveSection(4)
  }, [section4InView])

  useEffect(() => {
    if (section5InView) setActiveSection(5)
  }, [section5InView])

  // whenever the active section flips, rebuild the cloud
  useEffect(() => {
    updateParticles()
  }, [activeSection])

  const updateParticles = () => {
    // wait until all refs are mounted
    if (sectionRefs.some(ref => !ref.current)) return

    const rects = sectionRefs.map(ref => ref.current!.getBoundingClientRect()) // eslint-disable-line @typescript-eslint/no-unused-vars
    
    // pick a bigger count for the "brain" (content) section (index 1), KB section (index 2), and demo section (index 3)
    const BASE_COUNT = 200
    const BRAIN_COUNT = 400
    const KB_COUNT = 300
    const DEMO_COUNT = 400
    const count = activeSection === 1 ? BRAIN_COUNT : activeSection === 2 ? KB_COUNT : activeSection === 3 ? DEMO_COUNT : BASE_COUNT
    
    const newParticles: Particle[] = Array.from({ length: count }, (_, i) => {
      // Hero section - scattered formation
      const heroX = Math.random() * window.innerWidth
      const heroY = Math.random() * window.innerHeight

// right side of 2‑column layout
      const rightColumnCenterX = window.innerWidth * 0.75;
      const centerY           = window.innerHeight * 0.5;

      // Slightly bigger base scale (0.2 instead of 0.15)
      const brainScale = Math.min(window.innerWidth, window.innerHeight) * 0.25;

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
      const contentX = rightColumnCenterX + radial * Math.cos(angle);
      const contentY = centerY           + radial * Math.sin(angle);

      // Knowledge base section - three groups matching the KB cards layout
      const kbCenterY = window.innerHeight * 0.6 // base position for cards
      const kbOffsetY = window.innerHeight * 0.05 // additional offset for outer cards
      
      // Randomly assign particles to one of three groups
      const group = Math.floor(Math.random() * 3)
      const cardWidth = window.innerWidth * 0.15  // tighter horizontal grouping
      
      // Different vertical spreads - longer for first and third groups
      const centerGroupHeight = window.innerHeight * 0.55  // center group normal height
      const outerGroupHeight = window.innerHeight * 0.55   // first and third groups much taller
      
      let kbX, kbY
      if (group === 0) {
        // Left KB card (offset down) - longer vertical spread
        const leftCenter = window.innerWidth * 0.2
        kbX = leftCenter + (Math.random() - 0.5) * cardWidth
        kbY = kbCenterY + kbOffsetY + (Math.random() - 0.5) * outerGroupHeight
      } else if (group === 1) {
        // Center KB card (normal position) - normal height
        const centerX = window.innerWidth * 0.5
        kbX = centerX + (Math.random() - 0.5) * cardWidth
        kbY = kbCenterY + (Math.random() - 0.5) * centerGroupHeight
      } else {
        // Right KB card (offset down) - longer vertical spread
        const rightCenter = window.innerWidth * 0.75
        kbX = rightCenter + (Math.random() - 0.5) * cardWidth
        kbY = kbCenterY + kbOffsetY + (Math.random() - 0.5) * outerGroupHeight
      }

                    // Demo section - floating behind the animated chat area (left column)
       const chatAreaLeft = window.innerWidth * 0.10  // left column starts around 25%
       const chatAreaRight = window.innerWidth * 0.50  // left column ends around 50%
       const chatAreaTop = window.innerHeight * 0.2   // chat area roughly in middle third
       const chatAreaBottom = window.innerHeight * 0.7
       
       const demoX = chatAreaLeft + Math.random() * (chatAreaRight - chatAreaLeft)
       const demoY = chatAreaTop + Math.random() * (chatAreaBottom - chatAreaTop)

      // CTA section - scattered formation (same as hero)
      const ctaX = Math.random() * window.innerWidth
      const ctaY = Math.random() * window.innerHeight

      // Footer section - scattered formation (same as hero)
      const footerX = Math.random() * window.innerWidth
      const footerY = Math.random() * window.innerHeight

      return {
        id: `p-${i}`,
        startX: Math.random() * window.innerWidth,
        startY: Math.random() * window.innerHeight,
        heroX, heroY,
        contentX, contentY,
        kbX, kbY,
        demoX, demoY,
        ctaX, ctaY,
        footerX, footerY,
        size: Math.random() * 3 + 1.5
      }
    })



    setParticles(newParticles)
  }

  useLayoutEffect(() => {
    // A small delay to ensure layout is stable, especially on initial load.
    const timeoutId = setTimeout(updateParticles, 50)
    window.addEventListener('resize', updateParticles)
    return () => {
      clearTimeout(timeoutId)
      window.removeEventListener('resize', updateParticles)
    }
  }, [sectionRefs])

  return (
    <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
      {particles.map(p => (
        <FloatingParticle
          key={p.id}
          particle={p}
          activeSection={activeSection}
        />
      ))}
    </div>
  )
} 
