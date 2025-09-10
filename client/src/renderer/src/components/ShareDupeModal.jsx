import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { FiLock, FiCopy, FiCheck, FiChevronDown, FiChevronRight, FiX } from 'react-icons/fi'
import { motion, AnimatePresence } from 'framer-motion'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useAuth } from '../hooks/useAuth'
import { useDupe } from '../hooks/useDupe'
import sharingAPI from '../api/sharing'
import PropTypes from 'prop-types'

export default function ShareDupeModal({ isOpen, onClose, preselectedKBId }) {
  const { myKBs } = useKnowledgeBases()
  const { user } = useAuth()
  const { dupe } = useDupe()
  const [formData, setFormData] = useState({
    password: '',
    customSlug: '',
    selectedKBs: new Set()
  })
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedLink, setGeneratedLink] = useState('')
  const [showKBList, setShowKBList] = useState(false)
  const [enablePassword, setEnablePassword] = useState(false)
  const [enableCustomSlug, setEnableCustomSlug] = useState(false)
  const [copied, setCopied] = useState(false)
  const hasInitialized = useRef(false)

  // Initialize with either preselected KB or all KBs - only once when KBs are available
  useEffect(() => {
    if (myKBs.length > 0 && !hasInitialized.current) {
      const initialSelection = preselectedKBId
        ? new Set([preselectedKBId])
        : new Set(myKBs.map((kb) => kb.id))

      setFormData((prev) => ({
        ...prev,
        selectedKBs: initialSelection
      }))
      hasInitialized.current = true
    }
  }, [myKBs, preselectedKBId])

  const resetForm = () => {
    const initialSelection = preselectedKBId
      ? new Set([preselectedKBId])
      : new Set(myKBs.map((kb) => kb.id))

    setFormData({
      password: '',
      customSlug: '',
      selectedKBs: initialSelection
    })
    setGeneratedLink('')
    setShowKBList(false)
    setEnablePassword(false)
    setEnableCustomSlug(false)
    hasInitialized.current = false
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose()
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen])

  const handleKBToggle = (kbId) => {
    setFormData((prev) => {
      const newSelected = new Set(prev.selectedKBs)
      if (newSelected.has(kbId)) {
        newSelected.delete(kbId)
      } else {
        newSelected.add(kbId)
      }
      return { ...prev, selectedKBs: newSelected }
    })
  }

  const selectAllKBs = () => {
    setFormData((prev) => ({
      ...prev,
      selectedKBs: new Set(myKBs.map((kb) => kb.id))
    }))
  }

  const deselectAllKBs = () => {
    setFormData((prev) => ({
      ...prev,
      selectedKBs: new Set()
    }))
  }

  const getUsernameForLink = () => {
    // Use dupe username if available, otherwise fallback to first name
    if (dupe?.username) {
      return dupe.username
    }
    
    // Fallback to first name logic (for backwards compatibility)
    if (user?.user_metadata?.display_name) {
      const displayName = user.user_metadata.display_name.trim()
      if (displayName) {
        const firstName = displayName.split(' ')[0]
        return firstName.toLowerCase() || 'user'
      }
    }
    if (user?.email) {
      return user.email.split('@')[0].toLowerCase() || 'user'
    }
    return 'user'
  }

  const generateLink = async () => {
    if (formData.selectedKBs.size === 0) {
      alert('Please select at least one knowledge base to share.')
      return
    }

    try {
      setIsGenerating(true)
      
      const requestBody = {
        kb_ids: Array.from(formData.selectedKBs),
        create_link: true,
        ...(enablePassword && formData.password && { link_password: formData.password }),
        ...(enableCustomSlug && formData.customSlug && { custom_slug: formData.customSlug })
      }

      const result = await sharingAPI.createShareGroup(requestBody)
      
      if (result.success && result.data?.link_slug) {
        setGeneratedLink(`http://www.askdupe.com/${getUsernameForLink()}/${result.data.link_slug}`)

      } else {
        throw new Error('Failed to generate share link')
      }
    } catch (error) {
      console.error('Error generating share link:', error)
      alert(`Failed to generate share link: ${error.message}`)
    } finally {
      setIsGenerating(false)
    }
  }

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy to clipboard:', error)
      // Fallback for older browsers
      const textArea = document.createElement('textarea')
      textArea.value = generatedLink
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (!isOpen) return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100]"
          />

          {/* Modal */}
          <div 
            className="fixed inset-0 flex items-center justify-center z-[110] p-4"
            onClick={handleClose}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              className="bg-stone-800 rounded-xl shadow-xl border border-stone-700/60 max-w-2xl w-full max-h-[80vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-700/50">
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden border-2 shadow-sm"
                    style={{ borderColor: '#62aad1' }}
                  >
                    {dupe?.avatar_url ? (
                      <img
                        src={dupe.avatar_url}
                        alt={dupe.display_name || user?.user_metadata?.display_name || 'User'}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <div 
                        className="w-full h-full rounded-full flex items-center justify-center"
                        style={{ backgroundColor: '#62aad1' }}
                      >
                        <span className="text-white font-semibold text-xs">
                          {dupe?.display_name?.charAt(0)?.toUpperCase() ||
                           user?.user_metadata?.display_name?.charAt(0)?.toUpperCase() ||
                           user?.email?.charAt(0)?.toUpperCase() ||
                           'U'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-medium text-stone-100">Share Knowledge Bases</h2>
                    <p className="text-xs text-stone-400">Create a public link to share your knowledge</p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-stone-700/60 transition-colors"
                >
                  <FiX size={18} className="text-stone-400" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {!generatedLink ? (
                  <div className="space-y-6">
                    {/* Link Preview Section */}
                    {formData.selectedKBs.size > 0 && (
                      <div className="border border-stone-600/60 rounded-lg bg-stone-700/20 p-4">
                        <div className="flex items-start gap-3">
                          <div className="w-2 h-2 rounded-full mt-2" style={{ backgroundColor: '#62aad1' }}></div>
                          <div className="flex-1">
                            <h3 className="text-sm font-medium text-stone-100 mb-1">Link Preview</h3>
                            <p className="text-xs text-stone-400 mb-3">
                              You're about to create a public link that will give access to:
                            </p>
                            <div className="space-y-1">
                              {Array.from(formData.selectedKBs).slice(0, 3).map(kbId => {
                                const kb = myKBs.find(k => k.id === kbId)
                                return kb ? (
                                  <div key={kbId} className="text-xs text-stone-300 flex items-center gap-2">
                                    <div className="w-1 h-1 rounded-full bg-stone-500"></div>
                                    {kb.name}
                                  </div>
                                ) : null
                              })}
                              {formData.selectedKBs.size > 3 && (
                                <div className="text-xs text-stone-400">
                                  +{formData.selectedKBs.size - 3} more knowledge base{formData.selectedKBs.size - 3 !== 1 ? 's' : ''}
                                </div>
                              )}
                            </div>
                            <div className="mt-3 p-2 bg-stone-800/60 rounded text-xs text-stone-300 font-mono border-2" style={{ borderColor: '#62aad1' }}>
                              askdupe.com/{getUsernameForLink()}/{enableCustomSlug && formData.customSlug ? formData.customSlug : 'generated-link'}
                              {enablePassword && formData.password && (
                                <span className="text-stone-400 ml-2">(Password protected)</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* Knowledge Bases Selection */}
                    <div className="border border-stone-600/60 rounded-lg bg-stone-700/40">
                      <button
                        onClick={() => setShowKBList(!showKBList)}
                        className="w-full p-4 hover:bg-stone-700/60 transition-all duration-200 rounded-lg"
                      >
                        <div className="flex items-center justify-between">
                          <div className="text-left">
                            <h3 className="font-medium text-stone-100 text-sm">
                              Knowledge Bases
                            </h3>
                            <p className="text-xs text-stone-400">
                              {formData.selectedKBs.size} of {myKBs.length} selected
                            </p>
                          </div>
                          {showKBList ? (
                            <FiChevronDown className="text-stone-400" size={16} />
                          ) : (
                            <FiChevronRight className="text-stone-400" size={16} />
                          )}
                        </div>
                      </button>

                      <AnimatePresence>
                        {showKBList && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="px-4 pb-4">
                              <div className="border-t border-stone-600/40 pt-3">
                                <div className="pb-3 border-b border-stone-600/40 mb-3">
                                  <div className="flex gap-2 mb-2">
                                    <button
                                      onClick={selectAllKBs}
                                      className="text-xs hover:text-stone-300 transition-colors"
                                      style={{ color: '#62aad1' }}
                                    >
                                      Select All
                                    </button>
                                    <span className="text-xs text-stone-500">•</span>
                                    <button
                                      onClick={deselectAllKBs}
                                      className="text-xs text-stone-400 hover:text-stone-300 transition-colors"
                                    >
                                      Clear All
                                    </button>
                                  </div>
                                  <p className="text-xs text-stone-500">
                                    Choose which knowledge bases can be accessible to others in your shared link
                                  </p>
                                </div>

                                <div className="space-y-2">
                                  {myKBs.map((kb) => {
                                    const isSelected = formData.selectedKBs.has(kb.id)
                                    return (
                                      <div
                                        key={kb.id}
                                        onClick={() => handleKBToggle(kb.id)}
                                        className={`p-3 rounded-lg border cursor-pointer transition-all duration-200 ${
                                          isSelected
                                            ? 'bg-stone-700/60'
                                            : 'border-stone-600/40 bg-stone-800/60 hover:border-stone-500/60'
                                        }`}
                                        style={isSelected ? { borderColor: '#62aad1', backgroundColor: 'rgba(98, 170, 209, 0.1)' } : {}}
                                      >
                                        <div className="flex items-center justify-between">
                                          <div className="flex-1">
                                            <h4 className="font-medium text-stone-100 text-sm">
                                              {kb.name}
                                            </h4>
                                            {kb.description && (
                                              <p className="text-xs text-stone-300 mt-1">
                                                {kb.description}
                                              </p>
                                            )}
                                          </div>
                                          <div
                                            className={`ml-3 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                                              isSelected
                                                ? 'border-stone-500 bg-stone-800'
                                                : 'border-stone-500 bg-stone-800'
                                            }`}
                                            style={isSelected ? { backgroundColor: '#62aad1', borderColor: '#62aad1' } : {}}
                                          >
                                            {isSelected && (
                                              <FiCheck className="text-white" size={12} />
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Password Protection */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <label className="text-sm font-medium text-stone-100">
                          Password Protection
                        </label>
                        <button
                          onClick={() => {
                            setEnablePassword(!enablePassword)
                            if (enablePassword) {
                              setFormData(prev => ({ ...prev, password: '' }))
                            }
                          }}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 ${
                            enablePassword ? 'bg-stone-600' : 'bg-stone-600'
                          }`}
                          style={enablePassword ? { backgroundColor: '#62aad1', boxShadow: '0 0 0 2px rgba(98, 170, 209, 0.3)' } : {}}
                        >
                          <span
                            className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform duration-200 ${
                              enablePassword ? 'translate-x-5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                      {enablePassword && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="relative">
                            <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400" size={16} />
                            <input
                              type="password"
                              value={formData.password}
                              onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                              placeholder="Enter password"
                              className="w-full pl-10 pr-4 py-2.5 bg-stone-700/60 border border-stone-600/60 rounded-lg focus:outline-none focus:ring-2 transition-all duration-200 text-stone-100 placeholder-stone-400 text-sm"
                              style={{ 
                                '--tw-ring-color': 'rgba(98, 170, 209, 0.3)',
                                '--focus-border-color': '#62aad1'
                              }}
                              onFocus={(e) => e.target.style.borderColor = '#62aad1'}
                              onBlur={(e) => e.target.style.borderColor = 'rgba(168, 162, 158, 0.6)'}
                            />
                          </div>
                        </motion.div>
                      )}
                    </div>

                    {/* Custom Slug */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <label className="text-sm font-medium text-stone-100">
                          Custom Link
                        </label>
                        <button
                          onClick={() => {
                            setEnableCustomSlug(!enableCustomSlug)
                            if (enableCustomSlug) {
                              setFormData(prev => ({ ...prev, customSlug: '' }))
                            }
                          }}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 ${
                            enableCustomSlug ? 'bg-stone-600' : 'bg-stone-600'
                          }`}
                          style={enableCustomSlug ? { backgroundColor: '#62aad1', boxShadow: '0 0 0 2px rgba(98, 170, 209, 0.3)' } : {}}
                        >
                          <span
                            className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform duration-200 ${
                              enableCustomSlug ? 'translate-x-5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                      {enableCustomSlug && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="flex items-center border border-stone-600/60 rounded-lg bg-stone-700/60">
                            <span className="px-3 py-2.5 bg-stone-600/60 text-stone-300 text-sm border-r border-stone-600/60">
                              askdupe.com/{getUsernameForLink()}/
                            </span>
                            <input
                              type="text"
                              value={formData.customSlug}
                              onChange={(e) => setFormData(prev => ({ ...prev, customSlug: e.target.value }))}
                              placeholder="my-custom-link"
                              className="flex-1 px-3 py-2.5 focus:outline-none focus:ring-2 transition-all duration-200 text-stone-100 placeholder-stone-400 text-sm bg-transparent border-0 rounded-r-lg"
                              style={{ 
                                '--tw-ring-color': 'rgba(98, 170, 209, 0.3)'
                              }}
                              onFocus={(e) => e.target.parentElement.style.borderColor = '#62aad1'}
                              onBlur={(e) => e.target.parentElement.style.borderColor = 'rgba(168, 162, 158, 0.6)'}
                            />
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Generated Link Display */
                  <div className="space-y-6">
                    <div className="text-center py-6">
                      <h3 className="text-lg font-medium text-stone-100 mb-1">Link Generated</h3>
                      <p className="text-stone-400 text-sm">Share this link to give access to your selected knowledge bases.</p>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-stone-100 mb-2">
                        Share Link
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={generatedLink}
                          readOnly
                          className="flex-1 px-3 py-2.5 bg-stone-700/60 border border-stone-600/60 rounded-lg text-sm text-stone-200"
                        />
                        <button
                          onClick={copyToClipboard}
                          className="flex items-center gap-2 px-4 py-2.5 text-white rounded-lg transition-all duration-200 text-sm font-medium"
                          style={{ backgroundColor: '#62aad1' }}
                          onMouseEnter={(e) => e.target.style.backgroundColor = '#5694c4'}
                          onMouseLeave={(e) => e.target.style.backgroundColor = '#62aad1'}
                        >
                          {copied ? <FiCheck size={14} /> : <FiCopy size={14} />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-stone-700/50 flex items-center justify-between">
                {!generatedLink ? (
                  <>
                    <div className="text-xs text-stone-400">
                      {formData.selectedKBs.size > 0
                        ? `${formData.selectedKBs.size} knowledge space${formData.selectedKBs.size !== 1 ? 's' : ''} selected`
                        : 'Select knowledge spaces to share'}
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={handleClose}
                        className="px-4 py-2 text-stone-300 hover:bg-stone-700/60 rounded-lg transition-all duration-200 text-sm font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={generateLink}
                        disabled={isGenerating || formData.selectedKBs.size === 0}
                        className="px-4 py-2 text-white rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                        style={{ backgroundColor: '#62aad1' }}
                        onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#5694c4')}
                        onMouseLeave={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#62aad1')}
                      >
                        {isGenerating ? 'Generating...' : 'Generate Link'}
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body
  )
}

ShareDupeModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  preselectedKBId: PropTypes.string
}
