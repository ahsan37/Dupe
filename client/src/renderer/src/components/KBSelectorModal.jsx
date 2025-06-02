import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'
import { FiSearch, FiX, FiCheck, FiDatabase } from 'react-icons/fi'

export default function KBSelectorModal({
  isOpen,
  onClose,
  selectedKBs,
  onSelectKBs,
  availableKBs
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [tempSelectedKBs, setTempSelectedKBs] = useState(selectedKBs)
  const searchInputRef = useRef(null)

  // Focus search input when modal opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen])

  // Reset temp selection when modal opens
  useEffect(() => {
    if (isOpen) {
      setTempSelectedKBs(selectedKBs)
    }
  }, [isOpen, selectedKBs])

  const handleCancel = () => {
    onClose()
    setSearchQuery('')
  }

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
        setSearchQuery('')
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const filteredKBs = availableKBs.filter(
    (kb) =>
      kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      kb.description?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleToggleKB = (kbId) => {
    setTempSelectedKBs((prev) => {
      if (prev.includes(kbId)) {
        return prev.filter((id) => id !== kbId)
      } else {
        return [...prev, kbId]
      }
    })
  }

  const handleApply = () => {
    onSelectKBs(tempSelectedKBs)
    onClose()
    setSearchQuery('')
  }

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-[100] animate-in fade-in duration-200"
        onClick={handleCancel}
      />

      {/* Modal */}
      <div className="fixed inset-0 flex items-center justify-center z-[110] p-4">
        <div
          className="bg-stone-800 backdrop-blur-2xl rounded-xl shadow-xl border border-stone-700/60 max-w-2xl w-full max-h-[80vh] flex flex-col animate-in slide-in-from-bottom-4 duration-300"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-700/50">
            <h2 className="text-lg font-medium text-stone-100">Select Knowledge Bases</h2>
            <button
              onClick={handleCancel}
              className="p-1.5 hover:bg-stone-700/60 rounded-lg transition-colors duration-200"
            >
              <FiX size={16} className="text-stone-400" />
            </button>
          </div>

          {/* Search bar */}
          <div className="px-6 py-4 border-b border-stone-700/50">
            <div className="relative">
              <FiSearch
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400"
                size={16}
              />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search knowledge bases..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-stone-700/60 border border-stone-600/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400/30 focus:border-sky-400 transition-all duration-200 text-stone-100 placeholder-stone-400 text-sm"
              />
            </div>
          </div>

          {/* KB List */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            {filteredKBs.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-12 h-12 bg-stone-700 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <FiDatabase className="text-stone-400" size={24} />
                </div>
                <p className="text-stone-400 text-sm">No knowledge bases found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredKBs.map((kb) => {
                  const isSelected = tempSelectedKBs.includes(kb.id)
                  return (
                    <div
                      key={kb.id}
                      onClick={() => handleToggleKB(kb.id)}
                      className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                        isSelected
                          ? 'border-sky-400/60 bg-sky-400/10'
                          : 'border-stone-600/60 bg-stone-700/40 hover:border-stone-500/80 hover:bg-stone-700/60'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-medium text-stone-100 mb-1 text-sm">{kb.name}</h3>
                          {kb.description && (
                            <p className="text-xs text-stone-300 mb-2">{kb.description}</p>
                          )}
                          <div className="flex items-center gap-3 text-xs text-stone-400">
                            {kb.documentCount && <span>{kb.documentCount} documents</span>}
                            {kb.owner && <span>By {kb.owner}</span>}
                            {kb.isPublic && (
                              <span className="px-2 py-0.5 bg-green-500/20 text-green-300 rounded-md">
                                Public
                              </span>
                            )}
                            {kb.isShared && (
                              <span className="px-2 py-0.5 bg-sky-500/20 text-sky-300 rounded-md">
                                Shared
                              </span>
                            )}
                          </div>
                        </div>
                        <div
                          className={`ml-4 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                            isSelected ? 'bg-sky-400 border-sky-400' : 'border-stone-500 bg-stone-800'
                          }`}
                        >
                          {isSelected && <FiCheck className="text-white" size={12} />}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-stone-700/50 flex items-center justify-between">
            <div className="text-xs text-stone-400">
              {tempSelectedKBs.length} knowledge base{tempSelectedKBs.length !== 1 ? 's' : ''}{' '}
              selected
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCancel}
                className="px-4 py-2 text-stone-300 hover:bg-stone-700/60 rounded-lg transition-all duration-200 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleApply}
                className="px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                disabled={tempSelectedKBs.length === 0}
              >
                Apply Selection
              </button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  )
}

KBSelectorModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  selectedKBs: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSelectKBs: PropTypes.func.isRequired,
  availableKBs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      description: PropTypes.string,
      documentCount: PropTypes.number,
      owner: PropTypes.string,
      isPublic: PropTypes.bool,
      isShared: PropTypes.bool
    })
  ).isRequired
}
