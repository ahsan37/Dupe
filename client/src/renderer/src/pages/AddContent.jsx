import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import meetingNotesService from '../services/meeting-notes'
import FileUploader from '../components/FileUploader'
import {
  FiArrowLeft,
  FiFileText,
  FiType,
  FiCalendar,
  FiMessageSquare,
  FiMail,
  FiCheck,
  FiClock,
  FiUsers,
  FiExternalLink,
  FiPlus,
  FiUpload
} from 'react-icons/fi'

export default function AddContent() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { knowledgeBases } = useKnowledgeBases()
  const [selectedTab, setSelectedTab] = useState('manual')
  const [loading, setLoading] = useState(false)
  const [selectedItems, setSelectedItems] = useState([])

  // Integration status
  const [integrationStatus, setIntegrationStatus] = useState({
    meetings: { connected: false, loading: true },
    slack: { connected: false, loading: false }, // Not implemented yet
    email: { connected: false, loading: false } // Not implemented yet
  })

  // Content from integrations
  const [availableContent, setAvailableContent] = useState({
    meetings: [],
    slack: [],
    email: []
  })

  // Manual text input
  const [manualContent, setManualContent] = useState({
    title: '',
    content: ''
  })

  // Mock dupe ID - in real app, get this from auth context
  const dupeId = 'mock-dupe-id'

  // Find the current KB
  const kb = knowledgeBases.find((kb) => kb.id === id)

  useEffect(() => {
    loadIntegrationData()
  }, [])

  const handleFileUploadComplete = (results) => {
    console.log('Files uploaded via FileUploader:', results);
    setLoading(true); // Show a brief loading/transition state
    // Optionally, check results for errors and display messages
    // For now, assume success and navigate
    setTimeout(() => {
      setLoading(false);
      navigate(`/kb/${id}`);
    }, 1500); // Delay to allow user to see confirmation from uploader if any
  }

  const loadIntegrationData = async () => {
    // Check meeting notes integration
    try {
      const meetingStatus = await meetingNotesService.getStatus(dupeId)
      setIntegrationStatus((prev) => ({
        ...prev,
        meetings: { connected: meetingStatus.connected, loading: false }
      }))

      if (meetingStatus.connected) {
        const meetingsResult = await meetingNotesService.getMeetings(dupeId)
        if (meetingsResult.success) {
          setAvailableContent((prev) => ({
            ...prev,
            meetings: meetingsResult.meetings.filter((m) => m.has_transcript)
          }))
        }
      }
    } catch (error) {
      console.error('Failed to load meeting data:', error)
      setIntegrationStatus((prev) => ({
        ...prev,
        meetings: { connected: false, loading: false }
      }))
    }

    // TODO: Add Slack and Email integration checks here
    // For now, they remain disconnected
  }

  const handleItemToggle = (itemId, sourceType) => {
    setSelectedItems((prev) => {
      const key = `${sourceType}-${itemId}`
      if (prev.includes(key)) {
        return prev.filter((item) => item !== key)
      } else {
        return [...prev, key]
      }
    })
  }

  const handleAddContent = async () => {
    setLoading(true)
    try {
      // TODO: Implement actual content addition to KB
      console.log('Adding content:', { selectedItems, manualContent })

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 2000))

      // Navigate back to KB view
      navigate(`/kb/${id}`)
    } catch (error) {
      console.error('Failed to add content:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleManualSubmit = async () => {
    if (!manualContent.content.trim()) return

    setLoading(true)
    try {
      // TODO: Implement manual content addition
      console.log('Adding manual content:', manualContent)
      await new Promise((resolve) => setTimeout(resolve, 1000))
      navigate(`/kb/${id}`)
    } catch (error) {
      console.error('Failed to add manual content:', error)
    } finally {
      setLoading(false)
    }
  }

  const contentSources = [
    {
      id: 'manual',
      name: 'Manual Input',
      description: 'Type or paste content directly',
      icon: FiType,
      available: true
    },
    {
      id: 'files',
      name: 'Upload Files',
      description: 'Upload PDF, DOCX, TXT, etc.',
      icon: FiUpload,
      available: true
    },
    {
      id: 'meetings',
      name: 'Meeting Notes',
      description: 'Import from recorded meetings',
      icon: FiCalendar,
      available: integrationStatus.meetings.connected,
      loading: integrationStatus.meetings.loading
    },
    {
      id: 'slack',
      name: 'Slack Messages',
      description: 'Import conversations from Slack',
      icon: FiMessageSquare,
      available: integrationStatus.slack.connected,
      comingSoon: true
    },
    {
      id: 'email',
      name: 'Email',
      description: 'Import email conversations',
      icon: FiMail,
      available: integrationStatus.email.connected,
      comingSoon: true
    }
  ]

  const renderTabContent = () => {
    switch (selectedTab) {
      case 'manual':
        return (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-2">Content Title</label>
              <input
                type="text"
                value={manualContent.title}
                onChange={(e) => setManualContent((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Enter a title for this content"
                className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 text-sm transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-2">Content</label>
              <textarea
                value={manualContent.content}
                onChange={(e) => setManualContent((prev) => ({ ...prev, content: e.target.value }))}
                placeholder="Paste or type your content here..."
                rows={12}
                className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 text-sm transition-all resize-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleManualSubmit}
                disabled={!manualContent.content.trim() || loading}
                className="flex items-center space-x-2 px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <FiPlus className="w-4 h-4" />
                )}
                <span>{loading ? 'Adding...' : 'Add Content'}</span>
              </button>
            </div>
          </div>
        )

      case 'files':
        return (
          <div className="space-y-5">
            <p className="text-sm text-stone-600">
              Upload documents like PDF, DOCX, TXT, and more. These will be processed and added to your knowledge base.
            </p>
            <FileUploader 
              kbIds={[id]} 
              onFilesUploaded={handleFileUploadComplete} 
              maxFiles={10} 
              maxSizePerFile={50 * 1024 * 1024} // 50MB, example size
            />
            {loading && (
              <div className="flex justify-center items-center pt-4">
                <div className="w-4 h-4 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mr-2"></div>
                <span className="text-sm text-stone-600">Processing and navigating...</span>
              </div>
            )}
          </div>
        )

      case 'meetings':
        if (!integrationStatus.meetings.connected) {
          return (
            <div className="text-center py-8">
              <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <FiCalendar className="w-6 h-6 text-stone-400" />
              </div>
              <h3 className="text-base font-medium text-stone-900 mb-2">
                Meeting Notes Not Connected
              </h3>
              <p className="text-stone-600 text-sm mb-4">
                Connect your calendar to import meeting transcripts and notes.
              </p>
              <button
                onClick={() => navigate('/integrations')}
                className="flex items-center space-x-2 px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 text-sm font-medium transition-colors mx-auto"
              >
                <FiExternalLink className="w-4 h-4" />
                <span>Connect Calendar</span>
              </button>
            </div>
          )
        }

        return (
          <div className="space-y-4">
            {availableContent.meetings.length > 0 ? (
              <>
                <div className="flex justify-between items-center">
                  <p className="text-sm text-stone-600">
                    Select meetings to import transcripts and notes
                  </p>
                  <span className="text-xs text-stone-500">
                    {selectedItems.filter((item) => item.startsWith('meetings-')).length} selected
                  </span>
                </div>

                <div className="space-y-3">
                  {availableContent.meetings.map((meeting) => (
                    <div
                      key={meeting.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-all ${
                        selectedItems.includes(`meetings-${meeting.id}`)
                          ? 'border-sky-400 bg-sky-50/60'
                          : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50/40'
                      }`}
                      onClick={() => handleItemToggle(meeting.id, 'meetings')}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="text-sm font-medium text-stone-900">{meeting.title}</h4>
                            {meeting.is_manual && (
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs">
                                Manual
                              </span>
                            )}
                          </div>

                          <div className="flex items-center space-x-4 text-xs text-stone-500 mb-2">
                            <div className="flex items-center space-x-1">
                              <FiClock className="w-3 h-3" />
                              <span>{new Date(meeting.scheduled_start).toLocaleDateString()}</span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <FiUsers className="w-3 h-3" />
                              <span>{meeting.participants_count} participants</span>
                            </div>
                            <span className="capitalize">{meeting.platform}</span>
                          </div>

                          <div className="flex items-center space-x-3">
                            {meeting.has_transcript && (
                              <span className="flex items-center space-x-1 text-xs text-green-600">
                                <FiCheck className="w-3 h-3" />
                                <span>Transcript</span>
                              </span>
                            )}
                            {meeting.has_recording && (
                              <span className="flex items-center space-x-1 text-xs text-blue-600">
                                <FiCheck className="w-3 h-3" />
                                <span>Recording</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                            selectedItems.includes(`meetings-${meeting.id}`)
                              ? 'bg-sky-400 border-sky-400'
                              : 'border-stone-300 bg-white'
                          }`}
                        >
                          {selectedItems.includes(`meetings-${meeting.id}`) && (
                            <FiCheck className="text-white" size={12} />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {selectedItems.filter((item) => item.startsWith('meetings-')).length > 0 && (
                  <div className="flex justify-end pt-4 border-t border-stone-200">
                    <button
                      onClick={handleAddContent}
                      disabled={loading}
                      className="flex items-center space-x-2 px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
                    >
                      {loading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <FiPlus className="w-4 h-4" />
                      )}
                      <span>
                        {loading
                          ? 'Adding...'
                          : `Add ${selectedItems.filter((item) => item.startsWith('meetings-')).length} Meeting${selectedItems.filter((item) => item.startsWith('meetings-')).length !== 1 ? 's' : ''}`}
                      </span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8">
                <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <FiFileText className="w-6 h-6 text-stone-400" />
                </div>
                <p className="text-stone-500 text-sm">No meeting transcripts available yet.</p>
              </div>
            )}
          </div>
        )

      case 'slack':
      case 'email':
        return (
          <div className="text-center py-8">
            <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
              {selectedTab === 'slack' ? (
                <FiMessageSquare className="w-6 h-6 text-stone-400" />
              ) : (
                <FiMail className="w-6 h-6 text-stone-400" />
              )}
            </div>
            <h3 className="text-base font-medium text-stone-900 mb-2">Coming Soon</h3>
            <p className="text-stone-600 text-sm mb-4">
              {selectedTab === 'slack'
                ? 'Slack integration will allow you to import conversations and channels.'
                : 'Email integration will allow you to import email conversations.'}
            </p>
            <button
              onClick={() => navigate('/integrations')}
              className="flex items-center space-x-2 px-4 py-2 bg-stone-600 text-white rounded-lg hover:bg-stone-700 text-sm font-medium transition-colors mx-auto"
            >
              <span>View Integrations</span>
            </button>
          </div>
        )

      default:
        return null
    }
  }

  if (!kb) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="bg-red-50/80 backdrop-blur border border-red-200/60 rounded-xl p-6">
            <h2 className="text-base font-medium text-red-900 mb-2">Knowledge base not found</h2>
            <p className="text-red-700 text-sm mb-4">
              The knowledge base you are trying to add content to does not exist.
            </p>
            <button
              onClick={() => navigate('/kbmanager')}
              className="flex items-center space-x-2 text-red-700 hover:text-red-900 text-sm font-medium"
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>Back to Knowledge Bases</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-5xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate(`/kb/${id}`)}
            className="flex items-center space-x-2 text-stone-600 hover:text-stone-900 transition-colors"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to {kb.name}</span>
          </button>
        </div>

        {/* Title */}
        <div className="mb-6">
          <h1 className="text-xl font-medium text-stone-900 mb-2">Add Content</h1>
          <p className="text-stone-600 text-sm">
            Choose a content source and import knowledge into your knowledge base
          </p>
        </div>

        {/* Content Source Tabs */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl overflow-hidden">
          {/* Tab Headers */}
          <div className="border-b border-stone-200/50">
            <nav className="flex">
              {contentSources.map((source) => {
                const Icon = source.icon
                const isDisabled = !source.available && !source.comingSoon

                return (
                  <button
                    key={source.id}
                    onClick={() => !isDisabled && setSelectedTab(source.id)}
                    disabled={isDisabled}
                    className={`flex-1 flex items-center justify-center space-x-2 px-4 py-4 text-sm font-medium transition-colors ${
                      selectedTab === source.id
                        ? 'bg-sky-50/80 text-sky-600 border-b-2 border-sky-400'
                        : isDisabled
                          ? 'text-stone-400 cursor-not-allowed'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50/60'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{source.name}</span>
                    {source.loading && (
                      <div className="w-3 h-3 border-2 border-stone-300 border-t-stone-600 rounded-full animate-spin"></div>
                    )}
                    {source.comingSoon && (
                      <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded text-xs">
                        Soon
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-6">{renderTabContent()}</div>
        </div>
      </div>
    </div>
  )
}
