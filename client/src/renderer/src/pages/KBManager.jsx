// renderer/src/pages/KBManager.jsx
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useDupe } from '../hooks/useDupe'
import {
  FiPlus,
  FiLock,
  FiUsers,
  FiGlobe,
  FiFileText,
  FiRefreshCw
} from 'react-icons/fi'

export default function KBManager() {
  const navigate = useNavigate()
  const { dupe } = useDupe()
  const { myKBs, loading, error, refetch } = useKnowledgeBases()

  const [deleteError] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState('all')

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

  const getTabCount = (tab) => {
    switch (tab) {
      case 'all':
        return myKBs.length
      case 'public':
        return myKBs.filter(kb => kb.visibility === 'public').length
      case 'private':
        return myKBs.filter(kb => kb.visibility === 'private').length
      default:
        return 0
    }
  }

  const getCurrentTabKBs = () => {
    switch (activeTab) {
      case 'public':
        return myKBs.filter(kb => kb.visibility === 'public')
      case 'private':
        return myKBs.filter(kb => kb.visibility === 'private')
      case 'all':
      default:
        return myKBs
    }
  }

  const getVisibilityIcon = (kb) => {
    switch (kb.visibility) {
      case 'private':
        return <FiLock className="w-3.5 h-3.5 text-stone-600" />
      case 'org':
        return <FiUsers className="w-3.5 h-3.5 text-stone-600" />
      case 'public':
        return <FiGlobe className="w-3.5 h-3.5 text-stone-600" />
      default:
        return <FiLock className="w-3.5 h-3.5 text-stone-600" />
    }
  }

  const getVisibilityText = (kb) => {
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
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-light text-stone-900 tracking-tight">My Dupe</h1>
            <p className="text-stone-600 mt-1">your personal knowledge spaces</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-2xl transition-colors text-sm font-medium disabled:opacity-50"
            >
              <FiRefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              onClick={() => navigate('/create-kb')}
              className="flex items-center gap-2 px-4 py-2 text-white rounded-2xl transition-colors text-sm font-medium"
              style={{ backgroundColor: '#62add1' }}
              onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
              onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
            >
              <FiPlus size={14} />
              Create Space
            </button>
          </div>
        </div>

        {/* Error Messages */}
        {error && (
          <div className="mb-5 p-4 bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl">
            <p className="text-stone-700 text-sm">{error}</p>
          </div>
        )}

        {deleteError && (
          <div className="mb-5 p-4 bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl">
            <p className="text-stone-700 text-sm">Delete Error: {deleteError}</p>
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
        ) : (
          <>
            {/* Tabs - Always show when not loading */}
            <div className="flex bg-stone-100/60 rounded-2xl p-1 mb-6 w-fit">
              {[
                { id: 'all', label: 'All Spaces', icon: FiFileText },
                { id: 'public', label: 'Public', icon: FiGlobe },
                { id: 'private', label: 'Private', icon: FiLock }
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

            {/* Content Area */}
            {getCurrentTabKBs().length === 0 ? (
              /* Empty State */
              <div className="text-center py-16">
                <div className="w-16 h-16 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-6">
                  <FiFileText className="w-8 h-8 text-stone-400" />
                </div>
                <h3 className="text-xl font-medium text-stone-900 mb-3">
                  {activeTab === 'all' && 'Your knowledge journey begins here'}
                  {activeTab === 'public' && 'No public spaces yet'}
                  {activeTab === 'private' && 'No private spaces yet'}
                </h3>
                <p className="text-stone-500 mb-8 max-w-md mx-auto">
                  {activeTab === 'all' && 'Create your first knowledge space to start organizing and accessing your information intelligently.'}
                  {activeTab === 'public' && 'Public spaces can be accessed by anyone and will appear here.'}
                  {activeTab === 'private' && 'Private spaces are only accessible to you and certain people you share with.'}
                </p>
                {activeTab === 'all' && (
                  <button
                    onClick={() => navigate('/create-kb')}
                    className="inline-flex items-center px-6 py-3 text-white rounded-lg text-sm font-medium transition-colors"
                    style={{ backgroundColor: '#62add1' }}
                    onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                    onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
                  >
                    <FiPlus className="w-4 h-4 mr-2" />
                    Create Your First Space
                  </button>
                )}
              </div>
            ) : (
              /* Knowledge Spaces Grid */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {getCurrentTabKBs().map((kb) => (
                <div
                  key={kb.id}
                  className="bg-white/90 backdrop-blur-sm border border-stone-200/60 rounded-2xl p-4 hover:bg-white hover:shadow-lg hover:shadow-stone-900/10 hover:border-stone-300/60 transition-all duration-200 cursor-pointer group"
                  onClick={() => navigate(`/kb/${kb.id}`)}
                >
                  {/* KB Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {/* Show user's avatar */}
                      <div className="flex-shrink-0">
                        <div
                          className="w-8 h-8 rounded-full border-2 overflow-hidden bg-white"
                          style={{ borderColor: '#62add1' }}
                        >
                          {dupe?.avatar_url ? (
                            <img
                              src={dupe.avatar_url}
                              alt={dupe.display_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center"
                              style={{ backgroundColor: '#62add1' }}
                            >
                              <span className="text-white text-xs font-medium">
                                {dupe?.display_name?.charAt(0)?.toUpperCase() || 'U'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-stone-900 truncate leading-tight">
                          {kb.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex items-center gap-1.5">
                            {getVisibilityIcon(kb)}
                            <span className="text-xs text-stone-600">{getVisibilityText(kb)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* KB Description (if exists) */}
                  {kb.description && (
                    <p className="text-stone-600 text-xs line-clamp-2 mb-3 leading-relaxed">
                      {kb.description}
                    </p>
                  )}

                  {/* KB Stats */}
                  <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                    <div className="flex items-center gap-1 text-xs text-stone-500">
                      <FiFileText className="w-3 h-3" />
                      <span>{kb.documentCount || 0} items</span>
                    </div>
                    <span className="text-xs text-stone-400">
                      {new Date(kb.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
