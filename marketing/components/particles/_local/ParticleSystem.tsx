'use client'

import { useState, useLayoutEffect, useEffect } from 'react'
import type { Particle } from '../../../types/particles'
import { FloatingParticle } from './FloatingParticle'
import { useInView } from 'framer-motion'

interface ParticleSystemProps {
  sectionRefs: React.RefObject<HTMLDivElement | null>[]
}

export function ParticleSystem({ sectionRefs }: ParticleSystemProps) {
  const [activeSection, setActiveSection] = useState(0)
  const [particles, setParticles] = useState<Particle[]>([])

  const section0InView = useInView(sectionRefs[0], { margin: '-50% 0px -50% 0px' })
  const section1InView = useInView(sectionRefs[1], { margin: '-50% 0px -50% 0px' })
  const section2InView = useInView(sectionRefs[2], { margin: '-50% 0px -50% 0px' })
  const section3InView = useInView(sectionRefs[3], { margin: '-50% 0px -50% 0px' })
  const section4InView = useInView(sectionRefs[4], { margin: '-30% 0px -30% 0px' })
  const section5InView = useInView(sectionRefs[5], { margin: '-30% 0px -30% 0px'  })

  useEffect(() => { if (section0InView) setActiveSection(0) }, [section0InView])
  useEffect(() => { if (section1InView) setActiveSection(1) }, [section1InView])
  useEffect(() => { if (section2InView) setActiveSection(2) }, [section2InView])
  useEffect(() => { if (section3InView) setActiveSection(3) }, [section3InView])
  useEffect(() => { if (section4InView) setActiveSection(4) }, [section4InView])
  useEffect(() => { if (section5InView) setActiveSection(5) }, [section5InView])

  useEffect(() => { updateParticles() }, [activeSection])

  const updateParticles = () => {
    if (sectionRefs.some(ref => !ref.current)) return
    const BASE_COUNT = 200
    const BRAIN_COUNT = 400
    const KB_COUNT = 300
    const DEMO_COUNT = 400
    const count = activeSection === 1 ? BRAIN_COUNT : activeSection === 2 ? KB_COUNT : activeSection === 3 ? DEMO_COUNT : BASE_COUNT
    const newParticles: Particle[] = Array.from({ length: count }, (_, i) => {
      const heroX = Math.random() * window.innerWidth
      const heroY = Math.random() * window.innerHeight
      const rightColumnCenterX = window.innerWidth * 0.75
      const centerY = window.innerHeight * 0.5
      const brainScale = Math.min(window.innerWidth, window.innerHeight) * 0.25
      const angle = Math.random() * Math.PI * 2
      const wave1 = Math.sin(angle * 4) * 0.1
      const wave2 = Math.cos(angle * 6) * 0.07
      const distortion = wave1 + wave2
      const maxRadius = brainScale * (1 + distortion)
      const radial = Math.sqrt(Math.random()) * maxRadius
      const contentX = rightColumnCenterX + radial * Math.cos(angle)
      const contentY = centerY + radial * Math.sin(angle)
      const kbCenterY = window.innerHeight * 0.6
      const kbOffsetY = window.innerHeight * 0.05
      const group = Math.floor(Math.random() * 3)
      const cardWidth = window.innerWidth * 0.15
      const centerGroupHeight = window.innerHeight * 0.55
      const outerGroupHeight = window.innerHeight * 0.55
      let kbX, kbY
      if (group === 0) {
        const leftCenter = window.innerWidth * 0.2
        kbX = leftCenter + (Math.random() - 0.5) * cardWidth
        kbY = kbCenterY + kbOffsetY + (Math.random() - 0.5) * outerGroupHeight
      } else if (group === 1) {
        const centerX = window.innerWidth * 0.5
        kbX = centerX + (Math.random() - 0.5) * cardWidth
        kbY = kbCenterY + (Math.random() - 0.5) * centerGroupHeight
      } else {
        const rightCenter = window.innerWidth * 0.75
        kbX = rightCenter + (Math.random() - 0.5) * cardWidth
        kbY = kbCenterY + kbOffsetY + (Math.random() - 0.5) * outerGroupHeight
      }
      const chatAreaLeft = window.innerWidth * 0.10
      const chatAreaRight = window.innerWidth * 0.50
      const chatAreaTop = window.innerHeight * 0.2
      const chatAreaBottom = window.innerHeight * 0.7
      const demoX = chatAreaLeft + Math.random() * (chatAreaRight - chatAreaLeft)
      const demoY = chatAreaTop + Math.random() * (chatAreaBottom - chatAreaTop)
      const ctaX = Math.random() * window.innerWidth
      const ctaY = Math.random() * window.innerHeight
      const footerX = Math.random() * window.innerWidth
      const footerY = Math.random() * window.innerHeight
      return { id: `p-${i}`, startX: Math.random() * window.innerWidth, startY: Math.random() * window.innerHeight, heroX, heroY, contentX, contentY, kbX, kbY, demoX, demoY, ctaX, ctaY, footerX, footerY, size: Math.random() * 3 + 1.5 }
    })
    setParticles(newParticles)
  }

  useLayoutEffect(() => {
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
        <FloatingParticle key={p.id} particle={p} activeSection={activeSection} />
      ))}
    </div>
  )
}


