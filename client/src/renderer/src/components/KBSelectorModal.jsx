import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'
import {
  FiSearch,
  FiCheck,
  FiDatabase,
  FiUser,
  FiChevronDown,
  FiChevronRight
} from 'react-icons/fi'
import { motion, AnimatePresence } from 'framer-motion'
import { useDupe } from '../hooks/useDupe'

export default function KBSelectorModal({
  isOpen,
  onClose,
  selectedKBs,
  onSelectKBs,
  availableKBs
}) {
  const { dupe } = useDupe()
  const [searchQuery, setSearchQuery] = useState('')
  const [tempSelectedKBs, setTempSelectedKBs] = useState(selectedKBs)
  const [expandedDupes, setExpandedDupes] = useState({}) // Track which dupes are expanded
  const [isMultiSelectEnabled, setIsMultiSelectEnabled] = useState(selectedKBs.length > 1) // Enable multi-select if multiple are already selected
  const searchInputRef = useRef(null)

  // Focus search input when modal opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen])

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setTempSelectedKBs([]) // Start with no selections
      setExpandedDupes({})
      setIsMultiSelectEnabled(selectedKBs.length > 1) // Enable multi-select if multiple are already selected
      setSearchQuery('')
    }
  }, [isOpen, selectedKBs])

  const handleCancel = () => {
    onClose()
    setSearchQuery('')
    setExpandedDupes({})
  }

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        handleCancel()
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen])

  if (!isOpen) return null

  // Group available KBs by owner
  const kbsByOwner = {}
  const currentUserKBs = []

  availableKBs.forEach((kb) => {
    if (kb.is_own) {
      // User's own KBs - owner fields will be null, which is correct
      currentUserKBs.push(kb)
    } else {
      // Connected/shared KBs - these should have owner_display_name populated
      const ownerKey = kb.owner_display_name || 'Unknown User'
      if (!kbsByOwner[ownerKey]) {
        kbsByOwner[ownerKey] = []
      }
      kbsByOwner[ownerKey].push(kb)
    }
  })

  // Create list of all dupes (owners)
  const allDupes = []

  // Add current user first if they have KBs
  if (currentUserKBs.length > 0) {
    allDupes.push({
      name: 'My Dupe',
      displayName: 'My Dupe',
      isCurrentUser: true,
      kbCount: currentUserKBs.length,
      kbs: currentUserKBs,
      avatarUrl: dupe?.avatar_url
    })
  }

  // Add other owners
  Object.entries(kbsByOwner).forEach(([ownerName, kbs]) => {
    // Get avatar from the first KB in this group (all KBs from same owner will have same avatar)
    const avatarUrl = kbs[0]?.owner_avatar_url || ''
    allDupes.push({
      name: ownerName,
      displayName: ownerName,
      isCurrentUser: false,
      kbCount: kbs.length,
      kbs: kbs,
      avatarUrl: avatarUrl
    })
  })

  // Filter dupes and their KBs based on search
  const filteredDupes = allDupes
    .filter((dupe) => {
      const dupeMatches = dupe.displayName.toLowerCase().includes(searchQuery.toLowerCase())
      const kbMatches = dupe.kbs.some(
        (kb) =>
          kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          kb.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
      return dupeMatches || kbMatches
    })
    .map((dupe) => ({
      ...dupe,
      kbs: dupe.kbs.filter(
        (kb) =>
          searchQuery === '' ||
          dupe.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          kb.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }))

  const handleToggleDupe = (dupeName) => {
    setExpandedDupes((prev) => ({
      ...prev,
      [dupeName]: !prev[dupeName]
    }))
  }

  const handleToggleKB = (kbId) => {
    setTempSelectedKBs((prev) => {
      if (isMultiSelectEnabled) {
        // Multi-select mode: toggle selection
        if (prev.includes(kbId)) {
          return prev.filter((id) => id !== kbId)
        } else {
          return [...prev, kbId]
        }
      } else {
        // Single-select mode: replace selection
        if (prev.includes(kbId)) {
          return [] // Deselect if clicking the same one
        } else {
          return [kbId] // Select only this one
        }
      }
    })
  }

  const handleToggleMultiSelect = () => {
    setIsMultiSelectEnabled((prev) => {
      const newValue = !prev
      // If switching to single-select and multiple are selected, keep only the first one
      if (!newValue && tempSelectedKBs.length > 1) {
        setTempSelectedKBs([tempSelectedKBs[0]])
      }
      return newValue
    })
  }

  const handleApply = () => {
    onSelectKBs(tempSelectedKBs)
    onClose()
    setSearchQuery('')
    setExpandedDupes({})
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/50 z-[100]"
          />

          {/* Modal */}
          <div 
            className="fixed inset-0 flex items-center justify-center z-[110] p-4"
            onClick={handleCancel}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ 
                duration: 0.2, 
                ease: [0.4, 0.0, 0.2, 1],
                type: 'tween'
              }}
              className="bg-stone-800 backdrop-blur-2xl rounded-xl shadow-xl border border-stone-700/60 max-w-2xl w-full max-h-[80vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-700/50">
                <h2 className="text-lg font-medium text-stone-100">
                  Choose Dupe{isMultiSelectEnabled ? 's' : ''}
                </h2>

                {/* Multi-select toggle switch */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-stone-400">Single</span>
                  <button
                    onClick={handleToggleMultiSelect}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-sky-400/30 ${
                      isMultiSelectEnabled ? 'bg-sky-400' : 'bg-stone-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform duration-200 ${
                        isMultiSelectEnabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <span className="text-xs text-stone-400">Multi</span>
                </div>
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
                    placeholder="Search for a knowledge space to ask..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-stone-700/60 border border-stone-600/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400/30 focus:border-sky-400 transition-all duration-200 text-stone-100 placeholder-stone-400 text-sm"
                  />
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {filteredDupes.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-12 h-12 bg-stone-700 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <FiUser className="text-stone-400" size={24} />
                    </div>
                    <p className="text-stone-400 text-sm">No people or knowledge spaces found</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredDupes.map((dupe) => {
                      const isExpanded = expandedDupes[dupe.name]
                      return (
                        <div
                          key={dupe.name}
                          className="border border-stone-600/60 rounded-lg bg-stone-700/40"
                        >
                          {/* Dupe Header */}
                          <div
                            onClick={() => handleToggleDupe(dupe.name)}
                            className="p-4 cursor-pointer hover:bg-stone-700/60 transition-all duration-200 rounded-lg"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div
                                  className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden border-2 shadow-lg"
                                  style={{ borderColor: '#62add1' }}
                                >
                                  {dupe.avatarUrl ? (
                                    <img
                                      src={dupe.avatarUrl}
                                      alt={dupe.displayName}
                                      className="w-full h-full object-cover rounded-full"
                                    />
                                  ) : (
                                    <div className="w-full h-full bg-gradient-to-br from-stone-600 to-stone-800 rounded-full flex items-center justify-center">
                                      <span className="text-white font-semibold text-sm">
                                        {dupe.displayName?.charAt(0)?.toUpperCase() || 'U'}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <h3 className="font-medium text-stone-100 text-sm">
                                    {dupe.displayName}
                                  </h3>
                                  <p className="text-xs text-stone-400">
                                    {dupe.kbCount} knowledge space{dupe.kbCount !== 1 ? 's' : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {/* Show count of selected KBs from this dupe */}
                                {(() => {
                                  const selectedFromDupe = dupe.kbs.filter((kb) =>
                                    tempSelectedKBs.includes(kb.id)
                                  ).length
                                  return (
                                    selectedFromDupe > 0 && (
                                      <span className="px-2 py-1 bg-sky-400/20 text-sky-300 rounded-md text-xs font-medium">
                                        {selectedFromDupe} selected
                                      </span>
                                    )
                                  )
                                })()}
                                {isExpanded ? (
                                  <motion.div
                                    animate={{ rotate: 0 }}
                                    initial={{ rotate: -90 }}
                                    transition={{ duration: 0.15 }}
                                  >
                                    <FiChevronDown className="text-stone-400" size={16} />
                                  </motion.div>
                                ) : (
                                  <motion.div
                                    animate={{ rotate: 0 }}
                                    initial={{ rotate: 90 }}
                                    transition={{ duration: 0.15 }}
                                  >
                                    <FiChevronRight className="text-stone-400" size={16} />
                                  </motion.div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Knowledge Spaces List */}
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2, ease: 'easeInOut' }}
                                className="overflow-hidden"
                              >
                                <div className="px-4 pb-4">
                                  <div className="border-t border-stone-600/40 pt-3">
                                    {dupe.kbs.length === 0 ? (
                                      <div className="text-center py-6">
                                        <FiDatabase className="text-stone-500 mx-auto mb-2" size={20} />
                                        <p className="text-stone-500 text-xs">No knowledge spaces found</p>
                                      </div>
                                    ) : (
                                      <div className="space-y-2">
                                        {dupe.kbs.map((kb, index) => {
                                          const isSelected = tempSelectedKBs.includes(kb.id)
                                          return (
                                            <motion.div
                                              key={kb.id}
                                              initial={{ opacity: 0, y: 4 }}
                                              animate={{ opacity: 1, y: 0 }}
                                              transition={{ 
                                                duration: 0.15, 
                                                delay: index * 0.03,
                                                ease: 'easeOut'
                                              }}
                                              onClick={() => handleToggleKB(kb.id)}
                                              className={`p-3 rounded-lg border cursor-pointer transition-all duration-200 ${
                                                isSelected
                                                  ? 'border-sky-400/60 bg-sky-400/10'
                                                  : 'border-stone-600/40 bg-stone-800/60 hover:border-stone-500/60 hover:bg-stone-700/80'
                                              }`}
                                            >
                                              <div className="flex items-start justify-between">
                                                <div className="flex-1">
                                                  <h4 className="font-medium text-stone-100 mb-1 text-sm">
                                                    {kb.name}
                                                  </h4>
                                                  {kb.description && (
                                                    <p className="text-xs text-stone-300 mb-2">
                                                      {kb.description}
                                                    </p>
                                                  )}
                                                  <div className="flex items-center gap-3 text-xs text-stone-400">
                                                    {kb.documentCount && (
                                                      <span>{kb.documentCount} documents</span>
                                                    )}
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
                                                  className={`ml-3 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                                                    isSelected
                                                      ? 'bg-sky-400 border-sky-400'
                                                      : 'border-stone-500 bg-stone-800'
                                                  }`}
                                                >
                                                  {isSelected && (
                                                    <motion.div
                                                      initial={{ scale: 0 }}
                                                      animate={{ scale: 1 }}
                                                      transition={{ duration: 0.15, type: 'spring' }}
                                                    >
                                                      <FiCheck className="text-white" size={12} />
                                                    </motion.div>
                                                  )}
                                                </div>
                                              </div>
                                            </motion.div>
                                          )
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-stone-700/50 flex items-center justify-between">
                <div className="text-xs text-stone-400">
                  {isMultiSelectEnabled
                    ? `${tempSelectedKBs.length} knowledge space${tempSelectedKBs.length !== 1 ? 's' : ''} selected`
                    : tempSelectedKBs.length > 0
                      ? '1 knowledge space selected'
                      : 'Select a knowledge space'}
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
                    Start Asking
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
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
      isShared: PropTypes.bool,
      is_own: PropTypes.bool,
      owner_display_name: PropTypes.string,
      owner_user_id: PropTypes.string,
      owner_avatar_url: PropTypes.string
    })
  ).isRequired
}
