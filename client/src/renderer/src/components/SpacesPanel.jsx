import { useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useDupe } from '../hooks/useDupe'
import { FiLock, FiUsers, FiGlobe, FiFileText, FiInfo } from 'react-icons/fi'

export default function SpacesPanel() {
  const navigate = useNavigate()
  const { myKBs, loading } = useKnowledgeBases()
  const { dupe } = useDupe()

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

  const handleSpaceClick = (kbId) => {
    navigate(`/kb/${kbId}`)
  }

  if (loading) {
    return (
      <div>
        <div className="w-full bg-white border border-stone-800" style={{ borderWidth: '1px' }}>
          <div className="px-6 py-4 border-b border-stone-800">
            <h2 className="text-lg font-medium text-stone-900">Spaces</h2>
          </div>
          <div className="px-6 py-8 text-center">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-stone-800 mx-auto"></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="w-full bg-white border border-stone-800" style={{ borderWidth: '1px' }}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-800">
          <h2 className="text-lg font-medium text-stone-900">Spaces</h2>
        </div>

        {/* Spaces Grid */}
        <div className="p-6">
          {myKBs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myKBs.map((kb) => (
                <div
                  key={kb.id}
                  className="bg-stone-50/60 border border-stone-200/60 rounded-xl p-4 hover:bg-stone-100/60 hover:shadow-lg hover:shadow-stone-900/10 hover:border-stone-300/60 transition-all duration-200 cursor-pointer group"
                  onClick={() => handleSpaceClick(kb.id)}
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
                  <div className="flex items-center justify-between pt-2 border-t border-stone-200">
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
          ) : (
            <div className="text-center py-8">
              <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <FiFileText className="w-6 h-6 text-stone-400" />
              </div>
              <h3 className="text-base font-medium text-stone-900 mb-2">
                No spaces yet
              </h3>
              <p className="text-sm text-stone-500 mb-4">
                Create your first knowledge space to start organizing your information.
              </p>
              <button
                onClick={() => navigate('/create-kb')}
                className="inline-flex items-center px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors"
                style={{ backgroundColor: '#62add1' }}
                onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
              >
                Create Your First Space
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Info section outside the box */}
      <div className="flex items-center space-x-2 mt-3 px-2">
        <FiInfo className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
        <p className="text-sm text-stone-500 font-light leading-relaxed">
          Your knowledge spaces organize information by topic, project, or context. Click any space to explore its content and insights.
        </p>
      </div>
    </div>
  )
} 