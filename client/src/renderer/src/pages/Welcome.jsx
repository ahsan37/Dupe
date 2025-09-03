// import { useNavigate } from 'react-router-dom'
// import { useAuth } from '../hooks/useAuth'
// import { FiShare2 } from 'react-icons/fi'
// import AnimatedCard from '../components/AnimatedCard'
// import { useState } from 'react'
// import { gsap } from 'gsap'

// export default function Welcome() {
//   const navigate = useNavigate()
//   const { user } = useAuth()
//   const [isTransitioning, setIsTransitioning] = useState(false)

//   // Extract first name for display
//   const getFirstName = () => {
//     if (user?.user_metadata?.display_name) {
//       const displayName = user.user_metadata.display_name.trim()
//       if (displayName) {
//         const firstName = displayName.split(' ')[0]
//         return firstName || 'User'
//       }
//     }

//     // Fallback to email username if no display name
//     if (user?.email) {
//       return user.email.split('@')[0] || 'User'
//     }

//     return 'User'
//   }

//   const handleGetStarted = () => {
//     if (isTransitioning) return
//     setIsTransitioning(true)

//     // Create smooth exit animation
//     const tl = gsap.timeline({
//       onComplete: () => navigate('/onboarding-founder-qa')
//     })

//     // Fade out the entire container with a smooth scale
//     tl.to('.welcome-container', {
//       duration: 0.6,
//       opacity: 0,
//       scale: 0.95,
//       ease: 'power2.inOut'
//     })
//   }

//   const handleShare = () => {
//     // TODO: Implement share functionality
//     console.log('Share card functionality to be implemented')
//   }

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-blue-100 via-cyan-50 to-pink-100 flex items-center justify-center p-6">
//       {/* Main White Container */}
//       <div className="welcome-container w-full max-w-5xl bg-white rounded-3xl shadow-2xl shadow-stone-900/10 overflow-hidden">
//         <div className="flex min-h-[600px]">
//           {/* Left Side - Improved spacing and layout */}
//           <div className="flex-[0.45] bg-white p-12 flex flex-col">
//             <div className="max-w-sm pt-8">
//               {/* Welcome heading positioned higher */}
//               <h1 className="text-4xl font-semibold text-stone-900 mb-8 leading-tight">
//                 Welcome to
//                 <br />
//                 Dupe, {getFirstName()}.
//               </h1>

//               {/* More spacing between paragraphs */}
//               <p className="text-stone-600 text-lg mb-6 leading-relaxed">
//                 For the first time ever, your expertise is accessible even when you&apos;re not
//                 around. Your Dupe answers questions and handles tasks, freeing you to focus on the
//                 work that matters most.
//               </p>

//               <p className="text-stone-600 text-lg mb-12 leading-relaxed">
//                 Check out your personalized Dupe card on the right and to start sharing your
//                 knowledge with the world.
//               </p>
//             </div>

//             {/* Button positioned lower with more width */}
//             <div className="mt-auto max-w-sm">
//               <button
//                 onClick={handleGetStarted}
//                 disabled={isTransitioning}
//                 className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white px-8 py-4 rounded-xl font-medium text-lg transition-all duration-200 transform hover:scale-[1.02] disabled:scale-100"
//               >
//                 {isTransitioning ? 'Loading...' : 'Get Started'}
//               </button>
//             </div>
//           </div>

//           {/* Right Side - Slightly Wider, Light Grey Background */}
//           <div className="flex-[0.55] bg-stone-50 p-12 flex flex-col items-center justify-center">
//             {/* Animated Card Component */}
//             <div className="w-full h-full flex items-center justify-center">
//               <AnimatedCard userName={getFirstName()} />
//             </div>

//             {/* Share Button */}
//             <button
//               onClick={handleShare}
//               className="mt-6 flex items-center space-x-2 text-stone-600 hover:text-stone-800 transition-colors"
//             >
//               <FiShare2 className="w-4 h-4" />
//               <span className="text-sm">Share</span>
//             </button>
//           </div>
//         </div>
//       </div>
//     </div>
//   )
// }
