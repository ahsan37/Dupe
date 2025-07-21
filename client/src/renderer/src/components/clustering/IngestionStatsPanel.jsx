import PropTypes from 'prop-types';
import { motion } from 'framer-motion';

const IngestionStatsPanel = ({ stats, isVisible }) => {
  if (!isVisible) return null;

  return (
    <motion.div
      className="absolute top-20 left-8 bg-black/30 backdrop-blur-lg border border-white/10 rounded-xl p-4 w-64 z-20"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <h4 className="font-semibold text-sm text-white mb-3">System Status</h4>
      <ul className="space-y-2 text-xs text-stone-300">
        <li className="flex justify-between">
          <span>Messages Processed</span>
          <span className="font-mono text-stone-200">{stats.processed}</span>
        </li>
        <li className="flex justify-between">
          <span>Deduplicated</span>
          <span className="font-mono text-stone-200">{stats.deduplicated}</span>
        </li>
        <li className="flex justify-between">
          <span>Themes Emerging</span>
          <span className="font-mono text-stone-200">{stats.themes}</span>
        </li>
      </ul>
    </motion.div>
  );
};

IngestionStatsPanel.propTypes = {
  stats: PropTypes.shape({
    processed: PropTypes.number.isRequired,
    deduplicated: PropTypes.number.isRequired,
    themes: PropTypes.number.isRequired,
  }).isRequired,
  isVisible: PropTypes.bool.isRequired,
};

export default IngestionStatsPanel; 