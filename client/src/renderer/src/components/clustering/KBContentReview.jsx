import { useState } from 'react'
import PropTypes from 'prop-types'
import {
  FiCheck,
  FiX,
  FiFileText,
  FiChevronLeft,
  FiChevronRight,
  FiMove,
  FiPlus,
  FiChevronDown,
  FiChevronUp,
  FiArrowLeft
} from 'react-icons/fi'

// eslint-disable-next-line prettier/prettier
export default function KBContentReview({kbs, onRejectItem, onMoveItem, onCreateKBFromItems, onFinalize, onGoBack}) {
  const [currentKBIndex, setCurrentKBIndex] = useState(0)
  const [selectedItems, setSelectedItems] = useState(new Set())
  const [showMoveModal, setShowMoveModal] = useState(false)
  const [itemToMove, setItemToMove] = useState(null)
  const [expandedItems, setExpandedItems] = useState(new Set())

  // New KB creation states
  const [showCreateKBModal, setShowCreateKBModal] = useState(false)
  const [newKBName, setNewKBName] = useState('')

  const currentKB = kbs[currentKBIndex]
  const hasNextKB = currentKBIndex < kbs.length - 1
  const hasPrevKB = currentKBIndex > 0

  const handleNextKB = () => {
    if (hasNextKB) {
      setCurrentKBIndex(currentKBIndex + 1)
      setSelectedItems(new Set())
      setExpandedItems(new Set())
    }
  }

  const handlePrevKB = () => {
    if (hasPrevKB) {
      setCurrentKBIndex(currentKBIndex - 1)
      setSelectedItems(new Set())
      setExpandedItems(new Set())
    }
  }

  const handleSelectItem = (itemId) => {
    setSelectedItems((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(itemId)) {
        newSet.delete(itemId)
      } else {
        newSet.add(itemId)
      }
      return newSet
    })
  }

  const handleExpandItem = (itemId) => {
    setExpandedItems((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(itemId)) {
        newSet.delete(itemId)
      } else {
        newSet.add(itemId)
      }
      return newSet
    })
  }

  const handleBulkReject = () => {
    selectedItems.forEach((itemId) => {
      onRejectItem(currentKB.id, itemId)
    })
    setSelectedItems(new Set())
  }

  const handleMoveClick = (item) => {
    setItemToMove(item)
    setShowMoveModal(true)
  }

  const handleMoveToKB = (targetKBId) => {
    if (itemToMove) {
      onMoveItem(currentKB.id, itemToMove.id, targetKBId)
      setItemToMove(null)
      setShowMoveModal(false)
    }
  }

  const handleCreateNewKB = () => {
    if (selectedItems.size > 0) {
      setNewKBName('')
      setShowCreateKBModal(true)
    }
  }

  const handleConfirmCreateKB = () => {
    if (selectedItems.size > 0 && newKBName.trim()) {
      const itemsToMove = currentKB.items.filter((item) => selectedItems.has(item.id))
      onCreateKBFromItems(itemsToMove, currentKB.id, newKBName.trim())
      setSelectedItems(new Set())
      setShowCreateKBModal(false)
      setNewKBName('')
    }
  }

  const isLastKB = currentKBIndex === kbs.length - 1
  const allKBsReviewed = true // TODO: Track actual review status

  return (
    <div className="min-h-screen bg-stone-800 p-5 flex flex-col">
      <div className="flex-1 rounded-[20px] bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 p-10 flex flex-col">
        <div className="max-w-3xl mx-auto flex-1 flex flex-col w-full">
          <div className="text-center mb-8">
            <div className="mt-5 mb-2">
              <h1 className="text-3xl font-light text-stone-700">Curate Your Knowledge</h1>
              <div className="w-16 h-0.5 mx-auto mt-3" style={{ backgroundColor: '#62add1' }}></div>
            </div>
            <p className="text-stone-600 text-lg mb-2">
              Review and organize the content in each knowledge base
            </p>
            <div className="flex items-center justify-center gap-4 mb-4">
              {/* <div className="inline-flex items-center gap-2 px-3 py-1 bg-stone-600/20 rounded-full border border-stone-600/30">
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: '#62add1' }}
                ></div>
                <span className="text-stone-600 text-sm">
                  KB {currentKBIndex + 1} of {kbs.length}
                </span>
              </div> */}
            </div>
          </div>

          {/* Bulk Actions */}
          {selectedItems.size > 0 && (
            <div className="mb-10 flex justify-center">
              <div className="inline-flex items-center gap-10 bg-stone-500/10 rounded-full p-6 pt-3 pb-3">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: '#62add1' }}
                  ></div>
                  <span className="text-stone-700 font-light text-sm">
                    {selectedItems.size} selected
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleBulkReject}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-stone-700 hover:text-white border border-stone-500 hover:border-stone-400 rounded-full text-xs transition-colors"
                  >
                    <FiX size={12} />
                    Remove
                  </button>
                  <button
                    onClick={handleCreateNewKB}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-white rounded-full text-xs transition-colors"
                    style={{ backgroundColor: '#62add1' }}
                    onMouseEnter={(e) => {
                      e.target.style.backgroundColor = '#4a8fb8'
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.backgroundColor = '#62add1'
                    }}
                  >
                    <FiPlus size={12} />
                    New KB
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* KB Navigation */}
          <div
            className="flex items-center justify-between mb-8 rounded-xl p-3 pt-2 pb-2 border-1 border-stone-700"
            // style={{ borderColor: '#62add1' }}
          >
            <button
              onClick={handlePrevKB}
              disabled={!hasPrevKB}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-stone-700 text-stone-700 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-stone-100 transition-colors"
            >
              <FiChevronLeft size={14} />
              Previous
            </button>

            <div className="text-center flex-1 mx-6">
              <h2 className="text-xl font-light text-stone-700">{currentKB?.name}</h2>
              <p className="text-stone-600 text-sm">
                {currentKB?.itemCount ?? (currentKB?.items?.length || 0)} items
              </p>
            </div>

            <button
              onClick={handleNextKB}
              disabled={!hasNextKB}
              className="flex items-center gap-1.5 px-4 py-2 bg-stone-700 border-2 text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:border-[#62add1] transition-colors"
            >
              Next
              <FiChevronRight size={14} />
            </button>
          </div>

          {/* Content Items */}
          <div className="space-y-5 mb-8">
            {currentKB?.items?.map((item) => {
              const isSelected = selectedItems.has(item.id)

              return (
                <div
                  key={item.id}
                  className={`p-6 rounded-xl border-2 transition-all ${
                    isSelected ? 'bg-blue-50/30' : 'bg-white/30'
                  }`}
                  style={{
                    borderColor: '#62add1'
                  }}
                >
                  <div className="flex items-start gap-4">
                    <button
                      onClick={() => handleSelectItem(item.id)}
                      className={`mt-1 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                        isSelected ? 'text-white' : 'border-stone-400 hover:border-stone-500'
                      }`}
                      style={
                        isSelected
                          ? {
                              borderColor: '#62add1',
                              backgroundColor: '#62add1'
                            }
                          : {}
                      }
                    >
                      {isSelected && <div className="w-3 h-3 bg-white rounded-sm" />}
                    </button>

                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <FiFileText size={16} className="text-stone-600" />
                        <h3 className="font-medium text-stone-700">
                          {item.title || 'Untitled Item'}
                        </h3>
                        <button
                          onClick={() => handleExpandItem(item.id)}
                          className="ml-auto p-1 text-stone-600 hover:text-stone-700 transition-colors"
                          title={
                            expandedItems.has(item.id) ? 'Collapse' : 'Expand to see full content'
                          }
                        >
                          {expandedItems.has(item.id) ? (
                            <FiChevronUp size={16} />
                          ) : (
                            <FiChevronDown size={16} />
                          )}
                        </button>
                      </div>
                      <div className="text-stone-600 text-sm leading-relaxed">
                        {expandedItems.has(item.id) ? (
                          <div>
                            {(item.from || item.date) && (
                              <div className="text-[11px] text-stone-500 mb-1">
                                {item.from ? `From: ${item.from}` : ''}
                                {item.from && item.date ? ' • ' : ''}
                                {item.date ? `Date: ${item.date}` : ''}
                              </div>
                            )}
                            <div className="whitespace-pre-wrap">
                              {item.content || item.preview || 'No content available'}
                            </div>
                          </div>
                        ) : (
                          <p className="line-clamp-3">
                            {item.preview || item.content || 'No preview available'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => onRejectItem(currentKB.id, item.id)}
                        className="p-2 rounded transition-colors"
                        style={{ color: '#6b7280' }}
                        onMouseEnter={(e) => {
                          e.target.style.color = '#4b5563'
                          e.target.style.backgroundColor = 'rgba(107, 114, 128, 0.1)'
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.color = '#6b7280'
                          e.target.style.backgroundColor = 'transparent'
                        }}
                        title="Remove item"
                      >
                        <FiX size={16} />
                      </button>
                      <button
                        onClick={() => handleMoveClick(item)}
                        className="p-2 rounded transition-colors"
                        style={{ color: '#62add1' }}
                        onMouseEnter={(e) => {
                          e.target.style.color = '#4a8fb8'
                          e.target.style.backgroundColor = 'rgba(98, 173, 209, 0.1)'
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.color = '#62add1'
                          e.target.style.backgroundColor = 'transparent'
                        }}
                        title="Move to different KB"
                      >
                        <FiMove size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}

            {(!currentKB?.items || currentKB.items.length === 0) && (
              <div className="text-center py-12 text-stone-600">
                <FiFileText size={48} className="mx-auto mb-4 opacity-50" />
                <p>No items in this knowledge base</p>
              </div>
            )}
          </div>

          {/* Bottom Actions */}
          <div className="mt-auto pt-8">
            <div className="flex items-center justify-center gap-4 mb-8">
              {/* Back to Structure Review Button */}
              {onGoBack && (
                <button
                  onClick={onGoBack}
                  className="flex items-center gap-2 px-8 py-3 rounded-lg transition-colors font-medium text-white bg-stone-700 hover:bg-stone-500"
                >
                  <FiArrowLeft size={16} />
                  Back to Structure Review
                </button>
              )}

              {/* Complete Setup Button (only show on last KB) */}
              {isLastKB && allKBsReviewed && (
                <button
                  onClick={onFinalize}
                  className="flex items-center gap-2 px-8 py-3 rounded-lg transition-colors font-medium text-white"
                  style={{ backgroundColor: '#62add1' }}
                  onMouseEnter={(e) => {
                    e.target.style.backgroundColor = '#4a8fb8'
                    e.target.style.transform = 'translateY(-1px)'
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.backgroundColor = '#62add1'
                    e.target.style.transform = 'translateY(0px)'
                  }}
                >
                  Complete Setup
                  <FiCheck size={16} />
                </button>
              )}
            </div>
          </div>

          {showMoveModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div
                className="bg-gradient-to-br from-amber-50/90 via-stone-50 to-yellow-50/70 rounded-lg p-6 max-w-md w-full mx-4 border-3"
                style={{ borderColor: '#62add1' }}
              >
                <h3 className="text-lg font-medium mb-4 text-stone-700">Move Item</h3>
                <p className="text-stone-600 text-sm mb-4">
                  Choose which knowledge base to move &quot;{itemToMove?.title}&quot; to:
                </p>
                <div className="space-y-2 mb-6">
                  {kbs
                    .filter((kb) => kb.id !== currentKB.id)
                    .map((kb) => (
                      <button
                        key={kb.id}
                        onClick={() => handleMoveToKB(kb.id)}
                        className="w-full text-left p-3 bg-white hover:bg-stone-50 rounded-lg border border-stone-300 hover:border-stone-400 transition-colors"
                      >
                        <div className="font-medium text-stone-700">{kb.name}</div>
                        <div className="text-stone-600 text-sm">
                          {kb.itemCount ?? (kb.items?.length || 0)} items
                        </div>
                      </button>
                    ))}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowMoveModal(false)}
                    className="flex-1 px-4 py-2 bg-stone-600 hover:bg-stone-700 rounded transition-colors text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Create New KB Modal */}
          {showCreateKBModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div
                className="bg-gradient-to-br from-amber-50/90 via-stone-50 to-yellow-50/70 p-6 rounded-lg max-w-md w-full mx-4 border-3"
                style={{ borderColor: '#62add1' }}
              >
                <h3 className="text-lg font-semibold mb-4 text-stone-700">
                  Create New Knowledge Base
                </h3>
                <p className="text-stone-600 mb-4">
                  Creating a new knowledge base with {selectedItems.size} selected item
                  {selectedItems.size !== 1 ? 's' : ''}.
                </p>

                <div className="mb-6">
                  <label className="block text-sm font-medium mb-2 text-stone-700">
                    Knowledge Base Name
                  </label>
                  <input
                    type="text"
                    value={newKBName}
                    onChange={(e) => setNewKBName(e.target.value)}
                    placeholder="Enter a descriptive name..."
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-stone-700 placeholder-stone-500 focus:outline-none focus:border-stone-500"
                    style={{ borderColor: '#62add1' }}
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newKBName.trim()) {
                        handleConfirmCreateKB()
                      } else if (e.key === 'Escape') {
                        setShowCreateKBModal(false)
                      }
                    }}
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setShowCreateKBModal(false)}
                    className="flex-1 px-4 py-2 bg-stone-600 hover:bg-stone-700 rounded transition-colors text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmCreateKB}
                    disabled={!newKBName.trim()}
                    className="flex-1 px-4 py-2 disabled:bg-stone-500 disabled:cursor-not-allowed rounded transition-colors text-white"
                    style={{ backgroundColor: newKBName.trim() ? '#62add1' : '' }}
                    onMouseEnter={(e) => {
                      if (newKBName.trim()) e.target.style.backgroundColor = '#4a8fb8'
                    }}
                    onMouseLeave={(e) => {
                      if (newKBName.trim()) e.target.style.backgroundColor = '#62add1'
                    }}
                  >
                    Create KB
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

KBContentReview.propTypes = {
  kbs: PropTypes.array.isRequired,
  onRejectItem: PropTypes.func.isRequired,
  onMoveItem: PropTypes.func.isRequired,
  onCreateKBFromItems: PropTypes.func.isRequired,
  onFinalize: PropTypes.func.isRequired,
  onGoBack: PropTypes.func
}
