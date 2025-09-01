// HomePage.tsx
'use client'

import { useRef } from 'react'
import { ParticleSystem } from './components/particles/ParticleSystem'
import { Header } from './components/landing/Header'
import { HeroSection } from './components/landing/HeroSection'
import { ContentSection } from './components/landing/ContentSection'
import { ProductDemoSection } from './components/landing/ProductDemoSection'
import { KnowledgeWebSection } from './components/landing/KnowledgeWebSection'
import { CTASection } from './components/landing/CTASection'
import { PageFooter } from './components/landing/PageFooter'
import { Analytics } from "@vercel/analytics/next"
import { WhereItHelpsFirst } from './components/landing/UseCaseSection'
import { PrivacySection } from './components/landing/PrivacySection'

export default function HomePage() {
  // one ref for each "formation" you want
  const heroRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const kbRef = useRef<HTMLDivElement>(null)
  const demoRef = useRef<HTMLDivElement>(null)
  const ctaRef = useRef<HTMLDivElement>(null)
  const privacyRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLDivElement>(null)
  const useCaseRef = useRef<HTMLDivElement>(null)
  const sectionRefs = [heroRef, contentRef, kbRef, demoRef, ctaRef, footerRef, useCaseRef]
  const heroContentContainerRef = useRef<HTMLDivElement>(null)

  return ( 
    <>
      <Header />
      <main className="bg-stone-800 p-4 border-13 border-stone-800 rounded-3xl"
      // style={{ backgroundColor: '#FAEBD7' }}>
      style={{ backgroundColor: '#f9f7f0' }}>
        <div className="relative rounded-xl overflow-hidden">
          <Analytics />
          {/* Scope particles to only Hero + Content by wrapping them in a relative container */}
          <div className="relative" ref={heroContentContainerRef}>
            <ParticleSystem sectionRefs={sectionRefs} containerRef={heroContentContainerRef} />
            <div ref={heroRef}><HeroSection /></div>
            <div ref={contentRef}><ContentSection /></div>
          </div>
          <div ref={demoRef}><ProductDemoSection /></div>
          <div ref={useCaseRef}><WhereItHelpsFirst /></div>
          <div ref={kbRef}><KnowledgeWebSection /></div>
          <div ref={privacyRef}><PrivacySection /></div>
          <div ref={ctaRef}><CTASection /></div>
          <div ref={footerRef}><PageFooter /></div>
        </div>
      </main>
    </>
  )
}
