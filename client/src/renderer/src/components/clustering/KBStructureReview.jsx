import { useState } from 'react'
import PropTypes from 'prop-types'
import { FiFileText, FiCheck, FiGitMerge, FiTrash2, FiChevronDown } from 'react-icons/fi'

export default function KBStructureReview({ kbs, onMerge, onDelete, onFinalize }) {
  const [selectedForMerge, setSelectedForMerge] = useState(null)
  const [expandedKB, setExpandedKB] = useState(null)

  const handleMergeClick = (kbId) => {
    if (selectedForMerge === kbId) {
      setSelectedForMerge(null)
    } else if (selectedForMerge) {
      onMerge(selectedForMerge, kbId)
      setSelectedForMerge(null)
    } else {
      setSelectedForMerge(kbId)
    }
  }

  const handlePreview = (kbId) => {
    setExpandedKB(expandedKB === kbId ? null : kbId)
  }

  const getPreviewItems = (items) => {
    return items.slice(0, 3).map((item) => item.title || item.preview?.substring(0, 60) + '...')
  }

  return (
    <div className="min-h-screen bg-stone-800 p-5 flex flex-col">
      <div className="flex-1 rounded-[20px] bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 p-8 flex flex-col">
        <div className="max-w-6xl mx-auto flex-1 flex flex-col">
          <div className="text-center mb-8">
            <div className="mt-5 mb-2">
              <h1 className="text-3xl font-light text-stone-700">Review Your Areas of Expertise</h1>
              <div className="w-16 h-0.5 mx-auto mt-3" style={{ backgroundColor: '#62add1' }}></div>
            </div>
            <p className="text-stone-600 text-lg">
              We&apos;ve organized your content into {kbs.length} knowledge areas. Review and merge, them as needed.
            </p>
            {selectedForMerge && (
              <div className="mt-6 inline-flex items-center gap-2 px-3 py-2 bg-stone-600/20 rounded-full border border-stone-600/30">
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: '#62add1' }}
                ></div>
                <p className="text-stone-600 text-xs">
                  Click another KB to merge with &quot;{kbs.find((kb) => kb.id === selectedForMerge)?.name}&quot;
                </p>
                <button
                  onClick={() => setSelectedForMerge(null)}
                  className="text-xs transition-colors hover:underline ml-1"
                  style={{ color: '#62add1' }}
                  onMouseEnter={(e) => {
                    e.target.style.color = '#4a8fb8'
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.color = '#62add1'
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* KB Grid */}
          <div className="flex-1 flex flex-col">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-7">
              {kbs.map((kb) => {
                const isSelectedForMerge = selectedForMerge === kb.id
                const isExpanded = expandedKB === kb.id

                return (
                  <div
                    key={kb.id}
                    className={`relative p-5 rounded-xl border-2 transition-all ${
                      isSelectedForMerge ? 'border-stone-700' : 'bg-white/30'
                    }`}
                    style={{
                      borderColor: '#62add1'
                    }}
                  >
                    <div className="mb-4">
                      <h3 className="text-lg font-medium text-stone-700">{kb.name}</h3>
                    </div>

                    <div className="flex items-center gap-4 text-sm text-stone-600 mb-4">
                      <div className="flex items-center gap-1">
                        <FiFileText size={14} />
                        <span>{kb.itemCount} items</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handlePreview(kb.id)}
                      className="flex items-center gap-2 text-sm text-stone-600 hover:text-stone-300 mb-4"
                    >
                      <FiChevronDown
                        size={14}
                        className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      />
                      {isExpanded ? 'Hide' : 'Show'} preview content
                    </button>

                    {isExpanded && (
                      <div className="mb-4 p-3 bg-white rounded-xl border-1 border-stone-800">
                        <p className="text-xs text-stone-600 mb-2">Sample items:</p>
                        {getPreviewItems(kb.items).map((item, index) => (
                          <div key={index} className="text-xs text-stone-600 mb-1 truncate">
                            • {item}
                          </div>
                        ))}
                        {kb.itemCount > 3 && (
                          <div className="text-xs text-stone-600">
                            ... and {kb.itemCount - 3} more items
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2 flex-wrap">
                      <button
                        onClick={() => handleMergeClick(kb.id)}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs transition-colors ${
                          isSelectedForMerge || selectedForMerge
                            ? 'text-white'
                            : 'bg-stone-700 text-white hover:bg-stone-300'
                        }`}
                        style={
                          isSelectedForMerge || selectedForMerge
                            ? {
                                backgroundColor: '#62add1'
                              }
                            : {}
                        }
                        onMouseEnter={(e) => {
                          if (isSelectedForMerge || selectedForMerge) {
                            e.target.style.backgroundColor = '#4a8fb8'
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (isSelectedForMerge || selectedForMerge) {
                            e.target.style.backgroundColor = '#62add1'
                          }
                        }}
                      >
                        <FiGitMerge size={12} />
                        Merge
                      </button>

                      {/* <button
                        onClick={() => onSplit(kb.id)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-stone-700 text-white hover:bg-stone-300 rounded text-xs transition-colors"
                      >
                        <FiGitBranch size={12} />
                        Split
                      </button> */}

                      {kbs.length > 1 && (
                        <button
                          onClick={() => onDelete(kb.id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded text-xs transition-colors bg-white border-1 border-stone-800 hover:border-red-500 hover:text-red-500"
                        >
                          <FiTrash2 size={12} />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Bottom section - always at bottom */}
          <div className="mt-auto pt-8">
            <div className="flex items-center justify-center mb-8">
              <button
                onClick={onFinalize}
                className="flex items-center gap-2 px-8 py-3 rounded-lg transition-colors font-medium text-white bg-stone-700 hover:bg-stone-500"
                onMouseEnter={(e) => {
                  //   e.target.style.backgroundColor = '#4a8fb8'
                  e.target.style.transform = 'translateY(-1px)'
                }}
                onMouseLeave={(e) => {
                  //   e.target.style.backgroundColor = '#62add1'
                  e.target.style.transform = 'translateY(0px)'
                }}
              >
                Continue to next step
                <FiCheck size={16} />
              </button>
            </div>

            {/* <div className="text-center">
              <div
                className="inline-flex items-center gap-2 px-3 py-2 bg-stone-600/20 rounded-full border border-stone-600/30"
                style={{ borderLeft: '3px solid #62add1' }}
              >
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
                <p className="text-stone-400 text-sm">
                  <span className="font-medium" style={{ color: '#62add1' }}>
                    Tip:
                  </span>{' '}
                  You can merge similar areas together, or split broad areas into more specific
                  ones.
                </p>
              </div>
            </div> */}
          </div>
        </div>
      </div>
    </div>
  )
}

KBStructureReview.propTypes = {
  kbs: PropTypes.array.isRequired,
  onMerge: PropTypes.func.isRequired,
  // onSplit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onFinalize: PropTypes.func.isRequired
}
