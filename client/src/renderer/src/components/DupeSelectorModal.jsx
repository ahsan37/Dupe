import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'
import {
  FiSearch,
  FiCheck,
  FiUser,
  FiChevronDown,
  FiChevronUp
} from 'react-icons/fi'
import { motion, AnimatePresence } from 'framer-motion'

export default function DupeSelectorModal({isOpen, onClose, selectedDupes, onSelectDupes, availableDupes}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [tempSelectedDupes, setTempSelectedDupes] = useState(selectedDupes)
  const [expandedDupes, setExpandedDupes] = useState({})
  const [isMultiSelectEnabled, setIsMultiSelectEnabled] = useState(selectedDupes.length > 1)
  const searchInputRef = useRef(null)

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen])

  useEffect(() => {
    if (isOpen) {
      setTempSelectedDupes(selectedDupes)
      setExpandedDupes({})
      setIsMultiSelectEnabled(selectedDupes.length > 1)
      setSearchQuery('')
    }
  }, [isOpen, selectedDupes])

  const handleCancel = () => {
    onClose()
    setSearchQuery('')
    setExpandedDupes({})
  }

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

  const filteredDupes = availableDupes.filter((dupe) => {
    if (searchQuery === '') return true
    
    const dupeMatches = dupe.name.toLowerCase().includes(searchQuery.toLowerCase())
    const kbMatches = dupe.kbs.some(
      (kb) =>
        kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        kb.description?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    return dupeMatches || kbMatches
  })

  const handleToggleDupe = (dupeId) => {
    setExpandedDupes((prev) => ({
      ...prev,
      [dupeId]: !prev[dupeId]
    }))
  }

  const handleSelectDupe = (dupeId) => {
    setTempSelectedDupes((prev) => {
      if (isMultiSelectEnabled) {
        if (prev.includes(dupeId)) {
          return prev.filter((id) => id !== dupeId)
        } else {
          return [...prev, dupeId]
        }
      } else {
        if (prev.includes(dupeId)) {
          return []
        } else {
          return [dupeId]
        }
      }
    })
  }

  const handleToggleMultiSelect = () => {
    setIsMultiSelectEnabled((prev) => {
      const newValue = !prev
      if (!newValue && tempSelectedDupes.length > 1) {
        setTempSelectedDupes([tempSelectedDupes[0]])
      }
      return newValue
    })
  }

  const handleApply = () => {
    onSelectDupes(tempSelectedDupes)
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
                    placeholder="Search for a dupe to ask..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-stone-700/60 border border-stone-600/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400/30 focus:border-sky-400 transition-all duration-200 text-stone-100 placeholder-stone-400 text-sm"
                  />
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto px-6 py-4 scrollbar-hide">
                {filteredDupes.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-12 h-12 bg-stone-700 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <FiUser className="text-stone-400" size={24} />
                    </div>
                    <p className="text-stone-400 text-sm">No dupes found</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredDupes.map((dupe) => {
                      const isSelected = tempSelectedDupes.includes(dupe.id)
                      const isExpanded = expandedDupes[dupe.id]
                      
                      return (
                        <div
                          key={dupe.id}
                          className={`border rounded-xl transition-all duration-200 ${
                            isSelected
                              ? 'border-sky-400/60 bg-sky-400/5'
                              : 'border-stone-600/40 bg-stone-700/20'
                          }`}
                        >
                          {/* Dupe Header */}
                          <div className="p-3">
                            <div className="flex items-center justify-between">
                              <div 
                                className="flex items-center gap-3 flex-1 cursor-pointer"
                                onClick={() => handleSelectDupe(dupe.id)}
                              >
                                <div
                                  className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden border-2 shadow-sm"
                                  style={{ borderColor: '#62add1' }}
                                >
                                  {dupe.avatarUrl ? (
                                    <img
                                      src={dupe.avatarUrl}
                                      alt={dupe.name}
                                      className="w-full h-full object-cover rounded-full"
                                    />
                                  ) : (
                                    <div className="w-full h-full bg-gradient-to-br from-stone-600 to-stone-800 rounded-full flex items-center justify-center">
                                      <span className="text-white font-semibold text-xs">
                                        {dupe.name?.charAt(0)?.toUpperCase() || 'U'}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <div className="flex-1">
                                  <h3 className="font-medium text-stone-100 text-sm">
                                    {dupe.name}
                                  </h3>
                                  <p className="text-xs text-stone-400">
                                    {dupe.kbCount} space{dupe.kbCount !== 1 ? 's' : ''}
                                  </p>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                {/* Selection indicator */}
                                <div
                                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 cursor-pointer ${
                                    isSelected
                                      ? 'bg-sky-400 border-sky-400'
                                      : 'border-stone-500 bg-stone-800 hover:border-stone-400'
                                  }`}
                                  onClick={() => handleSelectDupe(dupe.id)}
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

                                {/* Expand toggle */}
                                <button
                                  onClick={() => handleToggleDupe(dupe.id)}
                                  className="p-1 hover:bg-stone-600/60 rounded transition-colors duration-200"
                                >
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
                                      <FiChevronUp className="text-stone-400" size={16} />
                                    </motion.div>
                                  )}
                                </button>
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
                                <div className="px-3 pb-3">
                                  <div className="border-t border-stone-600/30 pt-2">
                                    <div className="space-y-1">
                                      {dupe.kbs.map((kb, index) => (
                                        <motion.div
                                          key={kb.id}
                                          initial={{ opacity: 0, x: -10 }}
                                          animate={{ opacity: 1, x: 0 }}
                                          transition={{ 
                                            duration: 0.2, 
                                            delay: index * 0.05,
                                            ease: 'easeOut'
                                          }}
                                          className="text-sm text-stone-200 py-1.5 px-2"
                                        >
                                          {kb.name}
                                        </motion.div>
                                      ))}
                                    </div>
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
                  {tempSelectedDupes.length === 0 
                    ? 'Select a dupe'
                    : `${tempSelectedDupes.length} dupe${tempSelectedDupes.length !== 1 ? 's' : ''} selected`
                  }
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
                    disabled={tempSelectedDupes.length === 0}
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

DupeSelectorModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  selectedDupes: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSelectDupes: PropTypes.func.isRequired,
  availableDupes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      avatarUrl: PropTypes.string,
      isOwn: PropTypes.bool.isRequired,
      kbCount: PropTypes.number.isRequired,
      kbs: PropTypes.arrayOf(PropTypes.object).isRequired
    })
  ).isRequired
}