import { useMemo } from 'react'
import PropTypes from 'prop-types'
import { motion } from 'framer-motion'
import ClusterConfidenceBadge from './ClusterConfidenceBadge'

const ClusterNodeCard = ({ cluster, isSelected, onClick }) => {
  const isForming = cluster.stage === 'forming'
  const fadeDelay = (cluster.fadeDelay || 0) / 1000 // Convert to seconds

  const cardVariants = {
    hidden: { opacity: 0, scale: 1, y: 0 }, // No scaling, just invisible
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { 
        duration: 2.5, // Much longer, more gentle
        delay: fadeDelay, // Individual timing for each cluster
        ease: [0.23, 1, 0.32, 1], // Very smooth, natural easing
        opacity: { 
          duration: 2.5,
          delay: fadeDelay,
          ease: "easeOut"
        }
      }
    },
    hover: {
      scale: 1.02, // More subtle hover effect
      y: -2, // Gentle lift instead of just scale
      boxShadow: 'var(--elevation-3)',
      transition: { duration: 0.3, ease: "easeOut" }
    }
  }

  const floatVariants = useMemo(
    () => ({
      float: {
        x: [0, Math.random() * 10 - 5, Math.random() * 10 - 5, 0],
        y: [0, Math.random() * 10 - 5, Math.random() * 10 - 5, 0],
        transition: {
          duration: Math.random() * 10 + 10,
          repeat: Infinity,
          ease: 'easeInOut',
          repeatType: 'mirror'
        }
      }
    }),
    []
  )

  return (
    <motion.div
      layoutId={`cluster-${cluster.id}`}
      variants={{ ...cardVariants, ...floatVariants }}
      initial="hidden"
      animate="visible" // All clusters fade in with their individual delays
      whileHover="hover"
      drag
      onDragEnd={() => {}}
      onClick={onClick}
      className={`
        absolute p-4 rounded-2xl cursor-pointer
        bg-stone-800 border 
        transition-all duration-300
        ${isSelected ? 'ring-2 ring-[var(--color-accent)] border-transparent' : 'border-white/10'}
        ${isForming ? 'opacity-70' : 'opacity-100'}
      `}
      style={{
        boxShadow: 'var(--elevation-2)',
        top: cluster.y,
        left: cluster.x
      }}
    >
      <div className="flex flex-col items-start gap-2">
        <h3 className="font-semibold text-sm text-stone-200">{cluster.name}</h3>

        <span className="px-2 py-0.5 text-xs font-medium bg-black/20 text-stone-300 rounded-full">
          {cluster.itemCount} items
        </span>

        <div className="flex flex-wrap gap-1 mt-2">
          {cluster.keyPhrases?.slice(0, 3).map((phrase, index) => (
            <motion.span
              key={phrase}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1, duration: 0.2 }}
              className="px-1.5 py-0.5 text-xs bg-[var(--color-accent-subtle)] text-[var(--color-accent)] rounded"
            >
              {phrase}
            </motion.span>
          ))}
        </div>
        <ClusterConfidenceBadge confidence={cluster.confidence || 0} />
      </div>
    </motion.div>
  )
}

ClusterNodeCard.propTypes = {
  cluster: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    name: PropTypes.string.isRequired,
    itemCount: PropTypes.number.isRequired,
    keyPhrases: PropTypes.arrayOf(PropTypes.string).isRequired,
    confidence: PropTypes.number.isRequired,
    x: PropTypes.number.isRequired,
    y: PropTypes.number.isRequired,
    stage: PropTypes.string,
    fadeDelay: PropTypes.number // Add fadeDelay to PropTypes
  }).isRequired,
  isSelected: PropTypes.bool.isRequired,
  onClick: PropTypes.func.isRequired
}

ClusterNodeCard.defaultProps = {
  isSelected: false
}

export default ClusterNodeCard
