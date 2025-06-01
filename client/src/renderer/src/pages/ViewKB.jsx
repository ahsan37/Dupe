import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
// import { supabase } from '../supabaseClient';
import { mockSupabase as supabase, setCurrentUserId, refreshMockData } from '../services/mockData';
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
} from 'react-icons/fi';

export default function ViewKB() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [kb, setKb] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    if (id && user?.id) {
      // Set current user ID for mock data
      setCurrentUserId(user.id);
      refreshMockData();
      fetchKB();
      fetchDocuments();
    }
  }, [id, user]);

  const fetchKB = async () => {
    try {
      const { data, error } = await supabase
        .from('knowledge_bases')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      
      // Check if user has access
      if (data.visibility === 'private' && data.owner_id !== user.id) {
        throw new Error('You do not have access to this knowledge base');
      }
      
      if (data.visibility === 'group' && 
          data.owner_id !== user.id && 
          !data.group_members?.includes(user.email)) {
        throw new Error('You do not have access to this knowledge base');
      }

      setKb(data);
    } catch (err) {
      setError(err.message);
    }
  };

  const fetchDocuments = async () => {
    try {
      const { data, error } = await supabase
        .from('kb_documents')
        .select('*')
        .eq('kb_id', id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDocuments(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteKB = async () => {
    if (!confirm('Are you sure you want to delete this knowledge base? This action cannot be undone.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('knowledge_bases')
        .delete()
        .eq('id', id)
        .eq('owner_id', user.id);

      if (error) throw error;
      navigate('/kbmanager');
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

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !kb) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-red-900 mb-2">
              {error || 'Knowledge base not found'}
            </h2>
            <p className="text-red-700 mb-4">
              {error || 'The knowledge base you are looking for does not exist or you do not have access to it.'}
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
    );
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

          {kb.owner_id === user.id && (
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
                onClick={deleteKB}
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
            <div className="text-3xl">
              {getSourceTypeIcon(kb.source_type)}
            </div>
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-2xl font-bold text-gray-900">{kb.name}</h1>
                <div className="flex items-center space-x-2">
                  {getVisibilityIcon(kb.visibility)}
                  <span className="text-sm text-gray-500 capitalize">
                    {kb.visibility}
                  </span>
                </div>
              </div>
              
              {kb.description && (
                <p className="text-gray-600 mb-4">{kb.description}</p>
              )}

              <div className="flex items-center space-x-6 text-sm text-gray-500">
                <div className="flex items-center space-x-2">
                  <FiUser className="w-4 h-4" />
                  <span>Created by {kb.owner_id === user.id ? 'you' : 'someone else'}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiCalendar className="w-4 h-4" />
                  <span>{new Date(kb.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiFileText className="w-4 h-4" />
                  <span>{documents.length} documents</span>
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
              { id: 'documents', label: `Documents (${documents.length})` },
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
                {documents.slice(0, 5).map((doc) => (
                  <div key={doc.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                    <FiFileText className="w-5 h-5 text-gray-400" />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">
                        {doc.title || doc.file_name || 'Untitled Document'}
                      </p>
                      <p className="text-sm text-gray-500">
                        Added {new Date(doc.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {doc.file_size && (
                      <span className="text-sm text-gray-500">
                        {formatFileSize(doc.file_size)}
                      </span>
                    )}
                  </div>
                ))}
                {documents.length === 0 && (
                  <p className="text-gray-500 text-center py-4">
                    No documents in this knowledge base yet.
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
                <h3 className="font-semibold text-gray-900">Documents</h3>
                <button className="flex items-center space-x-2 px-3 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
                  <FiDownload className="w-4 h-4" />
                  <span>Export All</span>
                </button>
              </div>
            </div>
            <div className="p-6">
              {documents.length > 0 ? (
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
                      <div className="flex items-center space-x-3">
                        <FiFileText className="w-5 h-5 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">
                            {doc.title || doc.file_name || 'Untitled Document'}
                          </p>
                          <p className="text-sm text-gray-500">
                            {doc.content_type} • Added {new Date(doc.created_at).toLocaleDateString()}
                            {doc.file_size && ` • ${formatFileSize(doc.file_size)}`}
                          </p>
                        </div>
                      </div>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <FiDownload className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FiFileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No documents in this knowledge base yet.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'settings' && kb.owner_id === user.id && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Knowledge Base Settings</h3>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Visibility
                </label>
                <p className="text-sm text-gray-600 mb-3">
                  Control who can access this knowledge base
                </p>
                <div className="flex items-center space-x-2">
                  {getVisibilityIcon(kb.visibility)}
                  <span className="capitalize">{kb.visibility}</span>
                </div>
              </div>

              {kb.visibility === 'group' && kb.group_members && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Group Members
                  </label>
                  <div className="space-y-2">
                    {kb.group_members.map((email, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <span className="text-gray-700">{email}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
} 