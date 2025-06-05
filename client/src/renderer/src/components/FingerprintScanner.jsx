import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

export default function FingerprintScanner({ isScanning = false, onScanComplete, forceHovered = false }) {
  const buttonRef = useRef(null);
  const timelineRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const scanningIntervalRef = useRef(null);

  // Determine if we should show hovered state (either from mouse or forced)
  const shouldShowHovered = isHovered || forceHovered;

  useEffect(() => {
    // Initialize GSAP timeline with a simpler, more reliable approach
    const tl = gsap.timeline({ paused: true });
    timelineRef.current = tl;

    // Create a scanning animation that definitely works
    // Use more specific selectors targeting this component's SVG
    const svg = buttonRef.current?.querySelector('#fingerprint-svg');
    if (svg) {
      const drawGroup = svg.querySelector('.draw');
      const drawPaths = svg.querySelectorAll('.draw path');
      
      tl.set(drawGroup, { opacity: 0 })
        .set(drawPaths, { opacity: 0 })
        .to(drawGroup, { 
          opacity: 1, 
          duration: 0.3,
          ease: 'power2.out'
        })
        .to(drawPaths, {
          opacity: 1,
          duration: 0.1,
          stagger: 0.08,
          ease: 'power2.out'
        }, 0.2)
        .to(drawPaths, {
          opacity: 0.3,
          duration: 0.1,
          stagger: 0.05,
          ease: 'power2.inOut'
        }, 1.8)
        .to(drawGroup, { 
          opacity: 0, 
          duration: 0.4,
          ease: 'power2.in',
          onComplete: () => {
            if (onScanComplete) {
              setTimeout(() => onScanComplete(), 100);
            }
          }
        });
    } else {
      console.log('❌ GSAP Setup failed: SVG not found');
    }

    return () => {
      if (timelineRef.current) {
        timelineRef.current.kill();
      }
      if (scanningIntervalRef.current) {
        clearInterval(scanningIntervalRef.current);
      }
    };
  }, []); // Remove onScanComplete dependency to prevent excessive re-renders

  useEffect(() => {
    if (isScanning && timelineRef.current) {
      // Start the animation immediately
      timelineRef.current.restart();
      
      // Set up interval to restart animation continuously
      scanningIntervalRef.current = setInterval(() => {
        if (timelineRef.current && isScanning) {
          timelineRef.current.restart();
        }
      }, 2500); // Restart every 2.5 seconds while scanning
    } else {
      // Clear the interval when not scanning
      if (scanningIntervalRef.current) {
        clearInterval(scanningIntervalRef.current);
        scanningIntervalRef.current = null;
      }
    }

    return () => {
      if (scanningIntervalRef.current) {
        clearInterval(scanningIntervalRef.current);
      }
    };
  }, [isScanning]);

  const handleMouseEnter = () => {
    console.log('🖱️ Mouse enter - triggering animation');
    setIsHovered(true);
    if (timelineRef.current) {
      // For mouse hover, we want the full animation including fade out
      timelineRef.current.restart();
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  // Trigger animation when forceHovered changes to true
  useEffect(() => {
    console.log('forceHovered effect:', { 
      forceHovered, 
      isScanning, 
      timelineExists: !!timelineRef.current 
    });
    if (forceHovered && timelineRef.current) {
      console.log('🎬 Triggering animation from forceHovered');
      const svg = buttonRef.current?.querySelector('#fingerprint-svg');
      const drawGroup = svg?.querySelector('.draw');
      const drawPaths = svg?.querySelectorAll('.draw path');
      console.log('🔍 Animation trigger check:', { 
        svg: !!svg, 
        drawGroup: !!drawGroup, 
        pathsCount: drawPaths?.length || 0 
      });
      
      // For forceHovered (password typing), create a custom animation that keeps lines visible
      const tl = gsap.timeline();
      tl.set(drawGroup, { opacity: 0 })
        .set(drawPaths, { opacity: 0 })
        .to(drawGroup, { 
          opacity: 1, 
          duration: 0.3,
          ease: 'power2.out'
        })
        .to(drawPaths, {
          opacity: 1,
          duration: 0.1,
          stagger: 0.08,
          ease: 'power2.out'
        }, 0.2)
        .to(drawPaths, {
          opacity: 0.7, // Keep them visible but slightly dimmed
          duration: 0.1,
          stagger: 0.05,
          ease: 'power2.inOut'
        }, 1.8);
        // Don't fade the draw group back to 0 - keep it visible!
      
      tl.play();
    } else if (!forceHovered && timelineRef.current) {
      // When forceHovered becomes false, fade out the lines
      const svg = buttonRef.current?.querySelector('#fingerprint-svg');
      const drawGroup = svg?.querySelector('.draw');
      const drawPaths = svg?.querySelectorAll('.draw path');
      
      if (drawGroup && drawPaths) {
        gsap.to(drawGroup, { 
          opacity: 0, 
          duration: 0.4,
          ease: 'power2.in'
        });
      }
    }
  }, [forceHovered, isScanning]);

  return (
    <div className="fingerprint-container flex items-center justify-center relative">
      <button
        ref={buttonRef}
        className={`fingerprint-button relative w-14 h-14 rounded-full outline-none border-none text-transparent transition-all duration-700 ease-in-out flex items-center justify-center bg-gray-100 ${
          shouldShowHovered || isScanning
            ? 'shadow-inner-pressed' 
            : 'shadow-neumorphic'
        }`}
        style={{
          boxShadow: shouldShowHovered || isScanning 
            ? 'inset 5px 5px 10px rgba(55, 84, 170, 0.15), inset -5px -5px 15px white, 0px 0px 3px rgba(255, 255, 255, 0.2)'
            : 'inset 0 0 10px rgba(55, 84, 170, 0), inset 0 0 15px rgba(255, 255, 255, 0), 7px 7px 12px rgba(55, 84, 170, 0.15), -7px -7px 16px white, inset 0px 0px 3px rgba(255, 255, 255, 0.2)'
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        disabled={isScanning}
        type="button"
      >
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          id="fingerprint-svg" 
          viewBox="0 0 103.051 102"
          className={`w-8 h-8 transition-opacity duration-300 ${
            shouldShowHovered || isScanning ? 'opacity-100' : 'opacity-70'
          }`}
          style={{
            filter: 'drop-shadow(-1px -1px 1px rgba(55, 84, 170, 0.2))'
          }}
        >
          <defs>
            <linearGradient id="scan-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style={{stopColor: '#00ffff', stopOpacity: 1}} />
              <stop offset="50%" style={{stopColor: '#0088ff', stopOpacity: 0.9}} />
              <stop offset="100%" style={{stopColor: '#00ffff', stopOpacity: 1}} />
            </linearGradient>
          </defs>
          
          {/* Static fingerprint lines */}
          <g className="prints" stroke="#7C8DB5" fill="none" strokeLinecap="round" strokeMiterlimit="10" strokeWidth="2">
            <path d="M13.1 52.786s4.367-1.106 4.725-10.829 4.841-22.651 9.107-25.389"/>
            <path d="M28.984 14.686S40.423-.54 66.58 4.026"/>
            <path d="M75.173 11.689a43.984 43.984 0 00-19.836-3.077c-9.059.522-17.207 3.674-24.463 12.261-8.447 9.995-8.456 22.215-7.789 31.5.457 6.372-7.166 9.01-9.363 9.326"/>
            <path d="M82.387 84.332a4.85 4.85 0 01-1.987-3.344c-.423-2.428 1.032-9.714 2.486-13.691s3.346-12.64 3.427-16.456a32.465 32.465 0 00-.624-6.964"/>
            <path d="M75.383 18.957S86.59 26.26 88.491 39"/>
            <path d="M72.031 17s-19.474-9.522-35.118 4.62"/>
            <path d="M34.832 24.532s-2.749 3.991-2.5 4.091"/>
            <path d="M30.531 32.956s-2.172 9.127-2.224 13.506a87 87 0 01-.422 10.347c-.352 1.971-2.323 7.827-11.826 11.129"/>
            <path d="M16.845 74.418s6.676-3.673 8.717-5.643"/>
            <path d="M30.531 62.637a10.878 10.878 0 003.454-6.445c.751-4.334-.281-8.932 0-12.217s1.231-15.111 11.08-20.836 21.055-3.191 25.636 0 10.717 8.937 11.236 18.045a58 58 0 01-2.214 17.947"/>
            <path d="M19.692 81.044s12.7-9.13 16.077-15.873 4.692-9.9 4.223-14.33-.351-12.689 2.722-17.885a17.446 17.446 0 0110.815-7.673"/>
            <path d="M58.243 24.847a11.342 11.342 0 015.484.855"/>
            <path d="M67.241 27.317s6.887 3.331 7.932 10.463 1.046 13.234-.643 18.02-6.224 20.672-7.289 23.851S63.976 97.159 68.83 99.1"/>
            <path d="M78.178 65.209s-4.211 14.242-4.68 18.56-1.06 7.231 1.675 9.854"/>
            <path d="M60.167 102.915s-2.767-3.358-2.884-10.887a31.772 31.772 0 013.732-14.923c.845-1.689 6.57-15.079 7.884-20.913s1.838-14.646.45-19.2-5.143-7-12.182-6.34S48.392 34.4 47.148 37.5s.165 9.87-.492 15.955S43 68.1 34.832 75.885 22.953 86.63 22.953 86.63"/>
            <path d="M26.36 91.114s9.2-8.1 14.1-12.883 11.32-15.674 11.949-22.337-.887-11.87.117-14.71 3.046-5.468 6.049-5 5.529 1.5 5.768 7.977-3.516 17.926-3.516 17.926c-1.22 2.441-9.722 22.525-10.164 26.373"/>
            <path d="M51.884 104.791s-2.1-6.2-1.974-9.762"/>
            <path d="M40.274 100.944a20.083 20.083 0 010-8.916c1.1-4.97 4.412-8.916 6.335-11.638s7.537-10.418 9.658-19.522"/>
            <path d="M58.34 43.109s.524 7.441-.891 13.068"/>
          </g>
          
          {/* Animated scan lines - now with opacity-based animation */}
          <g className="draw" stroke="url(#scan-gradient)" fill="none" strokeLinecap="round" strokeMiterlimit="10" strokeWidth="2.5" opacity="0">
            <path d="M13.1 52.786s4.367-1.106 4.725-10.829 4.841-22.651 9.107-25.389" opacity="0"/>
            <path d="M28.984 14.686S40.423-.54 66.58 4.026" opacity="0"/>
            <path d="M75.173 11.689a43.984 43.984 0 00-19.836-3.077c-9.059.522-17.207 3.674-24.463 12.261-8.447 9.995-8.456 22.215-7.789 31.5.457 6.372-7.166 9.01-9.363 9.326" opacity="0"/>
            <path d="M82.387 84.332a4.85 4.85 0 01-1.987-3.344c-.423-2.428 1.032-9.714 2.486-13.691s3.346-12.64 3.427-16.456a32.465 32.465 0 00-.624-6.964" opacity="0"/>
            <path d="M75.383 18.957S86.59 26.26 88.491 39" opacity="0"/>
            <path d="M72.031 17s-19.474-9.522-35.118 4.62" opacity="0"/>
            <path d="M34.832 24.532s-2.749 3.991-2.5 4.091" opacity="0"/>
            <path d="M30.531 32.956s-2.172 9.127-2.224 13.506a87 87 0 01-.422 10.347c-.352 1.971-2.323 7.827-11.826 11.129" opacity="0"/>
            <path d="M16.845 74.418s6.676-3.673 8.717-5.643" opacity="0"/>
            <path d="M30.531 62.637a10.878 10.878 0 003.454-6.445c.751-4.334-.281-8.932 0-12.217s1.231-15.111 11.08-20.836 21.055-3.191 25.636 0 10.717 8.937 11.236 18.045a58 58 0 01-2.214 17.947" opacity="0"/>
            <path d="M19.692 81.044s12.7-9.13 16.077-15.873 4.692-9.9 4.223-14.33-.351-12.689 2.722-17.885a17.446 17.446 0 0110.815-7.673" opacity="0"/>
            <path d="M58.243 24.847a11.342 11.342 0 015.484.855" opacity="0"/>
            <path d="M67.241 27.317s6.887 3.331 7.932 10.463 1.046 13.234-.643 18.02-6.224 20.672-7.289 23.851S63.976 97.159 68.83 99.1" opacity="0"/>
            <path d="M78.178 65.209s-4.211 14.242-4.68 18.56-1.06 7.231 1.675 9.854" opacity="0"/>
            <path d="M60.167 102.915s-2.767-3.358-2.884-10.887a31.772 31.772 0 013.732-14.923c.845-1.689 6.57-15.079 7.884-20.913s1.838-14.646.45-19.2-5.143-7-12.182-6.34S48.392 34.4 47.148 37.5s.165 9.87-.492 15.955S43 68.1 34.832 75.885 22.953 86.63 22.953 86.63" opacity="0"/>
            <path d="M26.36 91.114s9.2-8.1 14.1-12.883 11.32-15.674 11.949-22.337-.887-11.87.117-14.71 3.046-5.468 6.049-5 5.529 1.5 5.768 7.977-3.516 17.926-3.516 17.926c-1.22 2.441-9.722 22.525-10.164 26.373" opacity="0"/>
            <path d="M51.884 104.791s-2.1-6.2-1.974-9.762" opacity="0"/>
            <path d="M40.274 100.944a20.083 20.083 0 010-8.916c1.1-4.97 4.412-8.916 6.335-11.638s7.537-10.418 9.658-19.522" opacity="0"/>
            <path d="M58.34 43.109s.524 7.441-.891 13.068" opacity="0"/>
          </g>
        </svg>
        
        {/* Circular divit below button */}
        <div 
          className="absolute bg-gray-100 rounded-full w-2.5 h-2.5 transition-all duration-300"
          style={{
            top: 'calc(100% + 3px)',
            left: '50%',
            transform: 'translateX(-50%)',
            boxShadow: 'inset 1.5px 1.5px 3px rgba(55, 84, 170, 0.15), inset -1.5px -1.5px 3px white, 0px 0px 2px rgba(255, 255, 255, 0.2)',
            opacity: shouldShowHovered ? 0.8 : 0.6
          }}
        />
        
        {/* Glowing indicator light */}
        <div 
          className={`absolute bg-white rounded-full w-0.5 h-0.5 z-10 transition-all duration-300 ${
            isScanning ? 'animate-pulse' : ''
          }`}
          style={{
            top: 'calc(100% + 6px)',
            left: '50%',
            transform: 'translateX(-50%)',
            boxShadow: isScanning
              ? `inset 0px 0px 1px #00ffff, 
                 0px 0px 2px #00ffff, 
                 0px 0px 3px #00ffff, 
                 0px 0px 4px #00ffff,
                 0px 0px 5px #00ffff,
                 0px 0px 6px #00ffff,
                 0px 0px 7px #00ffff,
                 0px 0px 15px #00ffff,
                 0px 0px 10px #00ffff`
              : shouldShowHovered
                ? `inset 0px 0px 1px #ff99ac, 
                   0px 0px 2px #ff99ac, 
                   0px 0px 3px #ff99ac, 
                   0px 0px 4px #ff99ac,
                   0px 0px 5px #ff99ac`
                : 'inset 0px 0px 1px rgba(255, 153, 172, 0.3), 0px 0px 2px rgba(255, 153, 172, 0.3)'
          }}
        />
      </button>
    </div>
  );
} 