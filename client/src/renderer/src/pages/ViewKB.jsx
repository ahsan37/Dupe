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
        return <FiUsers className="w-4 h-4 text-sky-400" />
      case 'public':
        return <FiGlobe className="w-4 h-4 text-green-500" />
      default:
        return <FiLock className="w-4 h-4 text-stone-500" />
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
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 flex items-center justify-center">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-sky-400"></div>
      </div>
    )
  }

  if (!kb) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="bg-red-50/80 backdrop-blur border border-red-200/60 rounded-xl p-6">
            <h2 className="text-base font-medium text-red-900 mb-2">
              Knowledge base not found
            </h2>
            <p className="text-red-700 text-sm mb-4">
              The knowledge base you are looking for does not exist or you do not have access to it.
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
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate('/kbmanager')}
            className="flex items-center space-x-2 text-stone-600 hover:text-stone-900 transition-colors"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to Knowledge Bases</span>
          </button>

          {/* Since all KBs in the list are owned by the current user, we can show controls */}
          {kb && (
            <div className="flex items-center space-x-3">
              <button
                className="flex items-center space-x-2 px-3 py-2 text-stone-700 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
                title="Edit"
              >
                <FiEdit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
              <button
                className="flex items-center space-x-2 px-3 py-2 text-stone-700 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
                title="Share"
              >
                <FiShare2 className="w-4 h-4" />
                <span>Share</span>
              </button>
              <button
                onClick={handleDeleteKB}
                className="flex items-center space-x-2 px-3 py-2 text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium"
                title="Delete"
              >
                <FiTrash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Knowledge Base Info */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6 mb-6">
          <div className="flex items-start space-x-4">
            <div className="text-2xl">{getSourceTypeIcon(kb.source_type)}</div>
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-xl font-medium text-stone-900">{kb.name}</h1>
                <div className="flex items-center space-x-2">
                  {getVisibilityIcon(kb.visibility)}
                  <span className="text-xs text-stone-500 capitalize">{kb.visibility}</span>
                </div>
              </div>

              {kb.description && <p className="text-stone-600 text-sm mb-4">{kb.description}</p>}

              <div className="flex items-center space-x-6 text-xs text-stone-500">
                <div className="flex items-center space-x-2">
                  <FiUser className="w-3 h-3" />
                  <span>Created by you</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiCalendar className="w-3 h-3" />
                  <span>{new Date(kb.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiFileText className="w-3 h-3" />
                  <span>{knowledgeItems.length} items</span>
                </div>
              </div>

              {kb.tags && kb.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {kb.tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-block px-2 py-0.5 text-xs bg-sky-50 text-sky-700 rounded-md"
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
        <div className="border-b border-stone-200/50 mb-6">
          <nav className="-mb-px flex space-x-6">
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
                    ? 'border-sky-400 text-sky-600'
                    : 'border-transparent text-stone-500 hover:text-stone-700 hover:border-stone-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">Total Items</p>
                    <p className="text-2xl font-light text-stone-900 mt-1">{knowledgeItems.length}</p>
                  </div>
                  <FiFileText className="w-8 h-8 text-stone-400" />
                </div>
              </div>

              <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">Total Words</p>
                    <p className="text-2xl font-light text-stone-900 mt-1">
                      {knowledgeItems.reduce((total, item) => {
                        const wordCount = item.metadata?.word_count || (item.raw_text?.split(' ').length || 0)
                        return total + wordCount
                      }, 0).toLocaleString()}
                    </p>
                  </div>
                  <FiEdit2 className="w-8 h-8 text-stone-400" />
                </div>
              </div>

              <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">Source Types</p>
                    <p className="text-2xl font-light text-stone-900 mt-1">
                      {new Set(knowledgeItems.map(item => item.source_type)).size}
                    </p>
                  </div>
                  <FiShare2 className="w-8 h-8 text-stone-400" />
                </div>
              </div>

              <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">Last Updated</p>
                    <p className="text-2xl font-light text-stone-900 mt-1">
                      {knowledgeItems.length > 0 
                        ? new Date(Math.max(...knowledgeItems.map(item => new Date(item.ingested_at)))).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                        : 'Never'
                      }
                    </p>
                  </div>
                  <FiCalendar className="w-8 h-8 text-stone-400" />
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
              <h3 className="font-medium text-stone-900 mb-4 text-base">Quick Actions</h3>
              <div className="flex justify-center">
                <button 
                  onClick={() => navigate(`/kb/${id}/add-content`)}
                  className="flex items-center space-x-3 px-6 py-3 bg-sky-400 hover:bg-sky-500 text-white rounded-lg transition-colors"
                >
                  <FiDownload className="w-4 h-4" />
                  <div className="text-left">
                    <p className="text-sm font-medium">Add Content</p>
                    <p className="text-xs opacity-90">Upload or paste new content</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Content Breakdown */}
            <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
              <h3 className="font-medium text-stone-900 mb-4 text-base">Content Breakdown</h3>
              {knowledgeItems.length > 0 ? (
                <div className="space-y-3">
                  {Object.entries(
                    knowledgeItems.reduce((acc, item) => {
                      const type = item.source_type || 'unknown'
                      acc[type] = (acc[type] || 0) + 1
                      return acc
                    }, {})
                  ).map(([sourceType, count]) => (
                    <div key={sourceType} className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <span className="text-lg">{getSourceTypeIcon(sourceType)}</span>
                        <div>
                          <p className="text-sm font-medium text-stone-900 capitalize">{sourceType}</p>
                          <p className="text-xs text-stone-500">{count} item{count !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                      <div className="flex items-center">
                        <div className="w-24 bg-stone-200 rounded-full h-2 mr-3">
                          <div 
                            className="bg-sky-400 h-2 rounded-full" 
                            style={{ width: `${(count / knowledgeItems.length) * 100}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-stone-500 w-8 text-right">
                          {Math.round((count / knowledgeItems.length) * 100)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-stone-500 text-center py-4 text-sm">
                  No content to analyze yet.
                </p>
              )}
            </div>

            {/* Recent Activity */}
            <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
              <h3 className="font-medium text-stone-900 mb-4 text-base">Recent Activity</h3>
              {knowledgeItems.length > 0 ? (
                <div className="space-y-3">
                  {knowledgeItems
                    .sort((a, b) => new Date(b.ingested_at) - new Date(a.ingested_at))
                    .slice(0, 5)
                    .map((item) => (
                    <div key={item.id} className="flex items-center space-x-3 py-2">
                      <div className="w-2 h-2 bg-sky-400 rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-sm text-stone-900">
                          Added <span className="font-medium">{item.metadata?.title || `${item.source_type} content`}</span>
                        </p>
                        <p className="text-xs text-stone-500">
                          {new Date(item.ingested_at).toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 bg-stone-100 text-stone-600 rounded text-xs">
                        {item.source_type}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                    <FiFileText className="w-6 h-6 text-stone-400" />
                  </div>
                  <p className="text-stone-500 mb-4 text-sm">No content in this knowledge base yet.</p>
                  <button 
                    onClick={() => navigate(`/kb/${id}/add-content`)}
                    className="px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 text-sm font-medium transition-colors"
                  >
                    Add Your First Content
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl">
            <div className="p-6 border-b border-stone-200/50">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-stone-900 text-base">Content</h3>
                <button 
                  onClick={() => navigate(`/kb/${id}/add-content`)}
                  className="flex items-center space-x-2 px-3 py-2 text-sky-400 border border-sky-300 rounded-lg hover:bg-sky-50 transition-colors text-sm font-medium"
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
                      className="flex items-center justify-between p-4 border border-stone-200/60 rounded-lg hover:bg-stone-50/40 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <FiFileText className="w-4 h-4 text-stone-400" />
                        <div>
                          <p className="font-medium text-stone-900 text-sm">
                            {item.metadata?.title || `${item.source_type} Content` || 'Untitled Content'}
                          </p>
                          <p className="text-xs text-stone-500">
                            {item.source_type} • Added{' '}
                            {new Date(item.ingested_at).toLocaleDateString()}
                            {item.metadata?.word_count && ` • ${item.metadata.word_count} words`}
                          </p>
                          {item.raw_text && (
                            <p className="text-xs text-stone-400 mt-1 truncate max-w-md">
                              {item.raw_text.substring(0, 100)}...
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 bg-sky-100 text-sky-800 rounded text-xs">
                          {item.source_type}
                        </span>
                        <button className="p-2 text-stone-400 hover:text-stone-600 transition-colors">
                          <FiDownload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                    <FiFileText className="w-6 h-6 text-stone-400" />
                  </div>
                  <p className="text-stone-500 mb-4 text-sm">No content in this knowledge base yet.</p>
                  <button 
                    onClick={() => navigate(`/kb/${id}/add-content`)}
                    className="px-4 py-2 bg-sky-400 text-white rounded-lg hover:bg-sky-500 text-sm font-medium transition-colors"
                  >
                    Add Content
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
            <h3 className="font-medium text-stone-900 mb-4 text-base">Knowledge Base Settings</h3>
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-2">Visibility</label>
                <p className="text-xs text-stone-600 mb-3">
                  Control who can access this knowledge base
                </p>
                <div className="flex items-center space-x-2">
                  {getVisibilityIcon(kb.visibility)}
                  <span className="capitalize text-sm text-stone-700">{kb.visibility}</span>
                </div>
              </div>

              {/* Future: Add more settings here */}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-2">
                  Knowledge Base ID
                </label>
                <p className="text-xs text-stone-500 font-mono">{kb.id}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
