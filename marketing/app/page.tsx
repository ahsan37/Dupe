// HomePage.tsx
'use client'

import { useRef } from 'react'
import { ParticleSystem } from '../components/particles/ParticleSystem'
import { HeroSection } from '../components/landing/HeroSection'
import { ContentSection } from '../components/landing/ContentSection'
import { ProductDemoSection } from '../components/landing/ProductDemoSection'
import { KnowledgeWebSection } from '../components/landing/KnowledgeWebSection'
import { CTASection } from '../components/landing/CTASection'
import { PageFooter } from '../components/landing/PageFooter'
import { Analytics } from "@vercel/analytics/next"

export default function HomePage() {
  // one ref for each "formation" you want
  const heroRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const kbRef = useRef<HTMLDivElement>(null)
  const demoRef = useRef<HTMLDivElement>(null)
  const ctaRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLDivElement>(null)
  const sectionRefs = [heroRef, contentRef, kbRef, demoRef, ctaRef, footerRef]

  return ( 
    <main className="bg-stone-800 p-4 border-13 border-stone-800 rounded-3xl"
    style={{ backgroundColor: '#FAEBD7' }}>
      <div className="relative rounded-xl overflow-hidden">
        {/* pass down your refs */}
        <Analytics />
        <ParticleSystem sectionRefs={sectionRefs} />

        <div ref={heroRef}><HeroSection /></div>
        <div ref={contentRef}><ContentSection /></div>
        <div ref={kbRef}><KnowledgeWebSection /></div>
        <div ref={demoRef}><ProductDemoSection /></div>

        <div ref={ctaRef}><CTASection /></div>
        <div ref={footerRef}><PageFooter /></div>
      </div>
    </main>
  )
}
