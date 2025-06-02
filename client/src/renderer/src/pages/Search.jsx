// renderer/src/pages/Search.jsx
import { useState, useEffect } from 'react'
import KBSelector from '../components/KBSelector'
import SearchCard from '../components/SearchCard'
import AnswerPane from '../components/AnswerPane'
import SourcesPane from '../components/SourcesPane'

export default function Search() {
  // Selected KB IDs
  const [selectedKBs, setSelectedKBs] = useState(['kb1'])

  // Mock available KBs - in production, this would come from an API
  const [availableKBs] = useState([
    {
      id: 'kb1',
      name: 'Dupe Alice - Public API Documentation',
      description: 'Comprehensive API docs with examples and best practices',
      documentCount: 234,
      owner: 'Alice Chen',
      isPublic: true,
      isShared: false
    },
    {
      id: 'kb2',
      name: 'Dupe Bob - Customer Support Knowledge Base',
      description: 'Common issues, solutions, and troubleshooting guides',
      documentCount: 567,
      owner: 'Bob Martinez',
      isPublic: false,
      isShared: true
    },
    {
      id: 'kb3',
      name: 'Dupe Sarah - Engineering Best Practices',
      description: 'Code standards, architecture patterns, and team guidelines',
      documentCount: 189,
      owner: 'Sarah Johnson',
      isPublic: false,
      isShared: true
    },
    {
      id: 'kb4',
      name: 'Dupe Mike - Product Requirements & Specs',
      description: 'Product roadmaps, feature specs, and user research',
      documentCount: 142,
      owner: 'Mike Thompson',
      isPublic: false,
      isShared: true
    },
    {
      id: 'kb5',
      name: 'Dupe Emma - Design System & Components',
      description: 'UI components, design tokens, and style guidelines',
      documentCount: 98,
      owner: 'Emma Wilson',
      isPublic: false,
      isShared: true
    },
    {
      id: 'kb6',
      name: 'Dupe David - DevOps & Infrastructure',
      description: 'Deployment guides, monitoring setup, and ops procedures',
      documentCount: 156,
      owner: 'David Lee',
      isPublic: false,
      isShared: true
    }
  ])

  // Query text
  const [query, setQuery] = useState('')

  // Results from your RAG API:
  //   answerText: the LLM answer string (with "[1]" citations in‐line),
  //   citations: array of { id, title, snippet, sourceUrl }
  // For MVP, we'll mock them as empty.
  const [answerText, setAnswerText] = useState('')
  const [citations, setCitations] = useState([])
  const [isSearching, setIsSearching] = useState(false)

  // Which citation ID is hovered, for linking highlight
  const [hoveredCitation, setHoveredCitation] = useState(null)

  // Clear results when selected KBs change
  useEffect(() => {
    setAnswerText('')
    setCitations([])
  }, [selectedKBs])

  // Handler: when user presses Enter or clicks Search, call your /search endpoint
  async function handleSearch() {
    if (!query.trim()) return

    setIsSearching(true)
    try {
      // Example fetch – replace URL with your RAG endpoint
      const response = await fetch('http://localhost:4000/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kbIds: selectedKBs, query })
      })
      const { answer, citations: fetchedCitations } = await response.json()

      // Set states
      setAnswerText(answer)
      setCitations(fetchedCitations)
    } catch (err) {
      console.error('Search error:', err)
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      {/* Main content */}
      <main className="flex-1 overflow-auto">
        {/* Search section */}
        <div
          className={`transition-all duration-1000 ease-out ${answerText ? 'pt-12 pb-8' : 'pt-32 pb-16'}`}
        >
          <div className="mx-auto max-w-4xl px-8">
            {/* Welcome message when no search yet */}
            {!answerText && !isSearching && (
              <div className="text-center mb-5 animate-in slide-in-from-bottom-4 duration-1000">
                <div className="flex items-center justify-center gap-6 mb-8">
                  <h1 className="text-5xl font-light bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent tracking-tight">
                    Ask
                  </h1>
                  <div className="bg-stone-100/80 backdrop-blur-xl rounded-2xl border border-amber-100/40 shadow-lg shadow-amber-900/10">
                    <KBSelector
                      selectedKBs={selectedKBs}
                      onSelectKBs={setSelectedKBs}
                      availableKBs={availableKBs}
                    />
                  </div>
                </div>
                <p className="text-stone-600 text-xl font-light max-w-3xl mx-auto leading-relaxed">
                 ask anyone, anything. anytime.
                </p>
              </div>
            )}

            {/* Compact header when showing results */}
            {(answerText || isSearching) && (
              <div className="flex items-center justify-center gap-4 mb-8 animate-in slide-in-from-top-4 duration-500">
                <h2 className="text-3xl font-light text-stone-800">Search</h2>
                <div className="bg-stone-100/80 backdrop-blur-xl rounded-2xl border border-amber-100/40 shadow-lg shadow-amber-900/10">
                  <KBSelector
                    selectedKBs={selectedKBs}
                    onSelectKBs={setSelectedKBs}
                    availableKBs={availableKBs}
                  />
                </div>
              </div>
            )}

            {/* Search card */}
            <div className="relative mb-12">
              <SearchCard
                query={query}
                onQueryChange={(txt) => setQuery(txt)}
                onSearch={handleSearch}
                placeholder="Ask me anything…"
              />

              {/* Search loading indicator */}
              {isSearching && (
                <div className="absolute -bottom-12 left-1/2 transform -translate-x-1/2">
                  <div className="flex items-center space-x-3 bg-stone-50/95 backdrop-blur-xl rounded-full px-6 py-3 shadow-lg border border-amber-100/30">
                    <div className="animate-spin h-5 w-5 border-2 border-sky-400 border-t-transparent rounded-full"></div>
                    <span className="text-stone-700 font-medium">
                      Searching your knowledge bases...
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Results section */}
        {answerText && (
          <div className="mx-auto max-w-7xl px-8 pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in slide-in-from-bottom-6 duration-1000">
              {/* Answer pane - takes up 2 columns */}
              <div className="lg:col-span-2">
                <div className="bg-stone-50/90 backdrop-blur-2xl rounded-3xl border border-amber-100/40 shadow-xl shadow-amber-900/15 overflow-hidden">
                  <div className="px-8 py-6 border-b border-amber-100/30 bg-gradient-to-r from-stone-100/60 to-transparent">
                    <h2 className="text-xl font-semibold text-stone-800 tracking-tight">Answer</h2>
                  </div>
                  <div className="h-96">
                    <AnswerPane
                      answerText={answerText}
                      onHoverCitation={(id) => setHoveredCitation(id)}
                    />
                  </div>
                </div>
              </div>

              {/* Sources pane */}
              <div className="lg:col-span-1">
                <div className="bg-stone-50/90 backdrop-blur-2xl rounded-3xl border border-amber-100/40 shadow-xl shadow-amber-900/15 overflow-hidden">
                  <div className="px-8 py-6 border-b border-amber-100/30 bg-gradient-to-r from-stone-100/60 to-transparent">
                    <h2 className="text-xl font-semibold text-stone-800 tracking-tight">Sources</h2>
                  </div>
                  <div className="h-96">
                    <SourcesPane citations={citations} hoveredCitation={hoveredCitation} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Empty state when no results */}
        {!answerText && !isSearching && query && (
          <div className="mx-auto max-w-4xl px-8 text-center">
            <div className="bg-stone-50/85 backdrop-blur-2xl rounded-3xl border border-amber-100/40 shadow-xl shadow-amber-900/15 p-16 transition-all duration-500 hover:shadow-2xl">
              <div className="w-20 h-20 mx-auto mb-8 rounded-full bg-gradient-to-br from-stone-100 to-amber-100 flex items-center justify-center shadow-inner">
                <svg
                  className="w-10 h-10 text-stone-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <h3 className="text-2xl font-light text-stone-800 mb-4 tracking-tight">
                Ready to search
              </h3>
              <p className="text-stone-600 text-lg font-light leading-relaxed">
                Press Enter or click search to find answers from your knowledge bases
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
