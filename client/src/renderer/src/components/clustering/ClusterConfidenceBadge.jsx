import PropTypes from 'prop-types';
import { motion } from 'framer-motion';

const ClusterConfidenceBadge = ({ confidence }) => {
  const width = confidence * 100; 

  return (
    <div className="w-full h-1 bg-black/20 rounded-full mt-2 overflow-hidden">
      <motion.div
        className="h-full rounded-full"
        initial={{ width: 0 }}
        animate={{ width: `${width}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        style={{
          background: `linear-gradient(90deg, var(--color-accent-subtle), var(--color-accent))`
        }}
      />
    </div>
  );
};

ClusterConfidenceBadge.propTypes = {
  confidence: PropTypes.number.isRequired,
};

export default ClusterConfidenceBadge;
