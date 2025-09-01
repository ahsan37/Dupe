import { useState, useEffect } from 'react'
import { FiUsers, FiPlus, FiClock, FiUserPlus, FiRefreshCw, FiAlertCircle, FiCheck, FiX } from 'react-icons/fi'

// Custom checkbox component that matches the page design
const CustomCheckbox = ({ checked, onChange, id }) => {
  return (
    <div className="relative">
      <input
        type="checkbox"
        id={id}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <div
        className={`w-4 h-4 rounded border-2 transition-all duration-200 cursor-pointer flex items-center justify-center ${
          checked
            ? 'bg-stone-800 border-stone-800'
            : 'bg-white border-stone-300 hover:border-stone-400'
        }`}
        onClick={onChange}
      >
        {checked && (
          <FiCheck className="w-3 h-3 text-white stroke-2" />
        )}
      </div>
    </div>
  )
}

import { useConnections } from '../hooks/useConnections'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useUserProfile } from '../hooks/useUserProfile'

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
    getConnectionSharedSpaces,
    updateConnectionSharedSpaces,
    isSendingRequest,
    isUpdatingStatus,
    isDeleting,
    isSharing,
    refetch,
    getStatusDisplayText
  } = useConnections()

  const { myKBs, knowledgeBases } = useKnowledgeBases()
  const { profile: userProfile } = useUserProfile()

  const [showAddModal, setShowAddModal] = useState(false)
  const [showManageSpacesModal, setShowManageSpacesModal] = useState(false)
  const [newConnectionEmail, setNewConnectionEmail] = useState('')
  const [selectedKBs, setSelectedKBs] = useState(new Set())
  const [originalSharedKBs, setOriginalSharedKBs] = useState(new Set())
  const [showKBList, setShowKBList] = useState(false)
  const [activeTab, setActiveTab] = useState('accepted')
  const [managingSpacesFor, setManagingSpacesFor] = useState(null)

  // Initialize selected KBs when opening add modal (start empty)
  useEffect(() => {
    if (showAddModal) {
      setSelectedKBs(new Set()) // Start with no KBs selected
    }
  }, [showAddModal])

  const handleSendRequest = async (e) => {
    e.preventDefault()
    if (!newConnectionEmail.trim()) return
    if (selectedKBs.size === 0) {
      alert('Please select at least one knowledge base to share.')
      return
    }

    try {
      await sendConnectionRequest(newConnectionEmail.trim(), Array.from(selectedKBs))
      setNewConnectionEmail('')
      setSelectedKBs(new Set())
      setShowAddModal(false)
      setShowKBList(false)
    } catch (err) {
      console.error('Failed to send connection request:', err)
    }
  }

  const handleKBToggle = (kbId) => {
    const newSelected = new Set(selectedKBs)
    if (newSelected.has(kbId)) {
      newSelected.delete(kbId)
    } else {
      newSelected.add(kbId)
    }
    setSelectedKBs(newSelected)
  }

  const openManageSpacesModal = async (connection) => {
    console.log('🔷 [Frontend] Opening manage spaces modal for connection:', {
      id: connection.id,
      otherUser: connection.otherUser.email,
      isRequester: connection.isRequester
    })
    
    setManagingSpacesFor(connection)
    
    try {
      // Fetch what I'm currently sharing with this connection
      console.log('🌐 [Frontend] Fetching shared spaces for connection ID:', connection.id)
      const sharedSpacesData = await getConnectionSharedSpaces(connection.id)
      console.log('📥 [Frontend] Received shared spaces data:', sharedSpacesData)
      
      const currentlySharedKBIds = sharedSpacesData.shared_kb_ids || []
      console.log('📋 [Frontend] Currently shared KB IDs:', currentlySharedKBIds)
      console.log('🏠 [Frontend] My available KBs:', myKBs.map(kb => ({ id: kb.id, name: kb.name })))
      
      setOriginalSharedKBs(new Set(currentlySharedKBIds))
      setSelectedKBs(new Set(currentlySharedKBIds))
      console.log('✅ [Frontend] Set selected KBs to:', currentlySharedKBIds)
    } catch (error) {
      console.error('❌ [Frontend] Failed to fetch current shared spaces:', error)
      // Start with empty if fetch fails
      setOriginalSharedKBs(new Set())
      setSelectedKBs(new Set())
    }
    
    setShowManageSpacesModal(true)
  }

  const handleUpdateSharedSpaces = async (e) => {
    e.preventDefault()
    if (!managingSpacesFor) return

    try {
      await updateConnectionSharedSpaces(managingSpacesFor.id, Array.from(selectedKBs))
      setShowManageSpacesModal(false)
      setManagingSpacesFor(null)
      setSelectedKBs(new Set())
      setOriginalSharedKBs(new Set())
      // Refresh connections to update bidirectional counts
      refetch()
    } catch (err) {
      console.error('Failed to update shared spaces:', err)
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
        return isRequester ? 'text-stone-600 bg-stone-50' : 'text-stone-800 bg-stone-50'
      case 'accepted':
        return 'text-stone-700 bg-stone-50'
      case 'rejected':
        return 'text-stone-600 bg-stone-50'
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
            <p className="text-stone-600 mt-1">Manage your network and share your spaces</p>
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
              className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white rounded-2xl transition-colors text-sm font-medium"
            >
              <FiPlus size={14} />
              Add Connection
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-2xl">
            <div className="flex items-center gap-2">
              <FiAlertCircle className="w-5 h-5 text-stone-600 flex-shrink-0" />
              <p className="text-stone-700 text-sm">{error}</p>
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
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
          {getCurrentTabConnections().length === 0 ? (
            <div className="col-span-full text-center py-16">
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
                  className="inline-flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white rounded-2xl transition-colors text-sm font-medium"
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
                className="bg-white/90 backdrop-blur-sm rounded-xl border border-stone-800 p-3 transition-all duration-200 aspect-square flex flex-col justify-between relative group"
              >
                {/* Status Badge - Top Right (only show for pending/rejected) */}
                {activeTab !== 'accepted' && (
                  <div className="absolute top-2 right-2">
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-xs font-medium ${getStatusColor(
                        connection.status,
                        connection.isRequester
                      )}`}
                    >
                      {getStatusDisplayText(connection.status, connection.isRequester)}
                    </span>
                  </div>
                )}

                {/* User Info - Center */}
                <div className="flex flex-col items-center justify-center flex-1 pt-4">
                  <div
                    className="w-18 h-18 rounded-full flex items-center justify-center mb-3 shadow-lg overflow-hidden border-2"
                    style={{ borderColor: '#62add1' }}
                  >
                    {connection.otherUser.avatar_url ? (
                      <img
                        src={connection.otherUser.avatar_url}
                        alt={connection.otherUser.display_name || 'User avatar'}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-stone-700 to-stone-900 rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold text-lg">
                          {connection.otherUser.display_name?.charAt(0)?.toUpperCase() ||
                            connection.otherUser.email?.charAt(0)?.toUpperCase() ||
                            '?'}
                        </span>
                      </div>
                    )}
                  </div>
                  <h3 className="font-medium text-stone-900 text-center text-sm leading-tight mb-1 line-clamp-2 px-1">
                    {connection.otherUser.display_name || 'Unknown User'}
                  </h3>
                  <p className="text-xs text-stone-500 text-center truncate w-full px-1 opacity-75">
                    {connection.otherUser.email || 'No email'}
                  </p>

                </div>

                {/* Action Buttons - Bottom */}
                <div className="flex items-center justify-center gap-1 pt-1">
                  {activeTab === 'pending' && (
                    <>
                      <button
                        onClick={() => handleAcceptConnection(connection.id)}
                        disabled={isUpdatingStatus}
                        className="flex-1 py-1.5 bg-[#62aad1] hover:bg-[#5a9bc4] text-white rounded-lg transition-colors disabled:opacity-50 text-xs font-medium flex items-center justify-center gap-1"
                        title="Accept"
                      >
                        <FiCheck size={12} />
                        <span className="hidden sm:inline">Accept</span>
                      </button>
                      <button
                        onClick={() => handleRejectConnection(connection.id)}
                        disabled={isUpdatingStatus}
                        className="p-1.5 bg-stone-700 hover:bg-stone-600 text-white rounded-lg transition-colors disabled:opacity-50"
                        title="Reject"
                      >
                        <FiX size={12} />
                      </button>
                    </>
                  )}

                  {activeTab === 'accepted' && (
                    <>
                      <button
                        onClick={() => openManageSpacesModal(connection)}
                        disabled={isSharing}
                        className="flex-1 py-1.5 px-2 text-white bg-stone-700 hover:bg-stone-600 rounded-lg transition-colors disabled:opacity-50 text-xs font-medium flex items-center justify-center gap-1"
                        title="Manage shared spaces"
                      >
                        {/* <FiEdit3 size={12} /> */}
                        <span>Manage spaces</span>
                      </button>
                      {/* <button
                        onClick={() => handleDeleteConnection(connection.id)}
                        disabled={isDeleting}
                        className="p-1.5 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-lg transition-colors disabled:opacity-50"
                        title="Remove connection"
                      >
                        <FiX size={12} />
                      </button> */}
                    </>
                  )}

                  {activeTab === 'sent' && (
                    <button
                      onClick={() => handleDeleteConnection(connection.id)}
                      disabled={isDeleting}
                      className="flex-1 py-1.5 bg-stone-700 hover:bg-stone-600 text-white rounded-lg transition-colors disabled:opacity-50 text-xs font-medium flex items-center justify-center gap-1"
                      title="Cancel request"
                    >
                      <FiX size={12} />
                      <span className="hidden sm:inline">Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add Connection Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-stone-200 max-w-lg w-full p-6">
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
                
                {/* Spaces to Share */}
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-2">
                    Spaces to Share
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowKBList(!showKBList)}
                    className="w-full flex items-center justify-between px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl hover:bg-stone-100 transition-colors text-sm"
                  >
                    <span className="text-stone-700">
                      {selectedKBs.size === 0 ? 'No spaces selected' : 
                       selectedKBs.size === 1 ? '1 space selected' : 
                       `${selectedKBs.size} spaces selected`}
                    </span>
                    {showKBList ? '▲' : '▼'}
                  </button>
                  
                  {showKBList && (
                    <div className="mt-2 border border-stone-200 rounded-xl bg-white max-h-48 overflow-y-auto">
                      {myKBs.length === 0 ? (
                        <div className="p-4 text-center text-stone-500 text-sm">
                          No spaces available to share
                        </div>
                      ) : (
                        <div className="p-3">
                          <div className="mb-2 px-1">
                            <p className="text-xs font-medium text-stone-600 uppercase tracking-wide">
                              Select Spaces to Share ({selectedKBs.size}/{myKBs.length})
                            </p>
                          </div>
                          {myKBs.map((kb) => (
                            <label
                              key={kb.id}
                              className="flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors mb-1 hover:bg-stone-50 border border-transparent"
                            >
                              <CustomCheckbox
                                checked={selectedKBs.has(kb.id)}
                                onChange={() => handleKBToggle(kb.id)}
                                id={`add-modal-kb-${kb.id}`}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-stone-900 truncate">
                                  {kb.name}
                                </p>
                                {kb.description && (
                                  <p className="text-xs text-stone-500 truncate">
                                    {kb.description}
                                  </p>
                                )}
                              </div>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false)
                      setShowKBList(false)
                      setSelectedKBs(new Set())
                    }}
                    className="flex-1 px-4 py-3 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-xl transition-colors text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSendingRequest || !newConnectionEmail.trim() || selectedKBs.size === 0}
                    className="flex-1 px-4 py-3 bg-stone-800 hover:bg-stone-700 text-white rounded-xl transition-colors text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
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

        {/* Manage Spaces Modal */}
        {showManageSpacesModal && managingSpacesFor && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-stone-200 max-w-2xl w-full p-6">
              <h2 className="text-xl font-medium text-stone-900 mb-6">Manage Shared Spaces</h2>
              
              {/* User Profile Pictures with Blue Circles and Dupe Images */}
              <div className="flex items-center gap-4 mb-6">
                {/* Current User Profile */}
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full border-2 overflow-hidden" style={{ borderColor: '#62aad2' }}>
                    {userProfile?.avatar_url ? (
                      <img
                        src={userProfile.avatar_url}
                        alt="Your avatar"
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-stone-700 to-stone-900 rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold text-lg">
                          {userProfile?.display_name?.charAt(0)?.toUpperCase() || 'U'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-stone-900">You</p>
                  </div>
                </div>

                {/* Arrow between users */}
                <div className="flex items-center justify-center w-8 h-8">
                  <svg className="w-5 h-5 text-stone-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </div>

                {/* Other User Profile */}
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full border-2 overflow-hidden" style={{ borderColor: '#62aad2' }}>
                    {managingSpacesFor.otherUser.avatar_url ? (
                      <img
                        src={managingSpacesFor.otherUser.avatar_url}
                        alt={managingSpacesFor.otherUser.display_name || 'User avatar'}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-stone-700 to-stone-900 rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold text-lg">
                          {managingSpacesFor.otherUser.display_name?.charAt(0)?.toUpperCase() ||
                            managingSpacesFor.otherUser.email?.charAt(0)?.toUpperCase() ||
                            '?'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-stone-900">
                      {managingSpacesFor.otherUser.display_name || 'Unknown User'}
                    </p>
                  </div>
                </div>
              </div>


              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* My Spaces (What I'm sharing with them) */}
                <div>
                  <h3 className="text-sm font-medium text-stone-900 mb-3">
                    Spaces I'm sharing with them
                  </h3>
                  <form onSubmit={handleUpdateSharedSpaces} className="space-y-3">
                    <div className="border border-stone-200 rounded-xl bg-stone-50 max-h-64 overflow-y-auto">
                      {myKBs.length === 0 ? (
                        <div className="p-4 text-center text-stone-500 text-sm">
                          No spaces available to share
                        </div>
                      ) : (
                        <div className="p-3">
                          {(() => {
                            // Separate based on ORIGINAL sharing state, not current selections
                            const currentlySharedKBs = myKBs.filter(kb => originalSharedKBs.has(kb.id))
                            const availableKBs = myKBs.filter(kb => !originalSharedKBs.has(kb.id))
                            
                            return (
                              <>
                                {/* Currently Shared KBs */}
                                {currentlySharedKBs.length > 0 && (
                                  <div className="mb-4">
                                    <div className="mb-2 px-2">
                                      <p className="text-xs font-medium text-stone-700 uppercase tracking-wide">
                                        Currently Sharing ({currentlySharedKBs.length})
                                      </p>
                                    </div>
                                    {currentlySharedKBs.map((kb) => (
                                      <label
                                        key={kb.id}
                                        className="flex items-center gap-3 p-2 bg-stone-50 border border-stone-200 hover:bg-stone-100 rounded-lg cursor-pointer transition-colors mb-1"
                                      >
                                        <CustomCheckbox
                                          checked={selectedKBs.has(kb.id)}
                                          onChange={() => handleKBToggle(kb.id)}
                                          id={`manage-shared-kb-${kb.id}`}
                                        />
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-stone-900 truncate">
                                            {kb.name}
                                          </p>
                                          {kb.description && (
                                            <p className="text-xs text-stone-500 truncate">
                                              {kb.description}
                                            </p>
                                          )}
                                        </div>
                                      </label>
                                    ))}
                                  </div>
                                )}
                                
                                {/* Available KBs */}
                                {availableKBs.length > 0 && (
                                  <div>
                                    <div className="mb-2 px-2">
                                      <p className="text-xs font-medium text-stone-600 uppercase tracking-wide">
                                        Available to Share ({availableKBs.length})
                                      </p>
                                    </div>
                                    {availableKBs.map((kb) => (
                                      <label
                                        key={kb.id}
                                        className="flex items-center gap-3 p-2 hover:bg-stone-50 rounded-lg cursor-pointer transition-colors border border-transparent mb-1"
                                      >
                                        <CustomCheckbox
                                          checked={selectedKBs.has(kb.id)}
                                          onChange={() => handleKBToggle(kb.id)}
                                          id={`manage-available-kb-${kb.id}`}
                                        />
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-stone-900 truncate">
                                            {kb.name}
                                          </p>
                                          {kb.description && (
                                            <p className="text-xs text-stone-500 truncate">
                                              {kb.description}
                                            </p>
                                          )}
                                        </div>
                                      </label>
                                    ))}
                                  </div>
                                )}
                              </>
                            )
                          })()}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setShowManageSpacesModal(false)
                          setManagingSpacesFor(null)
                          setSelectedKBs(new Set())
                          setOriginalSharedKBs(new Set())
                        }}
                        className="flex-1 px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-xl transition-colors text-sm font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSharing}
                        className="flex-1 px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white rounded-xl transition-colors text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isSharing ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Updating...
                          </>
                        ) : (
                          'Update Sharing'
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Their Spaces (What they've shared with me) */}
                <div>
                  <h3 className="text-sm font-medium text-stone-900 mb-3">
                    Spaces they've shared with me
                  </h3>
                  <div className="border border-stone-200 rounded-xl bg-stone-50 max-h-64 overflow-y-auto">
                    {(() => {
                      // Find KBs from this connection user using existing knowledge bases data
                      const theirSharedSpaces = knowledgeBases.filter(kb => 
                        !kb.is_own && 
                        kb.owner_user_id === managingSpacesFor.otherUser.id
                      );
                      
                      return theirSharedSpaces.length === 0 ? (
                        <div className="p-4 text-center text-stone-500 text-sm">
                          No spaces shared with you yet
                        </div>
                      ) : (
                        <div className="p-3 space-y-2">
                          {theirSharedSpaces.map((kb) => (
                            <div
                              key={kb.id}
                              className="flex items-center gap-3 p-2 bg-white rounded-lg border border-stone-100"
                            >
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-stone-900 truncate">
                                  {kb.name}
                                </p>
                                {kb.description && (
                                  <p className="text-xs text-stone-500 truncate">
                                    {kb.description}
                                </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
