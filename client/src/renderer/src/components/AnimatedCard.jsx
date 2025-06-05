import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import PropTypes from 'prop-types'

export default function AnimatedCard({ userName = 'User' }) {
  const cardRef = useRef(null)
  const gridRef = useRef(null)
  const bandRef = useRef(null)
  const detailsRef = useRef(null)

  useEffect(() => {
    if (!cardRef.current || !gridRef.current || !bandRef.current || !detailsRef.current) return

    const finalText = `Dupe ${userName}`
    
    // Create smooth text appearance effect
    const createTextAppearEffect = (element, finalText) => {
      const chars = finalText.split('').map((char, i) => {
        const span = document.createElement('span')
        span.style.display = 'inline-block'
        span.textContent = char === ' ' ? '\u00A0' : char
        
        if (char === ' ') {
          span.style.width = '0.5em' // Fixed space width
        }
        
        return span
      })
      
      element.innerHTML = ''
      chars.forEach(span => element.appendChild(span))

      // Set initial state - invisible and slightly scaled down
      gsap.set(chars, { 
        opacity: 0, 
        scale: 0.8,
        y: 20
      })

      // Animate each character in with stagger
      gsap.to(chars, {
        duration: 0.6,
        opacity: 1,
        scale: 1,
        y: 0,
        ease: 'back.out(1.7)',
        stagger: 0.05,
        delay: 0.3
      })
      
      return chars
    }

    // Get all detail spans and circles
    const detailSpans = detailsRef.current.querySelectorAll('span')
    const circles = gridRef.current.querySelectorAll('.circle-set')

    // Set initial states
    gsap.set(detailSpans, { y: 50, opacity: 0 })
    gsap.set(circles, { scale: 0.2 }) // Start very small
    gsap.set(cardRef.current, { opacity: 1 })

    // Create animation timeline
    const tl = gsap.timeline({ delay: 0.2 })

    // Initial entrance - circles appear
    tl.to(circles, {
      scale: 0.4,
      duration: 0.8,
      ease: 'power2.out',
      stagger: {
        each: 0.03,
        grid: [9, 9],
        from: [0, 0] // Start from top-left
      }
    })

    // Create the continuous wave animation - waves get bigger going down
    tl.add(() => {
      // Main wave - gets bigger towards bottom
      gsap.to(circles, {
        scale: 1.0,
        duration: 0.6, // Much faster
        ease: 'sine.inOut',
        stagger: {
          each: 0.08,
          grid: [9, 9],
          from: [0, 0], // Top-left to bottom-right (gets bigger going down)
          repeat: -1,
          yoyo: true
        }
      })

      // Counter wave for contrast
      gsap.to(circles, {
        scale: 0.2,
        duration: 0.6,
        ease: 'sine.inOut',
        delay: 0.3, // Half duration offset
        stagger: {
          each: 0.08,
          grid: [9, 9],
          from: [8, 8], // Bottom-right to top-left
          repeat: -1,
          yoyo: true
        }
      })
    }, 0.3)

    // Animate scramble text
    tl.add(() => {
      const scrambleChars = createTextAppearEffect(bandRef.current, finalText)
      
      // Text appears in place - no upward animation
    }, 0.6)

    tl.to(detailSpans, {
      duration: 1.2,
      y: 0,
      opacity: 1,
      ease: 'expo.out',
      stagger: 0.08
    }, 1.4)

    // Cleanup function
    return () => {
      tl.kill()
    }
  }, [userName])

  const getCurrentDate = () => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    })
  }

  // Generate grid of circles - reduced size for upper area
  const generateCircles = () => {
    const circles = []
    const gridSize = 9 // Reduced from 11 to fit in upper area
    
    for (let i = 0; i < gridSize * gridSize; i++) {
      circles.push(
        <div 
          key={i} 
          className="circle-set"
          style={{
            position: 'relative',
            width: '30px', // Reduced from 45px
            height: '30px', // Reduced from 45px
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {/* Blue circle */}
          <div 
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              backgroundColor: '#01AFF6',
              mixBlendMode: 'multiply',
              top: '0px',
              left: '0px'
            }}
          />
          {/* Pink circle */}
          <div 
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              backgroundColor: '#F20085',
              mixBlendMode: 'multiply',
              top: '5px',
              left: '-3px'
            }}
          />
          {/* Yellow circle */}
          <div 
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              backgroundColor: '#FFD036',
              mixBlendMode: 'multiply',
              top: '5px',
              left: '3px'
            }}
          />
        </div>
      )
    }
    return circles
  }

  return (
    <div className="flex items-center justify-center w-full h-full">
      <div 
        ref={cardRef}
        className="relative"
        style={{
          width: '320px',
          height: '450px',
          backgroundColor: '#DAE0D2',
          borderRadius: '16px',
          overflow: 'hidden',
          opacity: 0,
          boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Circle Grid Background - Upper section only */}
        <div 
          ref={gridRef}
          style={{
            height: '280px', // Fixed height for upper section
            display: 'grid',
            gridTemplateColumns: 'repeat(9, 1fr)', // Reduced from 11
            gridTemplateRows: 'repeat(9, 1fr)', // Reduced from 11
            gap: '2px',
            padding: '15px',
            zIndex: 0,
            flexShrink: 0
          }}
        >
          {generateCircles()}
        </div>

        {/* Text Content - Lower section */}
        <div 
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            padding: '20px',
            paddingTop: '0', // No top padding since we have the grid above
            zIndex: 10,
            backgroundColor: 'rgba(218, 224, 210, 0.9)', // Slight background to separate from circles
            position: 'relative'
          }}
        >
          {/* Main Title */}
          <h1 
            ref={bandRef}
            style={{
              fontSize: '48px',
              fontWeight: 600,
              color: '#393B45',
              margin: '0 0 40px 0',
              letterSpacing: '-2px',
              lineHeight: '0.9',
              fontFamily: 'system-ui, -apple-system, sans-serif',
              whiteSpace: 'nowrap'
            }}
          >
            {/* Empty - content will be added by animation */}
          </h1>

          {/* Details - Now arranged horizontally */}
          <div 
            ref={detailsRef}
            style={{
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: '15px',
              fontSize: '11px',
              fontWeight: 600,
              color: '#393B45',
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }}
          >
            <div style={{ flex: 1 }}>
              <span style={{ display: 'block' }}>{getCurrentDate()}</span>
            </div>
            <div style={{ flex: 1 }}>
              <span style={{ display: 'block' }}>search companion</span>
            </div>
            <div style={{ flex: 1 }}>
              <span style={{ display: 'block' }}>explore!</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

AnimatedCard.propTypes = {
  userName: PropTypes.string
} 