import { useState, useEffect, useRef } from 'react'
import { FiX, FiLock, FiCopy, FiCheck, FiChevronDown, FiChevronUp } from 'react-icons/fi'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useAuth } from '../hooks/useAuth'
import { useDupe } from '../hooks/useDupe'
import sharingAPI from '../api/sharing'
import PropTypes from 'prop-types'

export default function ShareDupeModal({ isOpen, onClose, preselectedKBId }) {
  const { myKBs } = useKnowledgeBases()
  const { user } = useAuth()
  const { dupe } = useDupe()
  const [activeTab, setActiveTab] = useState('public-link')
  const [formData, setFormData] = useState({
    password: '',
    customSlug: '',
    selectedKBs: new Set()
  })
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedLink, setGeneratedLink] = useState('')
  const [showKBList, setShowKBList] = useState(false)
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
    hasInitialized.current = false
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  // Handle keyboard events
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose()
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown)
      // Prevent background scrolling
      document.body.style.overflow = 'hidden'
    } else {
      // Clean up when modal is closed
      document.body.style.overflow = 'unset'
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'unset'
    }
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
        ...(formData.password && { link_password: formData.password }),
        ...(formData.customSlug && { custom_slug: formData.customSlug })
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

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      handleClose()
    }
  }

  if (!isOpen) return null

  return (
    <div 
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div 
        className="bg-white rounded-xl border border-stone-200 shadow-xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-stone-200 flex-shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-medium text-stone-900">Share your Dupe</h2>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-stone-100 transition-colors"
          >
            <FiX size={18} className="text-stone-600" />
          </button>
        </div>

        {/* Tabs */}
        <div className="border-b border-stone-200 flex-shrink-0">
          <div className="flex">
            <button
              onClick={() => setActiveTab('public-link')}
              className={`flex-1 px-6 py-3 text-sm font-medium transition-colors relative ${
                activeTab === 'public-link'
                  ? 'text-stone-900 bg-stone-50'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              Public Link
              {activeTab === 'public-link' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-600 via-stone-800 to-amber-700 rounded-full"></div>
              )}
            </button>
            <button
              onClick={() => setActiveTab('email')}
              className={`flex-1 px-6 py-3 text-sm font-medium transition-colors relative ${
                activeTab === 'email'
                  ? 'text-stone-900 bg-stone-50'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              Email
              {activeTab === 'email' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-600 via-stone-800 to-amber-700 rounded-full"></div>
              )}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-5">
          {activeTab === 'public-link' && (
            <div className="space-y-5">
              {!generatedLink ? (
                <>
                  {/* Knowledge Bases Selection */}
                  <div>
                    <label className="block text-sm font-medium text-stone-900 mb-2">
                      Knowledge Bases to Share
                    </label>
                    <div className="border border-stone-300 rounded-lg">
                      <button
                        onClick={() => setShowKBList(!showKBList)}
                        className="w-full flex items-center justify-between p-3 hover:bg-stone-50 transition-colors"
                      >
                        <span className="text-sm text-stone-700">
                          {formData.selectedKBs.size} of {myKBs.length} selected
                        </span>
                        {showKBList ? (
                          <FiChevronUp size={16} className="text-stone-400" />
                        ) : (
                          <FiChevronDown size={16} className="text-stone-400" />
                        )}
                      </button>
                      
                      {showKBList && (
                        <div className="border-t border-stone-200 p-3 space-y-2">
                          <div className="flex gap-2 pb-2 border-b border-stone-100">
                            <button
                              onClick={selectAllKBs}
                              className="text-xs text-stone-600 hover:text-stone-800 transition-colors"
                            >
                              Select All
                            </button>
                            <span className="text-xs text-stone-400">•</span>
                            <button
                              onClick={deselectAllKBs}
                              className="text-xs text-stone-600 hover:text-stone-800 transition-colors"
                            >
                              Clear All
                            </button>
                          </div>
                          
                          {myKBs.map((kb) => (
                            <label key={kb.id} className="flex items-center gap-3 p-2 hover:bg-stone-50 rounded-lg cursor-pointer">
                              <div className="relative flex items-center">
                                <input
                                  type="checkbox"
                                  checked={formData.selectedKBs.has(kb.id)}
                                  onChange={() => handleKBToggle(kb.id)}
                                  className="sr-only"
                                />
                                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
                                  formData.selectedKBs.has(kb.id)
                                    ? 'bg-stone-800 border-stone-800'
                                    : 'border-stone-300 hover:border-stone-400'
                                }`}>
                                  {formData.selectedKBs.has(kb.id) && (
                                    <FiCheck size={10} className="text-white" />
                                  )}
                                </div>
                              </div>
                              <span className="text-sm text-stone-900">{kb.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Password Protection */}
                  <div>
                    <label className="block text-sm font-medium text-stone-900 mb-2">
                      Password Protection (Optional)
                    </label>
                    <div className="relative">
                      <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400" size={16} />
                      <input
                        type="password"
                        value={formData.password}
                        onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                        placeholder="Enter password"
                        className="w-full pl-10 pr-3 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-stone-800 focus:border-stone-800 transition-all text-sm"
                      />
                    </div>
                  </div>

                  {/* Custom Slug */}
                  <div>
                    <label className="block text-sm font-medium text-stone-900 mb-2">
                      Custom Link (Optional)
                    </label>
                    <div className="flex items-center border border-stone-300 rounded-lg">
                      <span className="px-3 py-2 bg-stone-50 text-stone-600 text-sm border-r border-stone-300">
                        askdupe.com/{getUsernameForLink()}/
                      </span>
                      <input
                        type="text"
                        value={formData.customSlug}
                        onChange={(e) => setFormData(prev => ({ ...prev, customSlug: e.target.value }))}
                        placeholder="my-custom-link"
                        className="flex-1 px-3 py-2 focus:ring-2 focus:ring-stone-800 focus:border-stone-800 transition-all text-sm border-0 rounded-r-lg"
                      />
                    </div>
                  </div>
                </>
              ) : (
                /* Generated Link Display */
                <div className="space-y-4">
                  <div className="text-center py-4">
                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-3">
                      <FiCheck className="text-green-600" size={20} />
                    </div>
                    <h3 className="text-lg font-medium text-stone-900 mb-1">Link Generated!</h3>
                    <p className="text-stone-600 text-sm">Share this link to give access to your selected knowledge bases.</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-stone-900 mb-2">
                      Share Link
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={generatedLink}
                        readOnly
                        className="flex-1 px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-700"
                      />
                      <button
                        onClick={copyToClipboard}
                        className="flex items-center gap-2 px-3 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors text-sm"
                      >
                        {copied ? <FiCheck size={14} /> : <FiCopy size={14} />}
                        {copied ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'email' && (
            <div className="text-center py-8">
              <p className="text-stone-600">Email sharing functionality coming soon.</p>
            </div>
          )}
          </div>
        </div>

        {/* Footer */}
        {activeTab === 'public-link' && !generatedLink && (
          <div className="border-t border-stone-200 p-5 flex-shrink-0">
            <div className="flex gap-3">
              <button
                onClick={handleClose}
                className="flex-1 px-4 py-2 border border-stone-300 text-stone-700 rounded-lg hover:bg-stone-50 transition-colors text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={generateLink}
                disabled={isGenerating || formData.selectedKBs.size === 0}
                className="flex-1 px-4 py-2 bg-stone-800 hover:bg-stone-900 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm font-medium"
              >
                {isGenerating ? 'Generating...' : 'Generate Link'}
              </button>
            </div>
          </div>
        )}

        {generatedLink && (
          <div className="border-t border-stone-200 p-5 flex-shrink-0">
            <button
              onClick={resetForm}
              className="w-full px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors text-sm font-medium"
            >
              Create Another Link
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

ShareDupeModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  preselectedKBId: PropTypes.string
}