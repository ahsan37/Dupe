// renderer/src/pages/KBManager.jsx
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useConnections } from '../hooks/useConnections'
import { knowledgeBasesAPI } from '../api'
import {
  FiPlus,
  FiEdit,
  FiTrash2,
  FiShare2,
  FiLock,
  FiUsers,
  FiGlobe,
  FiFileText,
  FiX,
  FiRefreshCw,
  FiEye
} from 'react-icons/fi'

export default function KBManager() {
  const navigate = useNavigate()
  const {
    knowledgeBases,
    loading,
    error,
    deleteKnowledgeBase,
    myKBs,
    connectedKBs,
    getAccessTypeDisplay,
    canEditKB,
    canDeleteKB,
    refetch
  } = useKnowledgeBases()

  const { shareableConnections, shareKnowledgeBase, isSharing } = useConnections()

  const [filter, setFilter] = useState('all')
  const [deleteError, setDeleteError] = useState('')

  // Share modal state
  const [showShareModal, setShowShareModal] = useState(false)
  const [showSharingInfoModal, setShowSharingInfoModal] = useState(false)
  const [selectedKB, setSelectedKB] = useState(null)
  const [selectedConnection, setSelectedConnection] = useState('')
  const [sharePermission, setSharePermission] = useState('read')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [sharingInfo, setSharingInfo] = useState(null)
  const [loadingSharingInfo, setLoadingSharingInfo] = useState(false)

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
      console.error('Error deleting KB:', err)
      setDeleteError(err.message || 'Failed to delete knowledge base')
    }
  }

  const handleShareKB = (kb) => {
    if (shareableConnections.length === 0) {
      alert('You need to have accepted connections to share knowledge bases.')
      return
    }
    
    setSelectedKB(kb)
    setSelectedConnection('')
    setSharePermission('read')
    setShowShareModal(true)
  }

  const handleViewSharing = async (kb) => {
    setSelectedKB(kb)
    setLoadingSharingInfo(true)
    setShowSharingInfoModal(true)
    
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

  const handleShareSubmit = async (e) => {
    e.preventDefault()
    
    if (!selectedKB || !selectedConnection) {
      return
    }

    try {
      await shareKnowledgeBase({
        kbId: selectedKB.id,
        shareData: {
          grantee_user_id: selectedConnection,
          permission: sharePermission
        }
      })
      
      setShowShareModal(false)
      setSelectedKB(null)
      alert('Knowledge base shared successfully!')
      
      // Refresh data to show updated sharing info
      handleRefresh()
    } catch (err) {
      console.error('Error sharing KB:', err)
      alert('Failed to share knowledge base: ' + err.message)
    }
  }

  const closeShareModal = () => {
    setShowShareModal(false)
    setSelectedKB(null)
  }

  const closeSharingInfoModal = () => {
    setShowSharingInfoModal(false)
    setSelectedKB(null)
    setSharingInfo(null)
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await refetch()
    } catch (err) {
      console.error('Error refreshing:', err)
    } finally {
      setIsRefreshing(false)
    }
  }

  const getVisibilityIcon = (kb) => {
    if (kb.is_own) {
      switch (kb.visibility) {
        case 'private':
          return <FiLock className="w-4 h-4 text-red-500" />
        case 'org':
          return <FiUsers className="w-4 h-4" style={{ color: '#62add1' }} />
        case 'public':
          return <FiGlobe className="w-4 h-4 text-green-500" />
        default:
          return <FiLock className="w-4 h-4 text-stone-500" />
      }
    } else {
      // For connected KBs, show access type
      if (kb.access_type === 'public') {
        return <FiGlobe className="w-4 h-4 text-green-500" />
      } else {
        return <FiShare2 className="w-4 h-4" style={{ color: '#62add1' }} />
      }
    }
  }

  const getVisibilityText = (kb) => {
    if (kb.is_own) {
      switch (kb.visibility) {
        case 'private':
          return 'Private'
        case 'org':
          return 'Organization'
        case 'public':
          return 'Public'
        default:
          return 'Private'
      }
    } else {
      return getAccessTypeDisplay(kb)
    }
  }

  const filteredKBs = (() => {
    switch (filter) {
      case 'my-kbs':
        return myKBs
      case 'connected':
        return connectedKBs
      case 'all':
        return knowledgeBases
      default:
        return knowledgeBases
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
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-medium text-stone-900">Knowledge Bases</h1>
            <p className="text-stone-600 text-sm">
              Manage and organize your knowledge repositories
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/create-kb')}
              className="flex items-center space-x-2 px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#62add1' }}
              onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
              onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
            >
              <FiPlus className="w-4 h-4" />
              <span>Create Knowledge Base</span>
            </button>
            <button
              onClick={handleRefresh}
              className="flex items-center space-x-2 px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#62add1' }}
              onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
              onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
              disabled={isRefreshing}
            >
              <FiRefreshCw className="w-4 h-4" />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex bg-stone-100/60 rounded-2xl p-1 mb-6 w-fit">
          {[
            { id: 'all', label: 'All', icon: FiFileText, count: knowledgeBases.length },
            { id: 'my-kbs', label: 'My KBs', icon: FiUsers, count: myKBs.length },
            { id: 'connected', label: 'Connected', icon: FiShare2, count: connectedKBs.length }
          ].map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                  filter === tab.id
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-800'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="ml-1 px-2 py-0.5 bg-stone-800 text-white text-xs rounded-full">
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Error Messages */}
        {error && (
          <div className="mb-5 p-4 bg-red-50/80 backdrop-blur border border-red-200/60 rounded-xl">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {deleteError && (
          <div className="mb-5 p-4 bg-red-50/80 backdrop-blur border border-red-200/60 rounded-xl">
            <p className="text-red-700 text-sm">Delete Error: {deleteError}</p>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div
              className="animate-spin rounded-full h-6 w-6 border-b-2"
              style={{ borderBottomColor: '#62add1' }}
            ></div>
          </div>
        ) : filteredKBs.length === 0 ? (
          /* Empty State */
          <div className="text-center py-12">
            <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
              <FiFileText className="w-6 h-6 text-stone-400" />
            </div>
            <h3 className="text-base font-medium text-stone-900 mb-2">
              {filter === 'my-kbs'
                ? 'No knowledge bases created yet'
                : filter === 'connected'
                  ? 'No connected knowledge bases yet'
                  : 'No knowledge bases found'}
            </h3>
            <p className="text-stone-500 text-sm mb-6">
              {filter === 'my-kbs'
                ? 'Create your first knowledge base to get started organizing your information.'
                : filter === 'connected'
                  ? 'When others share knowledge bases with you, they will appear here.'
                  : 'Get started by creating your first knowledge base.'}
            </p>
            {filter === 'my-kbs' && (
              <button
                onClick={() => navigate('/create-kb')}
                className="inline-flex items-center px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors"
                style={{ backgroundColor: '#62add1' }}
                onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
              >
                <FiPlus className="w-4 h-4 mr-2" />
                Create Knowledge Base
              </button>
            )}
          </div>
        ) : (
          /* Knowledge Bases Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredKBs.map((kb) => (
              <div
                key={kb.id}
                className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-5 hover:shadow-lg hover:shadow-stone-900/5 transition-all duration-200 cursor-pointer group"
                onClick={() => navigate(`/kb/${kb.id}`)}
              >
                {/* KB Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="text-xl">{getSourceTypeIcon(kb.source_type)}</div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-medium text-stone-900 truncate">{kb.name}</h3>
                      <div className="flex items-center space-x-2 mt-1">
                        <div className="flex items-center space-x-2">
                          {getVisibilityIcon(kb)}
                          <span className="text-xs text-stone-500">{getVisibilityText(kb)}</span>
                        </div>
                        {/* Show owner for connected KBs */}
                        {!kb.is_own && kb.owner_display_name && (
                          <>
                            <span className="text-xs text-stone-400">•</span>
                            <span className="text-xs text-stone-500">
                              by {kb.owner_display_name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions - only show for owned KBs or if user can edit */}
                  {(kb.is_own || canEditKB(kb)) && (
                    <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {kb.is_own && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleShareKB(kb)
                          }}
                          className="p-1.5 text-stone-400 rounded-lg transition-colors"
                          onMouseEnter={(e) => {
                            e.target.style.color = '#62add1'
                            e.target.style.backgroundColor = 'rgba(98, 173, 209, 0.1)'
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.color = '#a8a29e'
                            e.target.style.backgroundColor = 'transparent'
                          }}
                          title="Share"
                        >
                          <FiShare2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {kb.is_own && kb.visibility === 'private' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleViewSharing(kb)
                          }}
                          className="p-1.5 text-stone-400 rounded-lg transition-colors"
                          onMouseEnter={(e) => {
                            e.target.style.color = '#62add1'
                            e.target.style.backgroundColor = 'rgba(98, 173, 209, 0.1)'
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.color = '#a8a29e'
                            e.target.style.backgroundColor = 'transparent'
                          }}
                          title="View sharing"
                        >
                          <FiEye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canEditKB(kb) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            // TODO: Implement edit functionality
                          }}
                          className="p-1.5 text-stone-400 rounded-lg transition-colors"
                          onMouseEnter={(e) => {
                            e.target.style.color = '#62add1'
                            e.target.style.backgroundColor = 'rgba(98, 173, 209, 0.1)'
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.color = '#a8a29e'
                            e.target.style.backgroundColor = 'transparent'
                          }}
                          title="Edit"
                        >
                          <FiEdit className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDeleteKB(kb) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteKB(kb.id)
                          }}
                          className="p-1.5 text-stone-400 rounded-lg transition-colors"
                          onMouseEnter={(e) => {
                            e.target.style.color = '#62add1'
                            e.target.style.backgroundColor = 'rgba(98, 173, 209, 0.1)'
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.color = '#a8a29e'
                            e.target.style.backgroundColor = 'transparent'
                          }}
                          title="Delete"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* KB Stats */}
                <div className="flex items-center justify-between text-xs text-stone-500 mb-3">
                  <span>{kb.documentCount || 0} items</span>
                  <span>{new Date(kb.created_at).toLocaleDateString()}</span>
                </div>

                {/* KB Description (if exists) */}
                {kb.description && (
                  <p className="text-stone-600 text-xs line-clamp-2 mb-3">{kb.description}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Share Modal */}
      {showShareModal && selectedKB && (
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
                <div className="text-lg">{getSourceTypeIcon(selectedKB.source_type)}</div>
                <div>
                  <h3 className="font-medium text-stone-900">{selectedKB.name}</h3>
                  <p className="text-sm text-stone-600">
                    {getVisibilityText(selectedKB)} • {selectedKB.documentCount || 0} items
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

      {/* Sharing Info Modal */}
      {showSharingInfoModal && selectedKB && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-stone-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-medium text-stone-900">Sharing Information</h2>
              <button
                onClick={closeSharingInfoModal}
                className="p-2 text-stone-400 hover:text-stone-600 rounded-lg transition-colors"
              >
                <FiX size={20} />
              </button>
            </div>

            {loadingSharingInfo ? (
              <div className="flex items-center justify-center py-12">
                <div
                  className="animate-spin rounded-full h-6 w-6 border-b-2"
                  style={{ borderBottomColor: '#62add1' }}
                ></div>
              </div>
                         ) : sharingInfo && sharingInfo.error ? (
               <div className="text-center py-12">
                 <p className="text-red-700 text-sm">{sharingInfo.error}</p>
               </div>
             ) : sharingInfo ? (
               <div className="space-y-4">
                 <div className="p-3 bg-stone-50 rounded-xl">
                   <h3 className="font-medium text-stone-900 mb-1">{sharingInfo.kb_name}</h3>
                   <p className="text-sm text-stone-600 capitalize">{sharingInfo.visibility} knowledge base</p>
                 </div>

                 {sharingInfo.shared_with && sharingInfo.shared_with.length > 0 ? (
                   <div>
                     <h4 className="text-sm font-medium text-stone-700 mb-3">
                       Shared with {sharingInfo.shared_with.length} user{sharingInfo.shared_with.length !== 1 ? 's' : ''}:
                     </h4>
                     <div className="space-y-2">
                       {sharingInfo.shared_with.map((user, index) => (
                         <div key={index} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg">
                           <div>
                             <p className="font-medium text-stone-900 text-sm">
                               {user.display_name || user.email}
                             </p>
                             {user.display_name && user.email && (
                               <p className="text-xs text-stone-500">{user.email}</p>
                             )}
                             <p className="text-xs text-stone-500">
                               Shared {new Date(user.shared_at).toLocaleDateString()}
                             </p>
                           </div>
                           <span className={`px-2 py-1 rounded text-xs font-medium ${
                             user.permission === 'write' 
                               ? 'bg-green-100 text-green-700' 
                               : 'bg-blue-100 text-blue-700'
                           }`}>
                             {user.permission === 'write' ? 'Read & Write' : 'Read Only'}
                           </span>
                         </div>
                       ))}
                     </div>
                   </div>
                 ) : (
                   <div className="text-center py-8">
                     <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                       <FiUsers className="w-6 h-6 text-stone-400" />
                     </div>
                     <p className="text-stone-500 text-sm">This knowledge base hasn&apos;t been shared with anyone yet.</p>
                     <button
                       onClick={() => {
                         closeSharingInfoModal()
                         handleShareKB(selectedKB)
                       }}
                       className="mt-3 px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors"
                       style={{ backgroundColor: '#62add1' }}
                       onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                       onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
                     >
                       Share Knowledge Base
                     </button>
                   </div>
                 )}
               </div>
             ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
