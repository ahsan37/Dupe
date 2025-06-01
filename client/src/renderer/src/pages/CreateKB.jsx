import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { supabase } from '../supabaseClient'
import {
  FiUpload,
  FiMail,
  FiMessageSquare,
  FiFileText,
  FiType,
  FiGlobe,
  FiLock,
  FiUsers,
  FiArrowLeft
} from 'react-icons/fi'

export default function CreateKB() {
  const navigate = useNavigate()
  const { createKnowledgeBase } = useKnowledgeBases()
  const [step, setStep] = useState(1)
  const [kbData, setKbData] = useState({
    name: '',
    description: '',
    visibility: 'private',
    sourceType: '',
    content: '',
    files: []
  })
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')

  const sourceTypes = [
    {
      id: 'text',
      name: 'Text Input',
      description: 'Manually input or paste text content',
      icon: FiType,
      color: 'from-gray-500 to-gray-600'
    },
    {
      id: 'email',
      name: 'Email Import',
      description: 'Import knowledge from your email conversations (Coming Soon)',
      icon: FiMail,
      color: 'from-blue-500 to-blue-600',
      disabled: true
    },
    {
      id: 'slack',
      name: 'Slack Messages',
      description: 'Import conversations and channels from Slack (Coming Soon)',
      icon: FiMessageSquare,
      color: 'from-purple-500 to-purple-600',
      disabled: true
    },
    {
      id: 'files',
      name: 'Documents & Files',
      description: 'Upload PDFs, docs, and other file formats (Coming Soon)',
      icon: FiUpload,
      color: 'from-orange-500 to-orange-600',
      disabled: true
    },
    {
      id: 'notes',
      name: 'Meeting Notes',
      description: 'Upload structured meeting notes and minutes (Coming Soon)',
      icon: FiFileText,
      color: 'from-green-500 to-green-600',
      disabled: true
    }
  ]

  const visibilityOptions = [
    {
      id: 'private',
      name: 'Private',
      description: 'Only you can access this knowledge base',
      icon: FiLock,
      color: 'text-red-600'
    },
    {
      id: 'org',
      name: 'Organization',
      description: 'Share with your organization',
      icon: FiUsers,
      color: 'text-blue-600'
    },
    {
      id: 'public',
      name: 'Public',
      description: 'Anyone can discover and access this knowledge base',
      icon: FiGlobe,
      color: 'text-green-600'
    }
  ]

  const handleCreateKB = async () => {
    setIsCreating(true)
    setError('')

    try {
      // Create the knowledge base
      const kb = await createKnowledgeBase({
        name: kbData.name.trim(),
        visibility: kbData.visibility,
        description: kbData.description.trim() || null
      })

      // Add text content as knowledge item if provided
      if (kbData.content.trim()) {
        const { error: contentError } = await supabase.from('knowledge_items').insert({
          kb_id: kb.id,
          source_type: 'text',
          raw_text: kbData.content.trim(),
          metadata: {
            title: 'Manual Text Input',
            created_via: 'create_kb_flow'
          }
        })

        if (contentError) {
          console.warn('Error adding text content:', contentError)
          // Don't fail the entire creation for this
        }
      }

      console.log('Knowledge base created:', kb)
      navigate('/kbmanager')
    } catch (err) {
      console.error('Error creating KB:', err)
      setError(err.message || 'Failed to create knowledge base')
    } finally {
      setIsCreating(false)
    }
  }

  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                Create New Knowledge Base
              </h2>
              <p className="text-gray-600">
                Start by giving your knowledge base a name and description
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Knowledge Base Name
                </label>
                <input
                  type="text"
                  value={kbData.name}
                  onChange={(e) => setKbData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Project Alpha Documentation"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={kbData.description}
                  onChange={(e) => setKbData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe what this knowledge base contains..."
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>
        )

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Choose Content Source</h2>
              <p className="text-gray-600">
                How would you like to add content to your knowledge base?
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sourceTypes.map((source) => {
                const Icon = source.icon
                return (
                  <button
                    key={source.id}
                    onClick={() =>
                      !source.disabled && setKbData((prev) => ({ ...prev, sourceType: source.id }))
                    }
                    disabled={source.disabled}
                    className={`p-6 border-2 rounded-xl text-left transition-all ${
                      kbData.sourceType === source.id
                        ? 'border-blue-500 bg-blue-50'
                        : source.disabled
                          ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
                          : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start space-x-4">
                      <div className={`p-3 rounded-lg bg-gradient-to-r ${source.color}`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-900 mb-1">{source.name}</h3>
                        <p className="text-sm text-gray-600">{source.description}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Add Content</h2>
              <p className="text-gray-600">
                {kbData.sourceType === 'text'
                  ? 'Enter or paste your text content'
                  : `Add content using ${sourceTypes.find((s) => s.id === kbData.sourceType)?.name}`}
              </p>
            </div>

            {kbData.sourceType === 'text' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Text Content</label>
                <textarea
                  value={kbData.content}
                  onChange={(e) => setKbData((prev) => ({ ...prev, content: e.target.value }))}
                  placeholder="Enter your text content here..."
                  rows={12}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-sm text-gray-500 mt-2">
                  You can add more content later from the knowledge base page.
                </p>
              </div>
            )}

            {(kbData.sourceType === 'files' ||
              kbData.sourceType === 'notes' ||
              kbData.sourceType === 'email' ||
              kbData.sourceType === 'slack') && (
              <div className="p-8 border-2 border-dashed border-gray-300 rounded-lg text-center bg-gray-50">
                <div className="mb-4">
                  {kbData.sourceType === 'email' && (
                    <FiMail className="w-12 h-12 text-gray-400 mx-auto" />
                  )}
                  {kbData.sourceType === 'slack' && (
                    <FiMessageSquare className="w-12 h-12 text-gray-400 mx-auto" />
                  )}
                  {kbData.sourceType === 'files' && (
                    <FiUpload className="w-12 h-12 text-gray-400 mx-auto" />
                  )}
                  {kbData.sourceType === 'notes' && (
                    <FiFileText className="w-12 h-12 text-gray-400 mx-auto" />
                  )}
                </div>
                <h3 className="text-lg font-medium text-gray-700 mb-2">Coming Soon</h3>
                <p className="text-gray-500">
                  {kbData.sourceType === 'email' &&
                    'Email integration will allow you to import conversations and extract knowledge from your email history.'}
                  {kbData.sourceType === 'slack' &&
                    'Slack integration will allow you to import channel conversations and direct messages.'}
                  {kbData.sourceType === 'files' &&
                    'File upload functionality will support PDFs, Word docs, text files, and more.'}
                  {kbData.sourceType === 'notes' &&
                    'Meeting notes upload will help you organize and search through your meeting minutes and notes.'}
                </p>
                <p className="text-sm text-gray-400 mt-3">
                  For now, you can create the knowledge base and add content later.
                </p>
              </div>
            )}
          </div>
        )

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Sharing & Privacy</h2>
              <p className="text-gray-600">Choose who can access your knowledge base</p>
            </div>

            <div className="space-y-4">
              {visibilityOptions.map((option) => {
                const Icon = option.icon
                return (
                  <button
                    key={option.id}
                    onClick={() => setKbData((prev) => ({ ...prev, visibility: option.id }))}
                    className={`w-full p-4 border-2 rounded-xl text-left transition-all ${
                      kbData.visibility === option.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center space-x-4">
                      <Icon className={`w-6 h-6 ${option.color}`} />
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-900 mb-1">{option.name}</h3>
                        <p className="text-sm text-gray-600">{option.description}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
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
        return kbData.sourceType !== ''
      case 3:
        // For text input, require content
        if (kbData.sourceType === 'text') {
          return kbData.content.trim().length > 0
        }
        // For files/notes (coming soon), allow proceeding without content
        return true
      case 4:
        return kbData.visibility !== ''
      default:
        return false
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate('/kbmanager')}
            className="flex items-center space-x-2 text-gray-600 hover:text-gray-900"
          >
            <FiArrowLeft className="w-5 h-5" />
            <span>Back to Knowledge Bases</span>
          </button>

          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-500">Step {step} of 4</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            {[1, 2, 3, 4].map((stepNum) => (
              <div
                key={stepNum}
                className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                  stepNum <= step ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
                }`}
              >
                {stepNum}
              </div>
            ))}
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-xl shadow-sm p-8 mb-8">{renderStepContent()}</div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>

          <div className="flex space-x-3">
            {step < 4 ? (
              <button
                onClick={() => setStep(step + 1)}
                disabled={!canProceed()}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            ) : (
              <button
                onClick={handleCreateKB}
                disabled={!canProceed() || isCreating}
                className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreating ? 'Creating...' : 'Create Knowledge Base'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
