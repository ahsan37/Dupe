import PropTypes from 'prop-types'
import { motion } from 'framer-motion'

const CognitiveSilhouette = ({ isSettled }) => {
  const silhouetteVariants = {
    initial: {
      opacity: 0,
      scale: 0.95,
      filter: 'blur(20px)'
    },
    breathing: {
      opacity: [0.3, 0.5, 0.3],
      scale: [1, 1.02, 1],
      filter: ['blur(16px)', 'blur(12px)', 'blur(16px)'],
      transition: {
        duration: 5,
        repeat: Infinity,
        ease: 'easeInOut'
      }
    },
    settled: {
      opacity: 0.15,
      scale: 1,
      filter: 'blur(16px)',
      transition: { duration: 2, ease: 'easeOut' }
    }
  }

  return (
    <motion.div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <motion.div
        className="w-[500px] h-[500px] rounded-full bg-[var(--color-accent)]"
        variants={silhouetteVariants}
        initial="initial"
        animate={isSettled ? 'settled' : 'breathing'}
      />
    </motion.div>
  )
}

CognitiveSilhouette.propTypes = {
  isSettled: PropTypes.bool
}

CognitiveSilhouette.defaultProps = {
  isSettled: false
}

export default CognitiveSilhouette
