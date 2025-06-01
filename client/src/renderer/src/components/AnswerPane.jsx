// renderer/src/components/AnswerPane.jsx

import PropTypes from 'prop-types';

export default function AnswerPane({ answerText, onHoverCitation }) {
  // We split on citations of the form "[1]" or "[2]", preserving them in the array
  const tokens = answerText.split(/(\[\d+\])/g);

  return (
    <div className="h-full p-6 overflow-auto">
      <div className="prose prose-slate max-w-none">
        <div className="text-slate-700 leading-relaxed text-base">
          {tokens.map((token, idx) => {
            const match = token.match(/^\[(\d+)\]$/);
            if (match) {
              const citeId = Number(match[1]);
              return (
                <span
                  key={idx}
                  className="inline-flex items-center justify-center w-6 h-6 text-xs font-medium text-white bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full cursor-pointer hover:scale-110 transition-all duration-200 mx-1 hover:shadow-lg"
                  onMouseEnter={() => onHoverCitation(citeId)}
                  onMouseLeave={() => onHoverCitation(null)}
                  title={`Source ${citeId}`}
                >
                  {citeId}
                </span>
              );
            }
            return (
              <span key={idx} className="text-slate-700">
                {token}
              </span>
            );
          })}
        </div>
      </div>
      
      {/* Subtle gradient fade at bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-white to-transparent pointer-events-none"></div>
    </div>
  );
}

AnswerPane.propTypes = {
  answerText: PropTypes.string.isRequired,
  onHoverCitation: PropTypes.func.isRequired,
};
