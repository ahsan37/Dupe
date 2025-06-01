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
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-500/20 via-cyan-400/20 to-blue-500/20 rounded-3xl blur-lg opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-500"></div>

        {/* Main search container */}
        <div className="relative bg-white/80 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-xl shadow-slate-900/8 overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-slate-900/12 focus-within:shadow-2xl focus-within:shadow-slate-900/12 group">
          <div className="flex items-center px-5 py-4">
            <div className="flex-shrink-0 mr-4">
              <div className="h-8 w-8 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-sm transition-all duration-300 group-focus-within:scale-105">
                <FiSearch className="text-white" size={16} />
              </div>
            </div>

            <input
              type="text"
              className="flex-1 text-lg placeholder-slate-400 text-slate-800 bg-transparent border-none outline-none font-normal"
              placeholder={placeholder}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
            />

            {query && (
              <button
                onClick={onSearch}
                className="flex-shrink-0 ml-3 h-8 w-8 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 hover:from-blue-50 hover:to-cyan-50 border border-white/50 flex items-center justify-center transition-all duration-200 hover:scale-105 shadow-sm"
              >
                <FiArrowRight
                  className="text-slate-600 hover:text-blue-600 transition-colors duration-200"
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
                className="px-3 py-1.5 text-sm text-slate-500 bg-white/60 backdrop-blur-xl hover:bg-white/80 rounded-2xl border border-white/30 shadow-sm transition-all duration-200 hover:text-slate-700"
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
