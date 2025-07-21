import PropTypes from 'prop-types'
import { motion } from 'framer-motion'

const ClusterParticle = ({ particle }) => {
  const personality = {
    speed: Math.random() * 6 + 4, // 4-10 seconds (more varied)
    urgency: Math.random(), // 0-1, affects timing and path
    curiosity: Math.random() > 0.8 // 20% chance for curious behavior
  }

  // Curious particles take a slightly wandering path
  const pathPoints = personality.curiosity
    ? [
        particle.startX,
        particle.startX + (Math.random() - 0.5) * 200, // Wander halfway
        particle.endX
      ]
    : [particle.startX, particle.endX]

  return (
    <motion.div
      key={particle.id}
      className="absolute"
      initial={{
        opacity: 0,
        scale: 0.6,
        x: particle.startX,
        y: particle.startY
      }}
      animate={{
        opacity: [0, 0.95 + personality.urgency * 0.05, 1, 0.7 + personality.urgency * 0.2],
        scale: [0.6, 1, 1],
        x: pathPoints,
        y: personality.curiosity
          ? [particle.startY, particle.startY + (Math.random() - 0.5) * 150, particle.endY]
          : particle.endY
      }}
      transition={{
        duration: personality.speed,
        repeat: Infinity, // Never stop animating
        repeatType: 'reverse', // Go back and forth: start -> end -> start -> end
        ease: personality.curiosity ? 'easeInOut' : [0.25, 0.46, 0.45, 0.94],
        opacity: {
          times: [0, 0.15, 0.85, 1],
          duration: personality.speed,
          repeat: Infinity,
          repeatType: 'reverse',
          ease: 'easeOut'
        },
        x: {
          duration: personality.speed,
          repeat: Infinity,
          repeatType: 'reverse',
          ease: personality.curiosity ? 'easeInOut' : [0.25, 0.46, 0.45, 0.94]
        },
        y: {
          duration: personality.speed,
          repeat: Infinity,
          repeatType: 'reverse',
          ease: personality.curiosity ? 'easeInOut' : [0.25, 0.46, 0.45, 0.94]
        }
      }}
    >
      <motion.div
        className={`w-full h-full rounded-full ${
          personality.urgency > 0.7
            ? 'bg-[var(--color-accent)] shadow-[0_0_20px_var(--color-accent),_0_0_40px_var(--color-accent)/60]'
            : 'bg-[var(--color-accent)]/95 shadow-[0_0_15px_var(--color-accent),_0_0_30px_var(--color-accent)/50]'
        }`}
        style={{
          width: `${particle.size * (1.2 + personality.urgency * 0.6)}px`,
          height: `${particle.size * (1.2 + personality.urgency * 0.6)}px`
        }}
        animate={{
          x: [0, Math.random() * 20 - 10, Math.random() * 20 - 10, 0],
          y: [0, Math.random() * 20 - 10, Math.random() * 20 - 10, 0],
          scale: personality.urgency > 0.8 ? [1, 1.4, 1] : personality.urgency > 0.5 ? [1, 1.15, 1] : 1
        }}
        transition={{
          duration: Math.random() * 12 + 8,
          repeat: Infinity,
          ease: 'easeInOut',
          repeatType: 'mirror',
          scale: {
            duration: 2,
            repeat: Infinity,
            repeatType: 'reverse'
          }
        }}
      />
    </motion.div>
  )
}

ClusterParticle.propTypes = {
  particle: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    startX: PropTypes.number.isRequired,
    startY: PropTypes.number.isRequired,
    endX: PropTypes.number.isRequired,
    endY: PropTypes.number.isRequired,
    size: PropTypes.number.isRequired
  }).isRequired
}

export default ClusterParticle
