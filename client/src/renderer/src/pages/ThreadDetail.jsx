import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../hooks/useAuth'
import { FiArrowLeft } from 'react-icons/fi'
import { useNavigate, useLocation } from 'react-router-dom'
import { updatesAPI } from '../api'

export default function ThreadDetail() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  
  // Get thread data from navigation state
  const threadData = location.state?.threadData
  const [selectedEmailId, setSelectedEmailId] = useState(null)
  const [emails, setEmails] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const listRef = useRef(null)
  const itemRefs = useRef({})
  const [connector, setConnector] = useState({ visible: false, left: 0, top: 0, bottom: 0 })

  const formatRelativeTime = (dateString) => {
    if (!dateString) return 'Unknown time'
    try {
      const date = new Date(dateString)
      const now = new Date()
      const diffMs = Math.abs(now - date)
      const diffMinutes = Math.floor(diffMs / (1000 * 60))
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

      if (diffMinutes < 1) return 'Just now'
      if (diffMinutes < 60) return `${diffMinutes} min ago`
      if (diffHours === 1) return `${diffHours} hour ago`
      if (diffHours < 24) return `${diffHours} hours ago`
      if (diffDays === 1) return `Yesterday at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      if (diffDays <= 7) return `${diffDays} days ago`

      return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    } catch (e) {
      return 'Unknown time'
    }
  }

  const getDisplayName = (from) => {
    if (!from) return 'Unknown'
    // If format is "Name <email@domain>", return the name part
    const nameMatch = String(from).match(/^([^<]+)</)
    if (nameMatch) {
      return nameMatch[1].trim().replace(/^"|"$/g, '')
    }
    // Otherwise, if it's an email, return as-is or derive a simple label
    return String(from).trim()
  }

  const handleMoveThread = () => {
    console.log('Move thread to a new space (stub)')
  }

  const handleDeleteThread = () => {
    console.log('Delete entire thread (stub)')
  }

  const handleRemoveSelectedMessage = () => {
    if (!selectedEmailId) return
    console.log('Remove selected message (stub):', selectedEmailId)
  }

  useEffect(() => {
    const fetchThreadDetails = async () => {
      if (!threadData?.analysisId) {
        setError('No analysis ID provided')
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError(null)
        
        console.log('Fetching thread details for analysis ID:', threadData.analysisId)
        const threadDetails = await updatesAPI.getThreadDetails(threadData.analysisId)
        
        console.log('Thread details received:', threadDetails)
        setEmails(threadDetails.emails || [])
        
      } catch (err) {
        console.error('Failed to fetch thread details:', err)
        setError(err.message)
        
        // Fallback to mock data if API fails
        setEmails([
          {
            id: '1',
            from: 'Victoria Jannings',
            to: 'Pedro Brandão, John Doe, Jack Smith & 3 more',
            date: '2 min ago',
            content: 'Las Vegas has more than 100,000 hotel rooms to choose from. There is something for every budget, and enough entertainment within walking distance to keep anyone occupied for months, never mind the usual weekend stay or honeymoon. There are few cities which have as many luxury hotels as Las Vegas.'
          },
          {
            id: '2',
            from: 'Rebecca Moreno',
            to: 'Pedro',
            date: 'Yesterday at 12:32',
            content: 'Hi Pedro my friend! Quick reminder of our call in 2 hours. Don\'t forget!'
          },
          {
            id: '3',
            from: 'Michael Johnson',
            to: 'All',
            date: '19/04/2016 at 21:54',
            content: 'Never mind the usual weekend stay or honeymoon. There are few cities which have as many luxury hotels as Las Vegas.'
          }
        ])
      } finally {
        setLoading(false)
      }
    }

    fetchThreadDetails()
  }, [threadData])

  // Recompute connector when selection or layout changes
  useEffect(() => {
    const compute = () => {
      if (!selectedEmailId || !listRef.current || !emails.length) {
        setConnector(prev => ({ ...prev, visible: false }))
        return
      }
      const container = listRef.current
      const selectedEl = itemRefs.current[selectedEmailId]
      const lastId = emails[emails.length - 1]?.id
      const lastEl = itemRefs.current[lastId]
      if (!selectedEl || !lastEl) {
        setConnector(prev => ({ ...prev, visible: false }))
        return
      }
      const cr = container.getBoundingClientRect()
      const sr = selectedEl.getBoundingClientRect()
      const lr = lastEl.getBoundingClientRect()
      const left = sr.left - cr.left - 8 // align path center (x=8) to the card border
      const top = sr.top - cr.top + sr.height * 0.21 // move higher in the box
      const bottom = lr.top - cr.top + lr.height * 0.65
      setConnector({ visible: true, left, top, bottom })
    }
    compute()
    window.addEventListener('resize', compute)
    return () => window.removeEventListener('resize', compute)
  }, [selectedEmailId, emails])

  const handleGoBack = () => {
    navigate('/updates')
  }

  const handleEmailClick = (emailId) => {
    setSelectedEmailId(emailId)
  }

  if (!threadData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="text-center py-12">
            <p className="text-stone-600">No thread data available</p>
            <button
              onClick={handleGoBack}
              className="mt-4 px-4 py-2 bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header with back button */}
        <div className="flex items-center mb-8">
          <button
            onClick={handleGoBack}
            className="flex items-center space-x-2 text-stone-700 hover:text-stone-900 transition-colors"
          >
            <FiArrowLeft className="w-5 h-5" />
            <span className="text-sm font-medium">Back to Updates</span>
          </button>
        </div>

        {/* Subject line */}
        <div className="mb-8">
          <h1 className="text-2xl font-light text-stone-900 tracking-tight">
            {threadData.subject}
          </h1>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-start gap-12">
          {/* Left: Email thread */}
          <div className="flex-1 min-w-0">
            
            {/* Loading state */}
            {loading && (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900 mx-auto mb-4"></div>
                  <p className="text-stone-600">Loading thread details...</p>
                </div>
              </div>
            )}

            {/* Error state */}
            {error && !loading && (
              <div className="text-center py-8">
                <p className="text-red-600 mb-4">Failed to load thread details: {error}</p>
                <p className="text-stone-600 text-sm">Showing example data instead</p>
              </div>
            )}

            {/* Email thread */}
            {!loading && (
              <div ref={listRef} className="relative">
                {/* Connector line & circles */}
                {connector.visible && (
                  <>
                    {/* SVG curved line */}
                    <svg
                      className="pointer-events-none absolute inset-0"
                      style={{ left: `${connector.left}px` }}
                      width={16}
                      height={Math.max(0, connector.bottom)}
                    >
                      <path
                        d={`M4 ${connector.top - 3} C 0 ${connector.top - 3}, 0 ${connector.bottom}, 4 ${connector.bottom}`}
                        stroke="#d6d3d1"
                        strokeWidth="1"
                        fill="none"
                      />
                    </svg>
                    {/* Top circle */}
                    <div
                      className="absolute rounded-full bg-white"
                      style={{
                        left: connector.left + 4,
                        top: connector.top - 4,
                        width: 8,
                        height: 8,
                        boxShadow: '0 0 0 1px #62ADD1'
                      }}
                    />
                    {/* Bottom circle */}
                    <div
                      className="absolute rounded-full bg-white"
                      style={{
                        left: connector.left + 4,
                        top: connector.bottom - 4,
                        width: 8,
                        height: 8,
                        boxShadow: '0 0 0 1px #62ADD1'
                      }}
                    />
                  </>
                )}
                {emails.map((email) => (
                  <div
                    key={email.id}
                    onClick={() => handleEmailClick(email.id)}
                    className={`
                      bg-white rounded-lg border cursor-pointer transition-all duration-200
                      ${selectedEmailId === email.id 
                        ? 'border-[#62ADD1] shadow-md' 
                        : 'border-stone-200 hover:border-stone-300'
                      }
                      ${selectedEmailId === email.id ? 'my-4' : 'my-1'}
                    `}
                    ref={(el) => { if (el) itemRefs.current[email.id] = el }}
                  >
                    {/* Email header */}
                    <div className="px-6 py-4 border-b border-stone-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className="w-10 h-10 bg-stone-200 rounded-full flex items-center justify-center">
                            <span className="text-stone-600 font-medium text-sm">
                              {getDisplayName(email.from).charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-medium text-stone-900">{getDisplayName(email.from)}</span>
                            </div>
                            <div className="text-sm text-stone-500">
                              To {email.to}
                            </div>
                          </div>
                        </div>
                        <div className="text-sm text-stone-500">
                          {formatRelativeTime(email.date)}
                        </div>
                      </div>
                    </div>

                    {/* Email content */}
                    <div className="px-6 py-4">
                      <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                        {email.content}
                      </p>
                      {selectedEmailId === email.id && (
                        <div className="mt-4 flex items-center space-x-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleRemoveSelectedMessage() }}
                            className="px-3 py-1.5 text-sm border rounded-lg transition-colors hover:bg-stone-50"
                            style={{ borderColor: '#62ADD1', color: '#62ADD1' }}
                          >
                            Remove this message
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); console.log('Remove message and responses (stub):', email.id) }}
                            className="px-3 py-1.5 text-sm border rounded-lg transition-colors hover:bg-stone-50"
                            style={{ borderColor: '#62ADD1', color: '#62ADD1' }}
                          >
                            Remove this messages & responses below
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Manage Thread Panel */}
          <div className="w-full lg:w-[26rem] flex-shrink-0 -mt-8">
            <div className="py-5 pl-8 lg:pl-12 pr-0 sticky top-0">
              <h3 className="text-lg font-medium text-stone-900 mb-4">Manage Thread</h3>
              <p className="text-sm text-stone-600 mb-4 leading-relaxed">
                We've auto-added this thread to your Dupe. Select any email and hit remove to remove just that message from your Dupe. Remove the entire thread from your Dupe or move this thread to a new space using the buttons below
              </p>

              {/* Actions under description */}
              <div className="mb-6 flex items-center space-x-3">
                <button
                  onClick={handleMoveThread}
                  className="flex-1 px-3 py-1.5 text-sm border border-stone-800 text-stone-800 rounded-lg hover:bg-stone-50 transition-colors"
                >
                  Change Space
                </button>
                <button
                  onClick={handleDeleteThread}
                  className="flex-1 px-3 py-1.5 text-sm bg-stone-800 text-white rounded-lg hover:bg-stone-900 transition-colors"
                >
                  Delete Thread
                </button>
              </div>

              {/* Meta sections */}
              <div className="space-y-4 mb-4 mt-20">
                <div>
                  <div className="text-xs font-medium text-stone-600 uppercase tracking-wider mb-1">Space</div>
                  <div className="text-stone-900 text-sm">{threadData.space || 'Unknown Space'}</div>
                </div>
                <div className="border-t border-dashed border-stone-800"></div>
                <div>
                  <div className="text-xs font-medium text-stone-600 uppercase tracking-wider mb-1">Date Synced</div>
                  <div className="text-stone-900 text-sm">{threadData.dateSynced || 'Unknown'}</div>
                </div>
                <div className="border-t border-dashed border-stone-800"></div>
                <div>
                  <div className="text-xs font-medium text-stone-600 uppercase tracking-wider mb-1">Messages</div>
                  <div className="text-stone-900 text-sm">{emails.length}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 