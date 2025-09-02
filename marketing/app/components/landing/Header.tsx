'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-transparent mt-5">
      <div className="max-w-10xl mx-auto px-8 py-2">
        {/* border */}
        {/* <div className={`border-b transition-colors duration-300 ${isScrolled ? 'border-transparent' : 'border-stone-800'}`}> */}
          <div className="flex items-center justify-between py-3">
            {/* Logo */}
            <div className="flex items-center">
              <Link href="/" className="flex items-center space-x-3">
                <Image
                  src="/dupe_logo.png"
                  alt="Dupe logo"
                  width={40}
                  height={40}
                  className="rounded"
                  priority
                />
                <span className="text-2xl md:text-3xl font-light tracking-tight text-stone-800">Dupe</span>
              </Link>
            </div>

            {/* CTA Button */}
            <div className="hidden md:flex items-center space-x-4">
              {/* <button className="px-4 py-2 text-stone-700 font-medium hover:text-stone-900 transition-colors duration-200">
                Sign In
              </button> */}
              <a 
                href="mailto:contact@askdupe.com?subject=Sales Inquiry"
                className="px-4 py-2 text-stone-700 font-medium rounded-full border border-stone-800 hover:text-white hover:bg-stone-800 transition-colors duration-200 inline-block"
              >
                Contact Sales
              </a>
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden p-2 rounded-md text-stone-700 hover:text-stone-900 hover:bg-stone-100 transition-colors duration-200"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {isMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-stone-200">
            <div className="pt-4 flex justify-center">
              <a 
                href="mailto:contact@askdupe.com?subject=Sales Inquiry"
                className="px-4 py-2 bg-stone-800 text-white rounded-full font-medium hover:bg-stone-900 transition-colors duration-200 inline-block text-center"
              >
                Contact Sales
              </a>
            </div>
          </div>
        )}
      {/* </div> */}
    </header>
  )
}
