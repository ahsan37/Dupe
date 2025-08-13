import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { motion, AnimatePresence } from 'framer-motion'
import { memo } from 'react'
import ClusterParticle from './ClusterParticle'
import ClusterNodeCard from './ClusterNodeCard'
import CognitiveSilhouette from './CognitiveSilhouette'

// Separate, memoized particle layer that only re-renders when particles change
const ParticleLayer = memo(({ particles }) => {
  return (
    <div className="absolute inset-0 z-30 pointer-events-none">
      {particles.map((particle) => (
        <ClusterParticle key={particle.id} particle={particle} />
      ))}
    </div>
  )
})

ParticleLayer.displayName = 'ParticleLayer'
ParticleLayer.propTypes = {
  particles: PropTypes.array.isRequired
}

const ClusterFormationCanvas = ({ clusters, particles, stage, onSelectCluster }) => {
  const [selectedClusterId, setSelectedClusterId] = useState(null)
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [showPhrase, setShowPhrase] = useState(false)

  const phrases = [
    '… uncovering your areas of expertise',
    '… thinking deeply about your conversations',
    '… grouping related topics',
    '… finding patterns in your content'
  ]

  // Rotate friendly phrases during ingesting/forming for a calm, cohesive vibe
  useEffect(() => {
    if (!(stage === 'ingesting' || stage === 'forming')) return
    const interval = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % phrases.length)
    }, 5500)
    return () => clearInterval(interval)
  }, [stage, phrases.length])

  // Delay the initial appearance by ~2s when entering ingesting/forming
  useEffect(() => {
    if (stage === 'ingesting' || stage === 'forming') {
      setShowPhrase(false)
      const t = setTimeout(() => setShowPhrase(true), 2000)
      return () => clearTimeout(t)
    }
    // Ensure hidden when leaving stage
    setShowPhrase(false)
    return undefined
  }, [stage])

  const handleSelect = (clusterId) => {
    setSelectedClusterId(clusterId)
    onSelectCluster(clusterId)
  }

  return (
    <div className="relative w-full h-screen bg-stone-800 text-stone-500 overflow-hidden">
      <CognitiveSilhouette
        isSettled={stage === 'ingesting' || stage === 'forming' || stage === 'review'}
      />

      <AnimatePresence>
        {/* Stage 1: Arrival Text */}
        {stage === 'arrival' && (
          <motion.div
            key="arrival-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2 }}
            className="absolute inset-0 flex flex-col items-center justify-center text-center z-20"
          >
            <motion.h1
              className="text-2xl font-light text-stone-200 mt-8"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.5 }}
            >
              Bringing your Dupe to life…
            </motion.h1>
            <motion.p
              className="mt-4 text-stone-300 opacity-70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.7 }}
              transition={{ duration: 1, delay: 1.5 }}
            >
              crafting something uniquely you
            </motion.p>
            <motion.div
              className="w-48 h-1 bg-[var(--color-rail-icon)] rounded-full mt-8 overflow-hidden"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 2.5 }}
            >
              <motion.div
                className="h-full bg-[var(--color-accent)] shadow-[0_0_8px_var(--color-accent)]"
                initial={{ width: '0%' }}
                animate={{ width: '8%' }}
                transition={{ duration: 2, delay: 3, ease: 'easeOut' }}
              />
            </motion.div>
          </motion.div>
        )}

        {/* Subtle rotating phrases (top-right) during ingesting/forming */}
        {(stage === 'ingesting' || stage === 'forming') && showPhrase && (
          <motion.div
            key={`corner-phrases-${phraseIndex}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="absolute inset-0 z-20 pointer-events-none"
            aria-live="polite"
          >
            <div className="absolute top-4 right-4">
              <motion.div
                className="text-stone-300 text-sm sm:text-base font-light tracking-wide whitespace-nowrap"
                variants={{
                  show: { transition: { staggerChildren: 0.03 } },
                  hidden: {}
                }}
                initial="hidden"
                animate="show"
              >
                {Array.from(phrases[phraseIndex]).map((char, i) => (
                  <motion.span
                    key={`${phraseIndex}-${i}-${char}`}
                    className="inline-block"
                    variants={{
                      hidden: { opacity: 0, y: 2 },
                      show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: 'easeOut' } }
                    }}
                  >
                    {char === ' ' ? '\u00A0' : char}
                  </motion.span>
                ))}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Particles will now render as long as they exist in state */}
      <ParticleLayer particles={particles} />

      {/* Clusters will now render as long as they exist in state */}
      <div className="absolute inset-0 z-10">
        {clusters.map((cluster) => (
          <ClusterNodeCard
            key={cluster.id}
            cluster={cluster}
            isSelected={selectedClusterId === cluster.id}
            onClick={() => handleSelect(cluster.id)}
          />
        ))}
      </div>

      {/* Ingestion UI */}
      {/* {stage === 'ingesting' && (
        <div className="absolute top-8 left-8 z-40">
          <div
            className="text-sm text-stone-300 bg-black/20 backdrop-blur-md p-2 rounded-lg cursor-pointer hover:bg-black/40 transition-colors"
            onMouseEnter={() => setShowStats(true)}
            onMouseLeave={() => setShowStats(false)}
          >
            What’s happening?
          </div>
          <IngestionStatsPanel stats={stats} isVisible={showStats} />
        </div>
      )} */}
    </div>
  )
}

ClusterFormationCanvas.propTypes = {
  clusters: PropTypes.array.isRequired,
  particles: PropTypes.array.isRequired,
  stage: PropTypes.oneOf(['arrival', 'ingesting', 'forming', 'review']).isRequired,
  onSelectCluster: PropTypes.func.isRequired,
  stats: PropTypes.object.isRequired
}

export default ClusterFormationCanvas
