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
      color: 'bg-stone-600'
    },
    {
      id: 'email',
      name: 'Email Import',
      description: 'Import knowledge from your email conversations (Coming Soon)',
      icon: FiMail,
      color: 'bg-stone-500',
      disabled: true
    },
    {
      id: 'slack',
      name: 'Slack Messages',
      description: 'Import conversations and channels from Slack (Coming Soon)',
      icon: FiMessageSquare,
      color: 'bg-stone-500',
      disabled: true
    },
    {
      id: 'files',
      name: 'Documents & Files',
      description: 'Upload PDFs, docs, and other file formats (Coming Soon)',
      icon: FiUpload,
      color: 'bg-stone-500',
      disabled: true
    },
    {
      id: 'notes',
      name: 'Meeting Notes',
      description: 'Upload structured meeting notes and minutes (Coming Soon)',
      icon: FiFileText,
      color: 'bg-stone-500',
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
        const { error: contentError } = await supabase.rpc('create_knowledge_item', {
          p_kb_id: kb.id,
          p_source_type: 'text',
          p_source_ref: 'manual_text_input',
          p_storage_path: null, // No storage path for manual text
          p_metadata: {
            title: 'Manual Text Input',
            created_via: 'create_kb_flow',
            content: kbData.content.trim() // Store the actual content in metadata instead
          },
          p_graphlit_content_id: null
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
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-medium text-stone-900 mb-2">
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
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 text-sm transition-all"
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
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 text-sm transition-all resize-none"
                />
              </div>
            </div>
          </div>
        )

      case 2:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-medium text-stone-900 mb-2">Choose Content Source</h2>
              <p className="text-stone-600 text-sm">
                How would you like to add content to your knowledge base?
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sourceTypes.map((source) => {
                const Icon = source.icon
                return (
                  <button
                    key={source.id}
                    onClick={() =>
                      !source.disabled && setKbData((prev) => ({ ...prev, sourceType: source.id }))
                    }
                    disabled={source.disabled}
                    className={`p-4 border-2 rounded-lg text-left transition-all ${
                      kbData.sourceType === source.id
                        ? 'border-sky-400 bg-sky-50/60'
                        : source.disabled
                          ? 'border-stone-200 bg-stone-50/60 opacity-50 cursor-not-allowed'
                          : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50/40'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <div className={`p-2 rounded-lg ${source.color}`}>
                        <Icon className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-stone-900 mb-1 text-sm">{source.name}</h3>
                        <p className="text-xs text-stone-600">{source.description}</p>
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
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-medium text-stone-900 mb-2">Add Content</h2>
              <p className="text-stone-600 text-sm">
                {kbData.sourceType === 'text'
                  ? 'Enter or paste your text content'
                  : `Add content using ${sourceTypes.find((s) => s.id === kbData.sourceType)?.name}`}
              </p>
            </div>

            {kbData.sourceType === 'text' && (
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-2">Text Content</label>
                <textarea
                  value={kbData.content}
                  onChange={(e) => setKbData((prev) => ({ ...prev, content: e.target.value }))}
                  placeholder="Enter your text content here..."
                  rows={12}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 text-sm transition-all resize-none"
                />
                <p className="text-xs text-stone-500 mt-2">
                  You can add more content later from the knowledge base page.
                </p>
              </div>
            )}

            {(kbData.sourceType === 'files' ||
              kbData.sourceType === 'notes' ||
              kbData.sourceType === 'email' ||
              kbData.sourceType === 'slack') && (
              <div className="p-6 border-2 border-dashed border-stone-300 rounded-lg text-center bg-stone-50/60">
                <div className="mb-4">
                  {kbData.sourceType === 'email' && (
                    <div className="w-10 h-10 bg-stone-100 rounded-lg flex items-center justify-center mx-auto">
                      <FiMail className="w-5 h-5 text-stone-400" />
                    </div>
                  )}
                  {kbData.sourceType === 'slack' && (
                    <div className="w-10 h-10 bg-stone-100 rounded-lg flex items-center justify-center mx-auto">
                      <FiMessageSquare className="w-5 h-5 text-stone-400" />
                    </div>
                  )}
                  {kbData.sourceType === 'files' && (
                    <div className="w-10 h-10 bg-stone-100 rounded-lg flex items-center justify-center mx-auto">
                      <FiUpload className="w-5 h-5 text-stone-400" />
                    </div>
                  )}
                  {kbData.sourceType === 'notes' && (
                    <div className="w-10 h-10 bg-stone-100 rounded-lg flex items-center justify-center mx-auto">
                      <FiFileText className="w-5 h-5 text-stone-400" />
                    </div>
                  )}
                </div>
                <h3 className="text-base font-medium text-stone-700 mb-2">Coming Soon</h3>
                <p className="text-stone-500 text-sm">
                  {kbData.sourceType === 'email' &&
                    'Email integration will allow you to import conversations and extract knowledge from your email history.'}
                  {kbData.sourceType === 'slack' &&
                    'Slack integration will allow you to import channel conversations and direct messages.'}
                  {kbData.sourceType === 'files' &&
                    'File upload functionality will support PDFs, Word docs, text files, and more.'}
                  {kbData.sourceType === 'notes' &&
                    'Meeting notes upload will help you organize and search through your meeting minutes and notes.'}
                </p>
                <p className="text-xs text-stone-400 mt-3">
                  For now, you can create the knowledge base and add content later.
                </p>
              </div>
            )}
          </div>
        )

      case 4:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-medium text-stone-900 mb-2">Sharing & Privacy</h2>
              <p className="text-stone-600 text-sm">Choose who can access your knowledge base</p>
            </div>

            <div className="space-y-3">
              {visibilityOptions.map((option) => {
                const Icon = option.icon
                return (
                  <button
                    key={option.id}
                    onClick={() => setKbData((prev) => ({ ...prev, visibility: option.id }))}
                    className={`w-full p-4 border-2 rounded-lg text-left transition-all ${
                      kbData.visibility === option.id
                        ? 'border-sky-400 bg-sky-50/60'
                        : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50/40'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`w-5 h-5 ${option.color}`} />
                      <div className="flex-1">
                        <h3 className="font-medium text-stone-900 mb-1 text-sm">{option.name}</h3>
                        <p className="text-xs text-stone-600">{option.description}</p>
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
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate('/kbmanager')}
            className="flex items-center space-x-2 text-stone-600 hover:text-stone-900 transition-colors"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to Knowledge Bases</span>
          </button>

          <div className="flex items-center space-x-4">
            <span className="text-xs text-stone-500">Step {step} of 4</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            {[1, 2, 3, 4].map((stepNum) => (
              <div
                key={stepNum}
                className={`flex items-center justify-center w-7 h-7 rounded-lg text-xs font-medium ${
                  stepNum <= step ? 'bg-sky-400 text-white' : 'bg-stone-200 text-stone-600'
                }`}
              >
                {stepNum}
              </div>
            ))}
          </div>
          <div className="w-full bg-stone-200 rounded-full h-1.5">
            <div
              className="bg-sky-400 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6 mb-6">{renderStepContent()}</div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-4 bg-red-50/80 backdrop-blur border border-red-200/60 rounded-xl">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            className="px-4 py-2 border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
          >
            Previous
          </button>

          <div className="flex space-x-3">
            {step < 4 ? (
              <button
                onClick={() => setStep(step + 1)}
                disabled={!canProceed()}
                className="px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
              >
                Next
              </button>
            ) : (
              <button
                onClick={handleCreateKB}
                disabled={!canProceed() || isCreating}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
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
