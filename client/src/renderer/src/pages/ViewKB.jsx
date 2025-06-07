import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useKnowledgeItems } from '../hooks/useKnowledgeItems'
import { useConnections } from '../hooks/useConnections'
import { knowledgeBasesAPI } from '../api'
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
  FiUser,
  FiX,
  FiMaximize2
} from 'react-icons/fi'

export default function ViewKB() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { knowledgeBases, deleteKnowledgeBase, loading: kbLoading } = useKnowledgeBases()
  const { knowledgeItems, loading: itemsLoading } = useKnowledgeItems(id)
  const { shareableConnections, shareKnowledgeBase, isSharing } = useConnections()
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedItem, setSelectedItem] = useState(null)
  const [showContentModal, setShowContentModal] = useState(false)
  
  // Share modal state
  const [showShareModal, setShowShareModal] = useState(false)
  const [selectedConnection, setSelectedConnection] = useState('')
  const [sharePermission, setSharePermission] = useState('read')
  
  // Sharing info state
  const [sharingInfo, setSharingInfo] = useState(null)
  const [loadingSharingInfo, setLoadingSharingInfo] = useState(false)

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

  const handleShareKB = () => {
    if (shareableConnections.length === 0) {
      alert('You need to have accepted connections to share knowledge bases.')
      return
    }

    setSelectedConnection('')
    setSharePermission('read')
    setShowShareModal(true)
  }

  const handleShareSubmit = async (e) => {
    e.preventDefault()

    if (!selectedConnection) {
      return
    }

    try {
      await shareKnowledgeBase({
        kbId: id,
        shareData: {
          grantee_user_id: selectedConnection,
          permission: sharePermission
        }
      })

      setShowShareModal(false)
      alert('Knowledge base shared successfully!')
    } catch (err) {
      console.error('Error sharing KB:', err)
      alert('Failed to share knowledge base: ' + err.message)
    }
  }

  const closeShareModal = () => {
    setShowShareModal(false)
  }

  const fetchSharingInfo = async () => {
    if (!kb || !kb.is_own) return
    
    setLoadingSharingInfo(true)
    try {
      const info = await knowledgeBasesAPI.getKnowledgeBaseSharing(kb.id)
      setSharingInfo(info)
    } catch (err) {
      console.error('Error fetching sharing info:', err)
      setSharingInfo({ error: err.message })
    } finally {
      setLoadingSharingInfo(false)
    }
  }

  // Load sharing info when settings tab is active and KB is loaded
  useEffect(() => {
    if (activeTab === 'settings' && kb && kb.is_own && !sharingInfo) {
      fetchSharingInfo()
    }
  }, [activeTab, kb])

  const handleViewContent = (item) => {
    setSelectedItem(item)
    setShowContentModal(true)
  }

  const closeContentModal = () => {
    setShowContentModal(false)
    setSelectedItem(null)
  }

  const getVisibilityIcon = (visibility) => {
    switch (visibility) {
      case 'private':
        return <FiLock className="w-4 h-4 text-red-500" />
      case 'org':
        return <FiUsers className="w-4 h-4" style={{ color: '#62add1' }} />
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
        <div className="animate-spin rounded-full h-6 w-6 border-b-2" style={{ borderBottomColor: '#62add1' }}></div>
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
                onClick={handleShareKB}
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
                      className="inline-block px-2 py-0.5 text-xs rounded-md"
                      style={{ backgroundColor: 'rgba(98, 173, 209, 0.1)', color: '#62add1' }}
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
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'text-white'
                    : 'text-stone-600 border-transparent hover:text-stone-900'
                }`}
                style={activeTab === tab.id ? { 
                  borderColor: '#62add1', 
                  color: '#62add1' 
                } : {}}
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
                  className="flex items-center space-x-3 px-6 py-3 text-white rounded-lg transition-colors"
                  style={{ backgroundColor: '#62add1' }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#4a8fb8'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#62add1'}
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
                            className="h-2 rounded-full" 
                            style={{ backgroundColor: '#62add1', width: `${(count / knowledgeItems.length) * 100}%` }}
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
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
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
                    className="px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors"
                    style={{ backgroundColor: '#62add1' }}
                    onMouseEnter={(e) => e.target.style.backgroundColor = '#4a8fb8'}
                    onMouseLeave={(e) => e.target.style.backgroundColor = '#62add1'}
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
                  className="flex items-center space-x-2 px-3 py-2 border rounded-lg transition-colors text-sm font-medium"
                  style={{ 
                    color: '#62add1', 
                    borderColor: 'rgba(98, 173, 209, 0.4)' 
                  }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(98, 173, 209, 0.1)'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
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
                      className="flex items-center justify-between p-4 border border-stone-200/60 rounded-lg hover:bg-stone-50/40 transition-colors cursor-pointer"
                      onClick={() => handleViewContent(item)}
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
                        <span 
                          className="px-2 py-0.5 rounded text-xs"
                          style={{ 
                            backgroundColor: 'rgba(98, 173, 209, 0.15)', 
                            color: '#4a8fb8' 
                          }}
                        >
                          {item.source_type}
                        </span>
                        <button 
                          className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleViewContent(item)
                          }}
                        >
                          <FiMaximize2 className="w-4 h-4" />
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
                    className="px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors"
                    style={{ backgroundColor: '#62add1' }}
                    onMouseEnter={(e) => e.target.style.backgroundColor = '#4a8fb8'}
                    onMouseLeave={(e) => e.target.style.backgroundColor = '#62add1'}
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

              {/* Sharing Information - only show for owned KBs */}
              {kb.is_own && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-medium text-stone-700">
                      Shared Access
                    </label>
                    <button
                      onClick={fetchSharingInfo}
                      disabled={loadingSharingInfo}
                      className="text-xs text-stone-500 hover:text-stone-700 disabled:opacity-50"
                    >
                      {loadingSharingInfo ? 'Loading...' : 'Refresh'}
                    </button>
                  </div>
                  <p className="text-xs text-stone-600 mb-3">
                    Users who have been granted access to this knowledge base
                  </p>
                  
                  {loadingSharingInfo ? (
                    <div className="flex items-center justify-center py-6">
                      <div
                        className="animate-spin rounded-full h-4 w-4 border-b-2"
                        style={{ borderBottomColor: '#62add1' }}
                      ></div>
                    </div>
                  ) : sharingInfo && sharingInfo.error ? (
                    <div className="p-3 bg-red-50 rounded-lg">
                      <p className="text-xs text-red-700">{sharingInfo.error}</p>
                    </div>
                  ) : sharingInfo && sharingInfo.shared_with && sharingInfo.shared_with.length > 0 ? (
                    <div className="space-y-2">
                      {sharingInfo.shared_with.map((user, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-stone-50 rounded-lg"
                        >
                          <div className="flex-1">
                            <p className="font-medium text-stone-900 text-xs">
                              {user.display_name || user.email}
                            </p>
                            {user.display_name && user.email && (
                              <p className="text-xs text-stone-500">{user.email}</p>
                            )}
                            <p className="text-xs text-stone-500 mt-1">
                              Shared {new Date(user.shared_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                user.permission === 'write'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-blue-100 text-blue-700'
                              }`}
                            >
                              {user.permission === 'write' ? 'Read & Write' : 'Read Only'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : sharingInfo ? (
                    <div className="text-center py-6">
                      <div className="w-8 h-8 bg-stone-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                        <FiUsers className="w-4 h-4 text-stone-400" />
                      </div>
                      <p className="text-xs text-stone-500">
                        This knowledge base hasn&apos;t been shared with anyone yet.
                      </p>
                      <button
                        onClick={handleShareKB}
                        className="mt-2 text-xs font-medium hover:underline"
                        style={{ color: '#62add1' }}
                      >
                        Share Knowledge Base
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-xs text-stone-400">Click refresh to load sharing information</p>
                    </div>
                  )}
                </div>
              )}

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

      {/* Content Modal */}
      {showContentModal && selectedItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-stone-200">
              <div className="flex items-center space-x-3">
                <span className="text-xl">{getSourceTypeIcon(selectedItem.source_type)}</span>
                <div>
                  <h2 className="text-lg font-medium text-stone-900">
                    {selectedItem.metadata?.title || `${selectedItem.source_type} Content` || 'Untitled Content'}
                  </h2>
                  <p className="text-sm text-stone-500">
                    {selectedItem.source_type} • Added {new Date(selectedItem.ingested_at).toLocaleDateString()}
                    {selectedItem.metadata?.word_count && ` • ${selectedItem.metadata.word_count} words`}
                  </p>
                </div>
              </div>
              <button
                onClick={closeContentModal}
                className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* Metadata */}
              {selectedItem.metadata && Object.keys(selectedItem.metadata).length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-stone-700 mb-3">Metadata</h3>
                  <div className="bg-stone-50 rounded-lg p-4 space-y-2">
                    {Object.entries(selectedItem.metadata).map(([key, value]) => (
                      <div key={key} className="flex justify-between items-start">
                        <span className="text-xs font-medium text-stone-600 capitalize">
                          {key.replace(/_/g, ' ')}:
                        </span>
                        <span className="text-xs text-stone-800 max-w-md text-right">
                          {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Source Reference */}
              {selectedItem.source_ref && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-stone-700 mb-3">Source Reference</h3>
                  <div className="bg-stone-50 rounded-lg p-4">
                    <p className="text-xs text-stone-800 font-mono break-all">
                      {selectedItem.source_ref}
                    </p>
                  </div>
                </div>
              )}

              {/* Raw Text Content */}
              <div>
                <h3 className="text-sm font-medium text-stone-700 mb-3">Content</h3>
                <div className="bg-stone-50 rounded-lg p-4 max-h-96 overflow-y-auto">
                  {selectedItem.raw_text ? (
                    <pre className="text-sm text-stone-800 whitespace-pre-wrap font-sans leading-relaxed">
                      {selectedItem.raw_text}
                    </pre>
                  ) : (
                    <p className="text-sm text-stone-500 italic">No content available</p>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end space-x-3 p-6 border-t border-stone-200">
              <button
                onClick={closeContentModal}
                className="px-4 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
              >
                Close
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(selectedItem.raw_text || '')
                  // Could add a toast notification here
                }}
                className="px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium"
                style={{ backgroundColor: '#62add1' }}
                onMouseEnter={(e) => e.target.style.backgroundColor = '#4a8fb8'}
                onMouseLeave={(e) => e.target.style.backgroundColor = '#62add1'}
              >
                Copy Content
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && kb && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-stone-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-medium text-stone-900">Share Knowledge Base</h2>
              <button
                onClick={closeShareModal}
                className="p-2 text-stone-400 hover:text-stone-600 rounded-lg transition-colors"
              >
                <FiX size={20} />
              </button>
            </div>

            <div className="mb-4 p-3 bg-stone-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="font-medium text-stone-900">{kb.name}</h3>
                  <p className="text-sm text-stone-600">
                    {kb.visibility} • {knowledgeItems.length} items
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleShareSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-2">Share with</label>
                <select
                  value={selectedConnection}
                  onChange={(e) => setSelectedConnection(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                  required
                >
                  <option value="">Select a connection</option>
                  {shareableConnections.map((connection) => (
                    <option key={connection.id} value={connection.id}>
                      {connection.display_name || connection.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-2">
                  Permission Level
                </label>
                <select
                  value={sharePermission}
                  onChange={(e) => setSharePermission(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                >
                  <option value="read">Read Only</option>
                  <option value="write">Read & Write</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeShareModal}
                  className="flex-1 px-4 py-3 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-xl transition-colors text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSharing || !selectedConnection}
                  className="flex-1 px-4 py-3 bg-stone-800 hover:bg-stone-900 text-white rounded-xl transition-colors text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSharing ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Sharing...
                    </>
                  ) : (
                    <>
                      <FiShare2 size={16} />
                      Share
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
