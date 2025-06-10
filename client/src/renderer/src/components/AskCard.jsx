// renderer/src/components/SearchCard.jsx
import PropTypes from 'prop-types'
import { FiMessageCircle, FiArrowRight } from 'react-icons/fi'

export default function AskCard({
  query,
  onQueryChange,
  onSearch,
  placeholder,
  showSuggestions = true
}) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      onSearch()
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative group">
        {/* Subtle glow effect */}
        <div
          className="absolute -inset-1 rounded-3xl blur-lg opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-500"
          style={{
            background:
              'linear-gradient(to right, rgba(98, 173, 209, 0.2), rgba(98, 173, 209, 0.2), rgba(98, 173, 209, 0.2))'
          }}
        ></div>

        {/* Main ask container */}
        <div className="relative bg-stone-50/90 backdrop-blur-2xl border border-amber-100/50 shadow-xl shadow-amber-900/15 overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-amber-900/20 focus-within:shadow-2xl focus-within:shadow-amber-900/20 group rounded-3xl">
          <div className="flex items-center px-5 py-4">
            <div className="flex-shrink-0 mr-4">
              <div
                className="rounded-2xl flex items-center justify-center shadow-sm transition-all duration-300 group-focus-within:scale-105 h-8 w-8"
                style={{ backgroundColor: '#62add1' }}
              >
                <FiMessageCircle className="text-white" size={16} />
              </div>
            </div>

            <input
              type="text"
              className="flex-1 placeholder-stone-400 text-stone-800 bg-transparent border-none outline-none font-normal text-lg"
              placeholder={placeholder}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
            />

            {query && (
              <button
                onClick={onSearch}
                disabled={!query.trim()}
                className="flex-shrink-0 ml-3 rounded-2xl bg-gradient-to-br from-stone-100 to-amber-100 border border-amber-100/60 flex items-center justify-center transition-all duration-200 hover:scale-105 shadow-sm h-8 w-8"
                style={{
                  ':hover': {
                    background:
                      'linear-gradient(to bottom right, rgba(98, 173, 209, 0.1), rgba(98, 173, 209, 0.2))'
                  }
                }}
              >
                <FiArrowRight
                  size={16}
                  className="text-stone-600 transition-colors duration-200"
                  style={{ color: query.trim() ? '#62add1' : undefined }}
                />
              </button>
            )}
          </div>
        </div>

        {/* Example questions for testing */}
        {!query && showSuggestions && (
          <div className="mt-4 flex flex-wrap gap-2 justify-center">
            {[
              'What can you help me with?',
              'Summarize the key topics in my knowledge base',
              'What are the main points?'
            ].map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => onQueryChange(suggestion)}
                className="px-3 py-1.5 text-sm text-stone-500 bg-stone-100/70 backdrop-blur-xl hover:bg-stone-200/80 rounded-2xl border border-amber-100/40 shadow-sm transition-all duration-200 hover:text-stone-700 hover:scale-105"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

AskCard.propTypes = {
  query: PropTypes.string.isRequired,
  onQueryChange: PropTypes.func.isRequired,
  onSearch: PropTypes.func.isRequired,
  placeholder: PropTypes.string.isRequired,
  showSuggestions: PropTypes.bool
}
