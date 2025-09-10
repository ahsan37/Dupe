import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { FiArrowLeft, FiType, FiUpload } from 'react-icons/fi'
import FileUploader from '../components/FileUploader'
import TextInput from '../components/TextInput'

export default function CreateKB() {
  const navigate = useNavigate()
  const { createKnowledgeBase } = useKnowledgeBases()
  const [step, setStep] = useState(1)
  const [kbData, setKbData] = useState({
    name: '',
    description: ''
  })
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')
  const [createdKB, setCreatedKB] = useState(null)
  const [selectedTab, setSelectedTab] = useState('manual')
  const [contentLoading, setContentLoading] = useState(false)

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

  const handleCreateKB = async () => {
    setIsCreating(true)
    setError('')

    try {
      // Create the knowledge base
      const kb = await createKnowledgeBase({
        name: kbData.name.trim(),
        description: kbData.description.trim() || null
      })

      console.log('Knowledge base created:', kb)
      setCreatedKB(kb)
      
      // Move to content addition step
      setStep(2)
    } catch (err) {
      console.error('Error creating KB:', err)
      setError(err.message || 'Failed to create knowledge base')
    } finally {
      setIsCreating(false)
    }
  }

  // Text ingestion success handler
  const handleTextIngested = (result) => {
    console.log('Text ingestion result:', result)
    setContentLoading(true)
    // Navigate to KB view after successful content addition
    setTimeout(() => {
      navigate(`/kb/${createdKB.id}`)
    }, 2000)
  }

  // File upload success handler
  const handleFileUploadComplete = (results) => {
    console.log('Files uploaded via FileUploader:', results)
    setContentLoading(true)
    // Navigate to KB view after successful file upload
    setTimeout(() => {
      navigate(`/kb/${createdKB.id}`)
    }, 1500)
  }

  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-stone-700 mb-2">
                Create New Knowledge Base
              </h2>
              <p className="text-stone-600 text-sm">
                Start by giving your knowledge base a name and description
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-2">
                  Knowledge Base Name
                </label>
                <input
                  type="text"
                  value={kbData.name}
                  onChange={(e) => setKbData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Project Alpha Documentation"
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-stone-800 text-sm transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={kbData.description}
                  onChange={(e) => setKbData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe what this knowledge base contains..."
                  rows={3}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-stone-800 text-sm transition-all resize-none"
                />
              </div>
            </div>
          </div>
        )

      case 2:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-stone-700 mb-2">Add Content</h2>
              <p className="text-stone-600 text-sm">
                Add content to your new knowledge base "{createdKB?.name}"
              </p>
            </div>

            {/* Content Source Tabs */}
            <div className="border-b border-stone-200/50">
              <nav className="flex">
                {contentSources.map((source) => {
                  const Icon = source.icon
                  return (
                    <button
                      key={source.id}
                      onClick={() => setSelectedTab(source.id)}
                      className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 text-sm font-medium transition-colors ${
                        selectedTab === source.id
                          ? 'bg-stone-50 text-stone-900 border-b-2 border-stone-800'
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
            <div className="p-6">
              {selectedTab === 'manual' ? (
                <TextInput onTextIngested={handleTextIngested} selectedKBs={[createdKB?.id]} />
              ) : (
                <div className="space-y-5">
                  <p className="text-sm text-stone-600">
                    Upload documents like PDF, DOCX, TXT, and more. These will be processed and added to
                    your knowledge base.
                  </p>
                  <FileUploader
                    kbIds={[createdKB?.id]}
                    onFilesUploaded={handleFileUploadComplete}
                    maxFiles={10}
                    maxSizePerFile={50 * 1024 * 1024} 
                  />
                  {contentLoading && (
                    <div className="flex justify-center items-center pt-4">
                      <div className="w-4 h-4 border-2 border-stone-600 border-t-transparent rounded-full animate-spin mr-2"></div>
                      <span className="text-sm text-stone-600">Processing and navigating...</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )

      default:
        return null
    }
  }

  const canProceed = () => {
    switch (step) {
      case 1:
        return kbData.name.trim().length > 0
      case 2:
        return true // Content addition is optional
      default:
        return false
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <button
              onClick={() => navigate('/kbmanager')}
              className="flex items-center gap-2 text-stone-600 hover:text-stone-900 transition-colors text-sm font-medium mb-3"
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>Back to My Dupe</span>
            </button>
            <h1 className="text-3xl font-light text-stone-900 tracking-tight">Create Knowledge Base</h1>
            <p className="text-stone-600 mt-1">Set up a new space to organize your knowledge</p>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-stone-500">Step {step} of 2</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            {[1, 2].map((stepNum) => (
              <div
                key={stepNum}
                className={`flex items-center justify-center w-7 h-7 rounded-xl text-xs font-medium ${
                  stepNum <= step ? 'bg-stone-800 text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {stepNum}
              </div>
            ))}
          </div>
          <div className="w-full bg-stone-200 rounded-full h-1.5">
            <div
              className="bg-stone-800 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${(step / 2) * 100}%` }}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white/90 backdrop-blur-sm border border-stone-800 rounded-xl p-6 mb-6">
          {renderStepContent()}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-4 bg-stone-50 backdrop-blur border border-stone-300 rounded-xl">
            <p className="text-stone-700 text-sm">{error}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            className="px-4 py-2 border border-stone-300 rounded-xl text-stone-700 hover:bg-stone-50 hover:border-stone-400 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
          >
            Previous
          </button>

          <div className="flex gap-3">
            {step === 1 ? (
              <button
                onClick={handleCreateKB}
                disabled={!canProceed() || isCreating}
                className="px-4 py-2 bg-stone-800 text-white rounded-xl hover:bg-stone-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
              >
                {isCreating ? 'Creating...' : 'Create Knowledge Base'}
              </button>
            ) : (
              <button
                onClick={() => navigate(`/kb/${createdKB?.id}`)}
                className="px-4 py-2 bg-stone-800 text-white rounded-xl hover:bg-stone-700 text-sm font-medium transition-colors"
              >
                Skip & View KB
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
