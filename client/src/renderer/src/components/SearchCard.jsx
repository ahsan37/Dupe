// renderer/src/components/SearchCard.jsx
import PropTypes from 'prop-types'
import { FiSearch, FiArrowRight } from 'react-icons/fi'

export default function SearchCard({ query, onQueryChange, onSearch, placeholder }) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      onSearch()
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative group">
        {/* Subtle glow effect */}
        <div className="absolute -inset-1 bg-gradient-to-r from-sky-400/20 via-sky-500/20 to-sky-400/20 rounded-3xl blur-lg opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-500"></div>

        {/* Main search container */}
        <div className="relative bg-stone-50/90 backdrop-blur-2xl rounded-3xl border border-amber-100/50 shadow-xl shadow-amber-900/15 overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-amber-900/20 focus-within:shadow-2xl focus-within:shadow-amber-900/20 group">
          <div className="flex items-center px-5 py-4">
            <div className="flex-shrink-0 mr-4">
              <div className="h-8 w-8 rounded-2xl bg-sky-400 flex items-center justify-center shadow-sm transition-all duration-300 group-focus-within:scale-105">
                <FiSearch className="text-white" size={16} />
              </div>
            </div>

            <input
              type="text"
              className="flex-1 text-lg placeholder-stone-400 text-stone-800 bg-transparent border-none outline-none font-normal"
              placeholder={placeholder}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
            />

            {query && (
              <button
                onClick={onSearch}
                className="flex-shrink-0 ml-3 h-8 w-8 rounded-2xl bg-gradient-to-br from-stone-100 to-amber-100 hover:from-sky-50 hover:to-sky-100 border border-amber-100/60 flex items-center justify-center transition-all duration-200 hover:scale-105 shadow-sm"
              >
                <FiArrowRight
                  className="text-stone-600 hover:text-sky-600 transition-colors duration-200"
                  size={14}
                />
              </button>
            )}
          </div>
        </div>

        {/* Minimal suggestion pills */}
        {!query && (
          <div className="mt-4 flex flex-wrap gap-2 justify-center">
            {['How do I...', 'What is...', 'Explain...', 'Compare...'].map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => onQueryChange(suggestion)}
                className="px-3 py-1.5 text-sm text-stone-500 bg-stone-100/70 backdrop-blur-xl hover:bg-stone-200/80 rounded-2xl border border-amber-100/40 shadow-sm transition-all duration-200 hover:text-stone-700"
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

SearchCard.propTypes = {
  query: PropTypes.string.isRequired,
  onQueryChange: PropTypes.func.isRequired,
  onSearch: PropTypes.func.isRequired,
  placeholder: PropTypes.string.isRequired
}
