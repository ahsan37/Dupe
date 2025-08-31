import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { FiArrowRight, FiCheck, FiX, FiCopy, FiChevronDown, FiChevronUp, FiRefreshCw } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import usernameAPI from '../api/username'
import sharingAPI from '../api/sharing'

export default function OnboardingUsernameSharing() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const { myKBs } = useKnowledgeBases()
  
  const isTestMode = searchParams.get('test') === 'true'
  
  // Username selection state
  const [username, setUsername] = useState('')
  const [usernameAvailable, setUsernameAvailable] = useState(null)
  const [checkingUsername, setCheckingUsername] = useState(false)
  const [usernameSet, setUsernameSet] = useState(false)
  const [suggestedUsernames, setSuggestedUsernames] = useState([])
  
  // KB selection state
  const [showKBList, setShowKBList] = useState(false)
  const [selectedKBs, setSelectedKBs] = useState(new Set())
  
  // Share link state
  const [generatedLink, setGeneratedLink] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [linkGenerated, setLinkGenerated] = useState(false)
  
  const [currentStep, setCurrentStep] = useState('username') // 'username', 'share'
  const [error, setError] = useState('')

  // Check if user completed dupe preview
  useEffect(() => {
    const dupePreviewComplete = sessionStorage.getItem('onboarding-dupe-preview-complete')
    if (!dupePreviewComplete) {
      navigate('/onboarding-dupe-preview', { replace: true })
    }
  }, [navigate])

  // Initialize with all KBs selected
  useEffect(() => {
    if (myKBs.length > 0 && selectedKBs.size === 0) {
      setSelectedKBs(new Set(myKBs.map(kb => kb.id)))
    }
  }, [myKBs, selectedKBs.size])

  // Get user's first name for username suggestions
  const getFirstName = () => {
    if (user?.user_metadata?.display_name) {
      const displayName = user.user_metadata.display_name.trim()
      if (displayName) {
        const firstName = displayName.split(' ')[0]
        return firstName || 'user'
      }
    }
    if (user?.email) {
      return user.email.split('@')[0] || 'user'
    }
    return 'user'
  }

  // Generate username suggestions on mount
  useEffect(() => {
    const suggestions = usernameAPI.generateUsernameSuggestions(getFirstName())
    setSuggestedUsernames(suggestions)
    
    // Pre-fill with first suggestion
    if (suggestions.length > 0 && !username) {
      setUsername(suggestions[0])
    }
  }, [user])

  // Debounced username availability check
  useEffect(() => {
    if (!username || username.length < 3) {
      setUsernameAvailable(null)
      return
    }

    // Basic validation
    if (!/^[a-z0-9_-]+$/.test(username)) {
      setUsernameAvailable(false)
      return
    }

    const timeoutId = setTimeout(async () => {
      setCheckingUsername(true)
      try {
        const available = await usernameAPI.checkUsernameAvailability(username)
        setUsernameAvailable(available)
      } catch (error) {
        console.error('Error checking username:', error)
        setUsernameAvailable(false)
      } finally {
        setCheckingUsername(false)
      }
    }, 500)

    return () => clearTimeout(timeoutId)
  }, [username])

  // Handle username input
  const handleUsernameChange = (e) => {
    let value = e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '')
    if (value.length <= 20) {
      setUsername(value)
    }
  }

  // Handle username selection from suggestions
  const handleSuggestionClick = (suggestion) => {
    setUsername(suggestion)
  }

  // Handle setting username
  const handleSetUsername = async () => {
    if (!username || !usernameAvailable) return

    try {
      setCheckingUsername(true)
      await usernameAPI.updateUsername(username)
      setUsernameSet(true)
      setCurrentStep('share')
      setError('')
    } catch (error) {
      console.error('Error setting username:', error)
      setError(error.message || 'Failed to set username. Please try again.')
    } finally {
      setCheckingUsername(false)
    }
  }

  // Handle KB selection
  const handleKBToggle = (kbId) => {
    setSelectedKBs(prev => {
      const newSelected = new Set(prev)
      if (newSelected.has(kbId)) {
        newSelected.delete(kbId)
      } else {
        newSelected.add(kbId)
      }
      return newSelected
    })
  }

  const selectAllKBs = () => {
    setSelectedKBs(new Set(myKBs.map(kb => kb.id)))
  }

  const deselectAllKBs = () => {
    setSelectedKBs(new Set())
  }

  // Generate share link
  const generateShareLink = async () => {
    if (selectedKBs.size === 0) {
      setError('Please select at least one knowledge base to share.')
      return
    }

    try {
      setIsGenerating(true)
      setError('')

      const requestBody = {
        kb_ids: Array.from(selectedKBs),
        create_link: true
      }

      const result = await sharingAPI.createShareGroup(requestBody)
      
      if (result.success && result.data?.link_slug) {
        setGeneratedLink(`http://www.askdupe.com/${username}/${result.data.link_slug}`)
        setLinkGenerated(true)
      } else {
        throw new Error('Failed to generate share link')
      }
    } catch (error) {
      console.error('Error generating share link:', error)
      setError(error.message || 'Failed to generate share link')
    } finally {
      setIsGenerating(false)
    }
  }

  // Copy link to clipboard
  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy to clipboard:', error)
      // Fallback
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

  // Handle continue
  const handleContinue = () => {
    sessionStorage.setItem('onboarding-username-sharing-complete', 'true')
    navigate(isTestMode ? '/kbmanager?test=true' : '/kbmanager')
  }

  const isUsernameValid = username.length >= 3 && /^[a-z0-9_-]+$/.test(username)

  return (
    <div 
      className="h-screen flex overflow-hidden"
      style={{
        background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.9) 70%, rgba(98, 173, 209, 0.1) 100%)`
      }}
    >
      {/* Test mode indicator */}
      {isTestMode && (
        <div
          className="absolute top-4 left-4 z-30 px-3 py-2 rounded-lg text-sm font-medium border"
          style={{ borderColor: '#62add1', color: '#62add1', backgroundColor: 'rgba(249, 247, 240, 0.9)' }}
        >
          TEST MODE
        </div>
      )}

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-lg mx-auto">
          {/* Progress Indicator */}
          <div className="mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-8 h-0.5" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-8 h-0.5" style={{ backgroundColor: '#62add1' }}></div>
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
            </div>
            <p className="text-xs text-stone-600 text-center">Final Step</p>
          </div>

          <AnimatePresence mode="wait">
            {currentStep === 'username' && (
              <motion.div
                key="username"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.4 }}
                className="text-center"
              >
                {/* Header */}
                <div className="mb-8">
                  <h1 className="text-4xl font-light text-stone-700 tracking-tight mb-4">
                    Choose your username
                  </h1>
                  <p className="text-stone-600 text-lg font-light leading-relaxed">
                    This will be used in your public Dupe links.
                    <br />
                    Something like <span className="font-medium" style={{ color: '#62add1' }}>askdupe.com/yourname/link</span>
                  </p>
                </div>

                {/* Username Input */}
                <div className="mb-6">
                  <div className="relative">
                    <div className="flex items-center border border-stone-300 rounded-lg bg-white/80 focus-within:ring-2 focus-within:ring-stone-800 focus-within:border-stone-800 transition-all">
                      <span className="px-4 py-3 text-stone-600 text-sm border-r border-stone-300 bg-stone-50">
                        askdupe.com/
                      </span>
                      <input
                        type="text"
                        value={username}
                        onChange={handleUsernameChange}
                        placeholder="yourname"
                        className="flex-1 px-4 py-3 text-sm bg-transparent border-0 outline-none"
                        maxLength={20}
                      />
                      <div className="px-4 py-3 flex items-center">
                        {checkingUsername ? (
                          <FiRefreshCw className="w-4 h-4 text-stone-400 animate-spin" />
                        ) : usernameAvailable === true ? (
                          <FiCheck className="w-4 h-4 text-green-600" />
                        ) : usernameAvailable === false ? (
                          <FiX className="w-4 h-4 text-red-600" />
                        ) : null}
                      </div>
                    </div>
                    
                    {/* Validation Messages */}
                    <div className="mt-2 text-sm">
                      {username && !isUsernameValid && (
                        <p className="text-red-600">Username must be 3-20 characters, letters, numbers, hyphens and underscores only.</p>
                      )}
                      {username && isUsernameValid && usernameAvailable === false && !checkingUsername && (
                        <p className="text-red-600">Username is already taken.</p>
                      )}
                      {username && isUsernameValid && usernameAvailable === true && !checkingUsername && (
                        <p className="text-green-600">Username is available!</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Username Suggestions */}
                {suggestedUsernames.length > 0 && (
                  <div className="mb-8">
                    <p className="text-sm text-stone-600 mb-3">Suggestions:</p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {suggestedUsernames.slice(0, 6).map((suggestion, index) => (
                        <button
                          key={index}
                          onClick={() => handleSuggestionClick(suggestion)}
                          className={`px-3 py-1.5 text-sm rounded-lg border transition-all ${
                            username === suggestion
                              ? 'border-stone-700 bg-stone-700 text-white'
                              : 'border-stone-300 bg-white/60 text-stone-700 hover:border-stone-400 hover:bg-white/80'
                          }`}
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Error */}
                {error && (
                  <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                    {error}
                  </div>
                )}

                {/* Continue Button */}
                <button
                  onClick={handleSetUsername}
                  disabled={!isUsernameValid || usernameAvailable !== true || checkingUsername}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-stone-700 hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-all duration-200 text-sm font-medium"
                >
                  {checkingUsername ? 'Checking...' : 'Set Username'}
                  <FiArrowRight size={16} />
                </button>
              </motion.div>
            )}

            {currentStep === 'share' && (
              <motion.div
                key="share"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.4 }}
              >
                {/* Header */}
                <div className="mb-8 text-center">
                  <h1 className="text-4xl font-light text-stone-700 tracking-tight mb-4">
                    Create your first share link
                  </h1>
                  <p className="text-stone-600 text-lg font-light leading-relaxed">
                    Share your Dupe with colleagues so they can ask questions about your work.
                  </p>
                </div>

                {!linkGenerated ? (
                  <div className="space-y-6">
                    {/* KB Selection */}
                    <div>
                      <label className="block text-sm font-medium text-stone-900 mb-3">
                        Knowledge Bases to Share
                      </label>
                      <div className="border border-stone-300 rounded-lg bg-white/80">
                        <button
                          onClick={() => setShowKBList(!showKBList)}
                          className="w-full flex items-center justify-between p-4 hover:bg-stone-50 transition-colors"
                        >
                          <span className="text-sm text-stone-700">
                            {selectedKBs.size} of {myKBs.length} selected
                          </span>
                          {showKBList ? (
                            <FiChevronUp size={16} className="text-stone-400" />
                          ) : (
                            <FiChevronDown size={16} className="text-stone-400" />
                          )}
                        </button>
                        
                        {showKBList && (
                          <div className="border-t border-stone-200 p-4 space-y-3 max-h-64 overflow-y-auto">
                            <div className="flex gap-3 pb-3 border-b border-stone-100">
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
                                    checked={selectedKBs.has(kb.id)}
                                    onChange={() => handleKBToggle(kb.id)}
                                    className="sr-only"
                                  />
                                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
                                    selectedKBs.has(kb.id)
                                      ? 'bg-stone-800 border-stone-800'
                                      : 'border-stone-300 hover:border-stone-400'
                                  }`}>
                                    {selectedKBs.has(kb.id) && (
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

                    {/* Error */}
                    {error && (
                      <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                        {error}
                      </div>
                    )}

                    {/* Generate Button */}
                    <button
                      onClick={generateShareLink}
                      disabled={isGenerating || selectedKBs.size === 0}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-stone-700 hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-all duration-200 text-sm font-medium"
                    >
                      {isGenerating ? 'Generating...' : 'Generate Share Link'}
                      <FiArrowRight size={16} />
                    </button>
                  </div>
                ) : (
                  /* Generated Link Display */
                  <div className="space-y-6">
                    <div className="text-center py-6">
                      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FiCheck className="text-green-600" size={24} />
                      </div>
                      <h3 className="text-xl font-medium text-stone-900 mb-2">Share Link Created!</h3>
                      <p className="text-stone-600">Send this link to colleagues so they can ask your Dupe questions.</p>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-stone-900 mb-2">
                        Your Share Link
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
                          className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors text-sm"
                        >
                          {copied ? <FiCheck size={14} /> : <FiCopy size={14} />}
                          {copied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    </div>

                    {/* Continue Button */}
                    <button
                      onClick={handleContinue}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-stone-700 hover:bg-stone-800 text-white rounded-lg transition-all duration-200 text-sm font-medium"
                    >
                      Complete Setup
                      <FiArrowRight size={16} />
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
