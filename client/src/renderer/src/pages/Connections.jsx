import { useState } from 'react'
import {
  FiUsers,
  FiPlus,
  FiCheck,
  FiX,
  FiClock,
  FiUserPlus,
  FiShare2,
  FiRefreshCw,
  FiAlertCircle
} from 'react-icons/fi'
import { useConnections } from '../hooks/useConnections'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'

export default function Connections() {
  const {
    connections,
    pendingRequests,
    sentRequests,
    acceptedConnections,
    loading,
    error,
    sendConnectionRequest,
    acceptConnection,
    rejectConnection,
    deleteConnection,
    shareKnowledgeBase,
    isSendingRequest,
    isUpdatingStatus,
    isDeleting,
    isSharing,
    refetch,
    getStatusDisplayText
  } = useConnections()

  const { knowledgeBases } = useKnowledgeBases()

  const [showAddModal, setShowAddModal] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [selectedConnection, setSelectedConnection] = useState(null)
  const [newConnectionEmail, setNewConnectionEmail] = useState('')
  const [shareKBId, setShareKBId] = useState('')
  const [sharePermission, setSharePermission] = useState('read')
  const [activeTab, setActiveTab] = useState('accepted')

  const handleSendRequest = async (e) => {
    e.preventDefault()
    if (!newConnectionEmail.trim()) return

    try {
      await sendConnectionRequest(newConnectionEmail.trim())
      setNewConnectionEmail('')
      setShowAddModal(false)
    } catch (err) {
      console.error('Failed to send connection request:', err)
    }
  }

  const handleAcceptConnection = async (connectionId) => {
    try {
      await acceptConnection(connectionId)
    } catch (err) {
      console.error('Failed to accept connection:', err)
    }
  }

  const handleRejectConnection = async (connectionId) => {
    try {
      await rejectConnection(connectionId)
    } catch (err) {
      console.error('Failed to reject connection:', err)
    }
  }

  const handleDeleteConnection = async (connectionId) => {
    if (!confirm('Are you sure you want to remove this connection?')) return

    try {
      await deleteConnection(connectionId)
    } catch (err) {
      console.error('Failed to delete connection:', err)
    }
  }

  const handleShareKB = async (e) => {
    e.preventDefault()
    if (!shareKBId || !selectedConnection) return

    try {
      await shareKnowledgeBase({
        kbId: shareKBId,
        shareData: {
          grantee_user_id: selectedConnection.otherUser.id,
          permission: sharePermission
        }
      })
      setShowShareModal(false)
      setSelectedConnection(null)
      setShareKBId('')
    } catch (err) {
      console.error('Failed to share knowledge base:', err)
    }
  }

  const openShareModal = (connection) => {
    setSelectedConnection(connection)
    setShowShareModal(true)
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })
  }

  const getTabCount = (tab) => {
    switch (tab) {
      case 'pending':
        return pendingRequests.length
      case 'sent':
        return sentRequests.length
      case 'accepted':
        return acceptedConnections.length
      default:
        return 0
    }
  }

  const getCurrentTabConnections = () => {
    switch (activeTab) {
      case 'pending':
        return pendingRequests
      case 'sent':
        return sentRequests
      case 'accepted':
        return acceptedConnections
      default:
        return []
    }
  }

  const getStatusColor = (status, isRequester) => {
    switch (status) {
      case 'pending':
        return isRequester ? 'text-amber-600 bg-amber-50' : 'text-blue-600 bg-blue-50'
      case 'accepted':
        return 'text-green-600 bg-green-50'
      case 'rejected':
        return 'text-red-600 bg-red-50'
      default:
        return 'text-stone-600 bg-stone-50'
    }
  }

  if (loading && connections.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex items-center gap-3 text-stone-600">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-stone-600"></div>
          <span>Loading connections...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-light text-stone-900 tracking-tight">Connections</h1>
            <p className="text-stone-600 mt-1">Manage your network and share knowledge bases</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={refetch}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-2xl transition-colors text-sm font-medium disabled:opacity-50"
            >
              <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-2xl transition-colors text-sm font-medium"
            >
              <FiPlus size={14} />
              Add Connection
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl">
            <div className="flex items-center gap-2">
              <FiAlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex bg-stone-100/60 rounded-2xl p-1 mb-6 w-fit">
          {[
            { id: 'accepted', label: 'Connected', icon: FiUsers },
            { id: 'pending', label: 'Requests', icon: FiClock },
            { id: 'sent', label: 'Sent', icon: FiUserPlus }
          ].map((tab) => {
            const Icon = tab.icon
            const count = getTabCount(tab.id)
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-800'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {count > 0 && (
                  <span className="ml-1 px-2 py-0.5 bg-stone-800 text-white text-xs rounded-full">
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Connections List */}
        <div className="space-y-3">
          {getCurrentTabConnections().length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <FiUsers className="w-8 h-8 text-stone-400" />
              </div>
              <h3 className="text-lg font-medium text-stone-900 mb-2">
                {activeTab === 'accepted' && 'No connections yet'}
                {activeTab === 'pending' && 'No pending requests'}
                {activeTab === 'sent' && 'No sent requests'}
              </h3>
              <p className="text-stone-500 text-sm mb-4">
                {activeTab === 'accepted' && 'Connect with others to start sharing knowledge'}
                {activeTab === 'pending' && 'Connection requests will appear here'}
                {activeTab === 'sent' && 'Your sent connection requests will appear here'}
              </p>
              {activeTab === 'accepted' && (
                <button
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-stone-800 text-white rounded-2xl hover:bg-stone-900 transition-colors text-sm font-medium"
                >
                  <FiPlus size={14} />
                  Add Your First Connection
                </button>
              )}
            </div>
          ) : (
            getCurrentTabConnections().map((connection) => (
              <div
                key={connection.id}
                className="bg-white/60 rounded-2xl border border-stone-200/50 p-6 hover:bg-white/80 transition-all duration-200"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-stone-800 rounded-full flex items-center justify-center">
                      <span className="text-white font-medium">
                        {connection.otherUser.display_name?.charAt(0)?.toUpperCase() ||
                          connection.otherUser.email?.charAt(0)?.toUpperCase() ||
                          '?'}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-medium text-stone-900">
                        {connection.otherUser.display_name || connection.otherUser.email || 'Unknown User'}
                      </h3>
                      <p className="text-sm text-stone-600">{connection.otherUser.email || 'No email'}</p>
                      <p className="text-xs text-stone-500">
                        {connection.isRequester ? 'Sent' : 'Received'} on{' '}
                        {formatDate(connection.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Status Badge */}
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(
                        connection.status,
                        connection.isRequester
                      )}`}
                    >
                      {getStatusDisplayText(connection.status, connection.isRequester)}
                    </span>

                    {/* Action Buttons */}
                    {activeTab === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAcceptConnection(connection.id)}
                          disabled={isUpdatingStatus}
                          className="p-2 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg transition-colors disabled:opacity-50"
                          title="Accept connection"
                        >
                          <FiCheck size={16} />
                        </button>
                        <button
                          onClick={() => handleRejectConnection(connection.id)}
                          disabled={isUpdatingStatus}
                          className="p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors disabled:opacity-50"
                          title="Reject connection"
                        >
                          <FiX size={16} />
                        </button>
                      </div>
                    )}

                    {activeTab === 'accepted' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openShareModal(connection)}
                          disabled={isSharing || knowledgeBases.length === 0}
                          className="p-2 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg transition-colors disabled:opacity-50"
                          title="Share knowledge base"
                        >
                          <FiShare2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteConnection(connection.id)}
                          disabled={isDeleting}
                          className="p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors disabled:opacity-50"
                          title="Remove connection"
                        >
                          <FiX size={16} />
                        </button>
                      </div>
                    )}

                    {activeTab === 'sent' && (
                      <button
                        onClick={() => handleDeleteConnection(connection.id)}
                        disabled={isDeleting}
                        className="p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors disabled:opacity-50"
                        title="Cancel request"
                      >
                        <FiX size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add Connection Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-stone-200 max-w-md w-full p-6">
              <h2 className="text-xl font-medium text-stone-900 mb-4">Add New Connection</h2>
              <form onSubmit={handleSendRequest} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-2">
                    User Email or ID
                  </label>
                  <input
                    type="text"
                    value={newConnectionEmail}
                    onChange={(e) => setNewConnectionEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                    required
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 px-4 py-3 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-xl transition-colors text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSendingRequest || !newConnectionEmail.trim()}
                    className="flex-1 px-4 py-3 bg-stone-800 hover:bg-stone-900 text-white rounded-xl transition-colors text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSendingRequest ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Sending...
                      </>
                    ) : (
                      'Send Request'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Share KB Modal */}
        {showShareModal && selectedConnection && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-stone-200 max-w-md w-full p-6">
              <h2 className="text-xl font-medium text-stone-900 mb-4">Share Knowledge Base</h2>
              <p className="text-sm text-stone-600 mb-4">
                Share with{' '}
                {selectedConnection.otherUser.display_name || selectedConnection.otherUser.email || 'Unknown User'}
              </p>
              <form onSubmit={handleShareKB} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-2">
                    Knowledge Base
                  </label>
                  <select
                    value={shareKBId}
                    onChange={(e) => setShareKBId(e.target.value)}
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                    required
                  >
                    <option value="">Select a knowledge base</option>
                    {knowledgeBases.map((kb) => (
                      <option key={kb.id} value={kb.id}>
                        {kb.name}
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
                    onClick={() => setShowShareModal(false)}
                    className="flex-1 px-4 py-3 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-xl transition-colors text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSharing || !shareKBId}
                    className="flex-1 px-4 py-3 bg-stone-800 hover:bg-stone-900 text-white rounded-xl transition-colors text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSharing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Sharing...
                      </>
                    ) : (
                      'Share'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
