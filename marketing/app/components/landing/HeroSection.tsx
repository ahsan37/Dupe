'use client'
import { useState, useEffect } from 'react'

export function HeroSection() {
  const [showScrollIndicator, setShowScrollIndicator] = useState(true)

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY
      // Hide indicator after scrolling down 100px
      setShowScrollIndicator(scrollY < 100)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="relative z-10 min-h-screen flex items-center justify-center px-8 text-stone-200">
      <div className="text-center max-w-2xl">
        <h1 className="text-6xl lg:text-7xl font-extralight tracking-tight mb-8">
          <span className="text-stone-700">Share your mind</span><br />
          <span className="font-light" style={{ color: '#62ADD1' }}>not your minutes</span>
        </h1>
        <p className="text-xl font-light text-stone-700 mb-12 leading-relaxed">
          Dupe creates an AI duplicate of you by turning your work into searchable, shareable knowledge.
        </p>
        <button className="px-5 py-3 rounded-4xl font-medium text-md bg-stone-800 transition-all duration-300 shadow-lg">
          Currently in Beta
        </button>
      </div>
      
      {/* Scroll indicator - Chevron down that disappears on scroll */}
      {showScrollIndicator && (
        <div className="absolute bottom-15 left-1/2 transform -translate-x-1/2 animate-bounce transition-opacity duration-900">
          <svg className="w-8 h-8 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 13l5 5 5-5" />
          </svg>
        </div>
      )}
    </div>
  )
}