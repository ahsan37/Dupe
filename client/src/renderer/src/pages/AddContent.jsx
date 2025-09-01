import { useEffect, useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import FileUploader from '../components/FileUploader'
import TextInput from '../components/TextInput'
import { FiArrowLeft, FiType, FiUpload } from 'react-icons/fi'

export default function AddContent() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { knowledgeBases, loading: kbLoading } = useKnowledgeBases()
  const [selectedTab, setSelectedTab] = useState('manual')
  const [loading, setLoading] = useState(false)
  const [allowNotFound, setAllowNotFound] = useState(false)

  // Text ingestion success handler
  const handleTextIngested = (result) => {
    console.log('Text ingestion result:', result)
    // Optionally show a success message or navigate back
    setTimeout(() => {
      navigate(`/kb/${id}`)
    }, 2000) // Delay to show the success message
  }

  // Prefer KB from navigation state to avoid waiting on list fetch
  const kbFromNav = location.state?.kb
  const [resolvedKb, setResolvedKb] = useState(kbFromNav || null)
  // Hydrate from list only if not provided via navigation
  useEffect(() => {
    if (!resolvedKb && knowledgeBases?.length) {
      const fromList = knowledgeBases.find((k) => k.id === id) || null
      setResolvedKb(fromList)
    }
  }, [resolvedKb, knowledgeBases, id])

  // Small delay to prevent transient 404 flashes (skip if KB provided via nav)
  useEffect(() => {
    const t = setTimeout(() => setAllowNotFound(true), kbFromNav ? 0 : 200)
    return () => clearTimeout(t)
  }, [])

  // If we have KB via navigation, avoid loading spinner swap
  const effectiveKbLoading = kbFromNav ? false : kbLoading

  // Show loading state while fetching knowledge bases (unless KB already provided)
  if (effectiveKbLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 flex items-center justify-center">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-stone-800"></div>
      </div>
    )
  }

  const handleFileUploadComplete = (results) => {
    console.log('Files uploaded via FileUploader:', results)
    setLoading(true) // Show a brief loading/transition state
    // Optionally, check results for errors and display messages
    // For now, assume success and navigate
    setTimeout(() => {
      setLoading(false)
      navigate(`/kb/${id}`)
    }, 1500) // Delay to allow user to see confirmation from uploader if any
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
    }
  ]

  const renderTabContent = () => {
    switch (selectedTab) {
      case 'manual':
        return (
          <div className="p-6">
            <TextInput onTextIngested={handleTextIngested} selectedKBs={[id]} />
          </div>
        )

      case 'files':
        return (
          <div className="space-y-5">
            <p className="text-sm text-stone-600">
              Upload documents like PDF, DOCX, TXT, and more. These will be processed and added to
              your knowledge base.
            </p>
            <FileUploader
              kbIds={[id]}
              onFilesUploaded={handleFileUploadComplete}
              maxFiles={10}
              maxSizePerFile={50 * 1024 * 1024} 
            />
            {loading && (
              <div className="flex justify-center items-center pt-4">
                <div className="w-4 h-4 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mr-2"></div>
                <span className="text-sm text-stone-600">Processing and navigating...</span>
              </div>
            )}
          </div>
        )

      default:
        return null
    }
  }

  if (!resolvedKb && !effectiveKbLoading && allowNotFound) {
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
            <span className="text-sm font-medium">Back to {resolvedKb?.name || 'Knowledge Base'}</span>
          </button>
        </div>

        {/* Title */}
        <div className="mb-6">
          <h1 className="text-xl font-medium text-stone-900 mb-2">Add Content</h1>
          <p className="text-stone-600 text-sm">
            Add content to your knowledge base by typing directly or uploading files
          </p>
        </div>

        {/* Content Source Tabs */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl overflow-hidden">
          {/* Tab Headers */}
          <div className="border-b border-stone-200/50">
            <nav className="flex">
              {contentSources.map((source) => {
                const Icon = source.icon

                return (
                  <button
                    key={source.id}
                    onClick={() => setSelectedTab(source.id)}
                    className={`flex-1 flex items-center justify-center space-x-2 px-4 py-4 text-sm font-medium transition-colors ${
                      selectedTab === source.id
                        ? 'bg-sky-50/80 text-sky-600 border-b-2 border-sky-400'
                        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50/60'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{source.name}</span>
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
