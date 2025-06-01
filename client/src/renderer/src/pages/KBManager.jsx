// renderer/src/pages/KBManager.jsx
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import {
  FiPlus,
  FiEdit,
  FiTrash2,
  FiShare2,
  FiLock,
  FiUsers,
  FiGlobe,
  FiFileText
} from 'react-icons/fi'

export default function KBManager() {
  const navigate = useNavigate()
  const { knowledgeBases, loading, error, deleteKnowledgeBase, myKBs, sharedKBs, publicKBs } =
    useKnowledgeBases()
  const [filter, setFilter] = useState('my-kbs') // my-kbs, shared, public, all
  const [deleteError, setDeleteError] = useState('')

  const handleDeleteKB = async (kbId) => {
    if (
      !confirm('Are you sure you want to delete this knowledge base? This action cannot be undone.')
    ) {
      return
    }

    try {
      setDeleteError('')
      await deleteKnowledgeBase(kbId)
    } catch (err) {
      setDeleteError(err.message)
    }
  }

  const getVisibilityIcon = (visibility) => {
    switch (visibility) {
      case 'private':
        return <FiLock className="w-4 h-4 text-red-500" />
      case 'org':
        return <FiUsers className="w-4 h-4 text-sky-400" />
      case 'public':
        return <FiGlobe className="w-4 h-4 text-green-500" />
      default:
        return <FiLock className="w-4 h-4 text-stone-500" />
    }
  }

  const getVisibilityText = (visibility) => {
    switch (visibility) {
      case 'private':
        return 'Private'
      case 'org':
        return 'Organization'
      case 'public':
        return 'Public'
      default:
        return 'Private'
    }
  }

  const filteredKBs = (() => {
    switch (filter) {
      case 'my-kbs':
        return myKBs
      case 'shared':
        return sharedKBs
      case 'public':
        return publicKBs
      case 'all':
        return knowledgeBases
      default:
        return myKBs // Default to user's own KBs
    }
  })()

  const getSourceTypeIcon = (sourceType) => {
    switch (sourceType) {
      case 'email':
        return '📧'
      case 'slack':
        return '💬'
      case 'notes':
        return '📝'
      case 'files':
        return '📁'
      case 'text':
        return '📄'
      default:
        return '📋'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/60 via-stone-50 to-yellow-50/40">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-stone-900">Knowledge Bases</h1>
            <p className="text-stone-600 mt-2">Manage and organize your knowledge repositories</p>
          </div>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/create-kb')}
              className="flex items-center space-x-2 px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500"
            >
              <FiPlus className="w-4 h-4" />
              <span>Create Knowledge Base</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="border-b border-amber-100 mb-6">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'my-kbs', label: 'My KBs', count: myKBs.length },
              { id: 'shared', label: 'Shared with Me', count: sharedKBs.length },
              { id: 'public', label: 'Public', count: publicKBs.length },
              { id: 'all', label: 'All', count: knowledgeBases.length }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  filter === tab.id
                    ? 'border-sky-400 text-sky-600'
                    : 'border-transparent text-stone-500 hover:text-stone-700 hover:border-amber-200'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </nav>
        </div>

        {/* Error Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {deleteError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700">Delete Error: {deleteError}</p>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-400"></div>
          </div>
        ) : filteredKBs.length === 0 ? (
          /* Empty State */
          <div className="text-center py-12">
            <FiFileText className="w-12 h-12 text-stone-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-stone-900 mb-2">
              {filter === 'my-kbs'
                ? 'No knowledge bases created yet'
                : filter === 'shared'
                  ? 'No knowledge bases shared with you yet'
                  : filter === 'public'
                    ? 'No public knowledge bases available'
                    : filter === 'all'
                      ? 'No knowledge bases found'
                      : 'No knowledge bases found'}
            </h3>
            <p className="text-stone-500 mb-6">
              {filter === 'my-kbs'
                ? 'Create your first knowledge base to get started organizing your information.'
                : filter === 'shared'
                  ? 'When others share knowledge bases with you, they will appear here.'
                  : filter === 'public'
                    ? 'No public knowledge bases are available yet.'
                    : 'Get started by creating your first knowledge base.'}
            </p>
            {filter === 'my-kbs' && (
              <button
                onClick={() => navigate('/create-kb')}
                className="inline-flex items-center px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500"
              >
                <FiPlus className="w-4 h-4 mr-2" />
                Create Knowledge Base
              </button>
            )}
          </div>
        ) : (
          /* Knowledge Bases Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredKBs.map((kb) => (
              <div
                key={kb.id}
                className="bg-stone-50/80 backdrop-blur-xl border border-amber-100/60 rounded-2xl p-6 hover:shadow-xl hover:shadow-amber-900/15 transition-all duration-300 cursor-pointer hover:scale-[1.02]"
                onClick={() => navigate(`/kb/${kb.id}`)}
              >
                {/* KB Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="text-2xl">{getSourceTypeIcon(kb.source_type)}</div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-stone-900 truncate">{kb.name}</h3>
                      <div className="flex items-center space-x-2 mt-1">
                        {/* Since all KBs are currently owned by the user, show visibility */}
                        <div className="flex items-center space-x-2">
                          {getVisibilityIcon(kb.visibility)}
                          <span className="text-sm text-stone-500">
                            {getVisibilityText(kb.visibility)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions - show for all KBs since they're owned by current user */}
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        // TODO: Implement share functionality
                      }}
                      className="p-1 text-stone-400 hover:text-sky-500"
                      title="Share"
                    >
                      <FiShare2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        // TODO: Implement edit functionality
                      }}
                      className="p-1 text-stone-400 hover:text-yellow-600"
                      title="Edit"
                    >
                      <FiEdit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteKB(kb.id)
                      }}
                      className="p-1 text-stone-400 hover:text-red-600"
                      title="Delete"
                    >
                      <FiTrash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* KB Stats */}
                <div className="flex items-center justify-between text-sm text-stone-500 mb-3">
                  <span>{kb.knowledge_items?.[0]?.count || 0} items</span>
                  <span>{new Date(kb.created_at).toLocaleDateString()}</span>
                </div>

                {/* KB Description (if exists) */}
                {kb.description && (
                  <p className="text-stone-600 text-sm line-clamp-2 mb-3">{kb.description}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
