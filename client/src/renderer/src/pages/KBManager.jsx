// renderer/src/pages/KBManager.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
// import { supabase } from '../supabaseClient';
import { mockSupabase as supabase, getKBsWithDocCount, setCurrentUserId, refreshMockData } from '../services/mockData';
import { 
  FiPlus, 
  FiEdit, 
  FiTrash2, 
  FiShare2, 
  FiLock, 
  FiUsers, 
  FiGlobe,
  FiFileText,
  FiSearch
} from 'react-icons/fi';

export default function KBManager() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [knowledgeBases, setKnowledgeBases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('my-kbs'); // my-kbs, shared, public, all

  useEffect(() => {
    if (user?.id) {
      // Set the current user ID for mock data
      setCurrentUserId(user.id);
      refreshMockData();
      fetchKnowledgeBases();
    }
  }, [user]);

  const fetchKnowledgeBases = async () => {
    try {
      setLoading(true);
      // Using mock data for demo - replace with real Supabase query when backend is ready
      const data = getKBsWithDocCount();
      setKnowledgeBases(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteKB = async (kbId) => {
    if (!confirm('Are you sure you want to delete this knowledge base? This action cannot be undone.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('knowledge_bases')
        .delete()
        .eq('id', kbId)
        .eq('owner_id', user.id); // Only allow owner to delete

      if (error) throw error;
      
      // Refresh the list
      fetchKnowledgeBases();
    } catch (err) {
      setError(err.message);
    }
  };

  const getVisibilityIcon = (visibility) => {
    switch (visibility) {
      case 'private':
        return <FiLock className="w-4 h-4 text-red-500" />;
      case 'group':
        return <FiUsers className="w-4 h-4 text-blue-500" />;
      case 'public':
        return <FiGlobe className="w-4 h-4 text-green-500" />;
      default:
        return <FiLock className="w-4 h-4 text-gray-500" />;
    }
  };

  const getVisibilityText = (visibility) => {
    switch (visibility) {
      case 'private':
        return 'Private';
      case 'group':
        return 'Group';
      case 'public':
        return 'Public';
      default:
        return 'Unknown';
    }
  };

  // Separate KBs into categories based on the personal knowledge concept
  const myKBs = knowledgeBases.filter(kb => kb.owner_id === user?.id);
  const sharedKBs = knowledgeBases.filter(kb => 
    kb.owner_id !== user?.id && 
    kb.visibility === 'group' && 
    (kb.group_members?.includes(user?.id) || kb.group_members?.includes(user?.email))
  );
  const publicKBs = knowledgeBases.filter(kb => kb.visibility === 'public');

  const filteredKBs = (() => {
    switch (filter) {
      case 'my-kbs':
        return myKBs;
      case 'shared':
        return sharedKBs;
      case 'public':
        return publicKBs;
      case 'all':
        return knowledgeBases;
      default:
        return myKBs; // Default to user's own KBs
    }
  })();

  const getSourceTypeIcon = (sourceType) => {
    switch (sourceType) {
      case 'email':
        return '📧';
      case 'slack':
        return '💬';
      case 'notes':
        return '📝';
      case 'files':
        return '📁';
      case 'text':
        return '📄';
      default:
        return '📋';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Knowledge Bases</h1>
            <p className="text-gray-600 mt-2">Manage and organize your knowledge repositories</p>
          </div>
          
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/search')}
              className="flex items-center space-x-2 px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <FiSearch className="w-4 h-4" />
              <span>Search</span>
            </button>
            <button
              onClick={() => navigate('/create-kb')}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <FiPlus className="w-4 h-4" />
              <span>Create Knowledge Base</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="border-b border-gray-200 mb-6">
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
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </nav>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : filteredKBs.length === 0 ? (
          /* Empty State */
          <div className="text-center py-12">
            <FiFileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {filter === 'my-kbs' ? 'No knowledge bases created yet' :
               filter === 'shared' ? 'No knowledge bases shared with you yet' :
               filter === 'public' ? 'No public knowledge bases available' :
               filter === 'all' ? 'No knowledge bases found' :
               'No knowledge bases found'}
            </h3>
            <p className="text-gray-600 mb-6">
              {filter === 'my-kbs'
                ? 'Get started by creating your first personal knowledge base'
                : filter === 'shared' 
                ? 'Knowledge bases that others share with you will appear here'
                : filter === 'public'
                ? 'Public knowledge bases from your organization will appear here'
                : filter === 'all'
                ? 'No knowledge bases available in your workspace yet'
                : 'Try switching to a different tab'
              }
            </p>
            {(filter === 'my-kbs' || filter === 'all') && (
              <button
                onClick={() => navigate('/create-kb')}
                className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <FiPlus className="w-4 h-4" />
                <span>Create Knowledge Base</span>
              </button>
            )}
          </div>
        ) : (
          /* Knowledge Bases Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredKBs.map((kb) => (
              <div 
                key={kb.id} 
                className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/kb/${kb.id}`)}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="text-2xl">
                      {getSourceTypeIcon(kb.source_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">
                        {kb.name}
                      </h3>
                      <div className="flex items-center space-x-2 mt-1">
                        {/* Show owner name for shared/public KBs */}
                        {kb.owner_id !== user?.id ? (
                          <div className="flex items-center space-x-2">
                            <span className="text-sm text-gray-600">
                              by {kb.owner_name}
                            </span>
                            {kb.visibility === 'group' && (
                              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                Shared
                              </span>
                            )}
                            {kb.visibility === 'public' && (
                              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                                Public
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2">
                            {getVisibilityIcon(kb.visibility)}
                            <span className="text-sm text-gray-500">
                              {getVisibilityText(kb.visibility)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Actions dropdown would go here */}
                  <div className="flex items-center space-x-1">
                    {kb.owner_id === user?.id && (
                      <>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            // Handle edit action
                          }}
                          className="p-1 text-gray-400 hover:text-gray-600"
                          title="Edit"
                        >
                          <FiEdit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            // Handle share action
                          }}
                          className="p-1 text-gray-400 hover:text-gray-600"
                          title="Share"
                        >
                          <FiShare2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteKB(kb.id);
                          }}
                          className="p-1 text-gray-400 hover:text-red-600"
                          title="Delete"
                        >
                          <FiTrash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Description */}
                {kb.description && (
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {kb.description}
                  </p>
                )}

                {/* Stats */}
                <div className="flex items-center justify-between text-sm text-gray-500">
                  <span>{kb.kb_documents?.[0]?.count || 0} documents</span>
                  <span>{new Date(kb.created_at).toLocaleDateString()}</span>
                </div>

                {/* Tags */}
                {kb.tags && kb.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {kb.tags.slice(0, 3).map((tag, index) => (
                      <span
                        key={index}
                        className="inline-block px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded"
                      >
                        {tag}
                      </span>
                    ))}
                    {kb.tags.length > 3 && (
                      <span className="inline-block px-2 py-1 text-xs bg-gray-50 text-gray-500 rounded">
                        +{kb.tags.length - 3} more
                      </span>
                    )}
                  </div>
                )}

                {/* Additional info for shared KBs */}
                {kb.owner_id !== user?.id && kb.visibility === 'group' && (
                  <div className="mt-3 text-xs text-gray-500">
                    Shared with {kb.group_members?.length || 0} team members
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
