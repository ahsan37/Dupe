import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useKnowledgeItems } from '../hooks/useKnowledgeItems'
import {
  FiArrowLeft,
  FiEdit2,
  FiTrash2,
  FiShare2,
  FiDownload,
  FiFileText,
  FiUsers,
  FiGlobe,
  FiLock,
  FiCalendar,
  FiUser
} from 'react-icons/fi'

export default function ViewKB() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { knowledgeBases, deleteKnowledgeBase, loading: kbLoading } = useKnowledgeBases()
  const { knowledgeItems, loading: itemsLoading } = useKnowledgeItems(id)
  const [activeTab, setActiveTab] = useState('overview')

  // Find the current KB from the list
  const kb = knowledgeBases.find(kb => kb.id === id)
  const loading = kbLoading || itemsLoading

  const handleDeleteKB = async () => {
    if (
      !confirm('Are you sure you want to delete this knowledge base? This action cannot be undone.')
    ) {
      return
    }

    try {
      await deleteKnowledgeBase(id)
      navigate('/kbmanager')
    } catch (err) {
      console.error('Error deleting KB:', err)
      // Could add error state here if needed
    }
  }

  const getVisibilityIcon = (visibility) => {
    switch (visibility) {
      case 'private':
        return <FiLock className="w-4 h-4 text-red-500" />
      case 'org':
        return <FiUsers className="w-4 h-4 text-blue-500" />
      case 'public':
        return <FiGlobe className="w-4 h-4 text-green-500" />
      default:
        return <FiLock className="w-4 h-4 text-gray-500" />
    }
  }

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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!kb) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-red-900 mb-2">
              Knowledge base not found
            </h2>
            <p className="text-red-700 mb-4">
              The knowledge base you are looking for does not exist or you do not have access to it.
            </p>
            <button
              onClick={() => navigate('/kbmanager')}
              className="flex items-center space-x-2 text-red-700 hover:text-red-900"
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
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate('/kbmanager')}
            className="flex items-center space-x-2 text-gray-600 hover:text-gray-900"
          >
            <FiArrowLeft className="w-5 h-5" />
            <span>Back to Knowledge Bases</span>
          </button>

          {/* Since all KBs in the list are owned by the current user, we can show controls */}
          {kb && (
            <div className="flex items-center space-x-3">
              <button
                className="flex items-center space-x-2 px-3 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                title="Edit"
              >
                <FiEdit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
              <button
                className="flex items-center space-x-2 px-3 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                title="Share"
              >
                <FiShare2 className="w-4 h-4" />
                <span>Share</span>
              </button>
              <button
                onClick={handleDeleteKB}
                className="flex items-center space-x-2 px-3 py-2 text-red-600 border border-red-300 rounded-lg hover:bg-red-50"
                title="Delete"
              >
                <FiTrash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Knowledge Base Info */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-start space-x-4">
            <div className="text-3xl">{getSourceTypeIcon(kb.source_type)}</div>
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-2xl font-bold text-gray-900">{kb.name}</h1>
                <div className="flex items-center space-x-2">
                  {getVisibilityIcon(kb.visibility)}
                  <span className="text-sm text-gray-500 capitalize">{kb.visibility}</span>
                </div>
              </div>

              {kb.description && <p className="text-gray-600 mb-4">{kb.description}</p>}

              <div className="flex items-center space-x-6 text-sm text-gray-500">
                <div className="flex items-center space-x-2">
                  <FiUser className="w-4 h-4" />
                  <span>Created by you</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiCalendar className="w-4 h-4" />
                  <span>{new Date(kb.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiFileText className="w-4 h-4" />
                  <span>{knowledgeItems.length} items</span>
                </div>
              </div>

              {kb.tags && kb.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {kb.tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-block px-3 py-1 text-sm bg-blue-50 text-blue-700 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'documents', label: `Documents (${knowledgeItems.length})` },
              { id: 'settings', label: 'Settings' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Recent Activity</h3>
              <div className="space-y-3">
                {knowledgeItems.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg"
                  >
                    <FiFileText className="w-5 h-5 text-gray-400" />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">
                        {item.metadata?.title || `${item.source_type} Content` || 'Untitled Document'}
                      </p>
                      <p className="text-sm text-gray-500">
                        Added {new Date(item.ingested_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-sm text-gray-500">
                      {item.source_type && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                          {item.source_type}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {knowledgeItems.length === 0 && (
                  <p className="text-gray-500 text-center py-4">
                    No content in this knowledge base yet.
                    <br />
                    <button 
                      onClick={() => navigate(`/kb/${id}/add-content`)}
                      className="text-blue-600 hover:text-blue-800 mt-2 inline-block"
                    >
                      Add some content to get started
                    </button>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Content</h3>
                <button 
                  onClick={() => navigate(`/kb/${id}/add-content`)}
                  className="flex items-center space-x-2 px-3 py-2 text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-50"
                >
                  <FiDownload className="w-4 h-4" />
                  <span>Add Content</span>
                </button>
              </div>
            </div>
            <div className="p-6">
              {knowledgeItems.length > 0 ? (
                <div className="space-y-3">
                  {knowledgeItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                      <div className="flex items-center space-x-3">
                        <FiFileText className="w-5 h-5 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">
                            {item.metadata?.title || `${item.source_type} Content` || 'Untitled Content'}
                          </p>
                          <p className="text-sm text-gray-500">
                            {item.source_type} • Added{' '}
                            {new Date(item.ingested_at).toLocaleDateString()}
                            {item.metadata?.word_count && ` • ${item.metadata.word_count} words`}
                          </p>
                          {item.raw_text && (
                            <p className="text-sm text-gray-400 mt-1 truncate max-w-md">
                              {item.raw_text.substring(0, 100)}...
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                          {item.source_type}
                        </span>
                        <button className="p-2 text-gray-400 hover:text-gray-600">
                          <FiDownload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FiFileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">No content in this knowledge base yet.</p>
                  <button 
                    onClick={() => navigate(`/kb/${id}/add-content`)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Add Content
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Knowledge Base Settings</h3>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Visibility</label>
                <p className="text-sm text-gray-600 mb-3">
                  Control who can access this knowledge base
                </p>
                <div className="flex items-center space-x-2">
                  {getVisibilityIcon(kb.visibility)}
                  <span className="capitalize">{kb.visibility}</span>
                </div>
              </div>

              {/* Future: Add more settings here */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Knowledge Base ID
                </label>
                <p className="text-sm text-gray-500 font-mono">{kb.id}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
