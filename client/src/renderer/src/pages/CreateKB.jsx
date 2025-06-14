import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { FiGlobe, FiLock, FiUsers, FiArrowLeft } from 'react-icons/fi'

export default function CreateKB() {
  const navigate = useNavigate()
  const { createKnowledgeBase } = useKnowledgeBases()
  const [step, setStep] = useState(1)
  const [kbData, setKbData] = useState({
    name: '',
    description: '',
    visibility: 'private'
  })
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')

  const visibilityOptions = [
    {
      id: 'private',
      name: 'Private',
      description: 'Only you can access this knowledge base',
      icon: FiLock,
      color: 'text-stone-700'
    },
    {
      id: 'org',
      name: 'Organization',
      description: 'Share with your organization',
      icon: FiUsers,
      color: 'text-sky-600'
    },
    {
      id: 'public',
      name: 'Public',
      description: 'Anyone can discover and access this knowledge base',
      icon: FiGlobe,
      color: 'text-stone-600'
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

      console.log('Knowledge base created:', kb)

      // Navigate to KB manager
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
              <h2 className="text-lg font-semibold text-stone-700 mb-2">Sharing & Privacy</h2>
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
                        <h3 className="font-medium text-stone-700 mb-1 text-sm">{option.name}</h3>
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
        return kbData.visibility !== ''
      default:
        return false
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-100 to-yellow-50/60">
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
            <span className="text-xs text-stone-500">Step {step} of 2</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            {[1, 2].map((stepNum) => (
              <div
                key={stepNum}
                className={`flex items-center justify-center w-7 h-7 rounded-lg text-xs font-medium ${
                  stepNum <= step ? 'bg-sky-500 text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {stepNum}
              </div>
            ))}
          </div>
          <div className="w-full bg-stone-200 rounded-full h-1.5">
            <div
              className="bg-sky-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${(step / 2) * 100}%` }}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-xl p-6 mb-6 shadow-sm">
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
            className="px-4 py-2 border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 hover:border-stone-400 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
          >
            Previous
          </button>

          <div className="flex space-x-3">
            {step < 2 ? (
              <button
                onClick={() => setStep(step + 1)}
                disabled={!canProceed()}
                className="px-4 py-2 bg-sky-500 text-white rounded-lg hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
              >
                Next
              </button>
            ) : (
              <button
                onClick={handleCreateKB}
                disabled={!canProceed() || isCreating}
                className="px-4 py-2 bg-sky-500 text-white rounded-lg hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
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
