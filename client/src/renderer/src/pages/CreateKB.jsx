import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
// import { supabase } from '../supabaseClient';
import { mockSupabase as supabase, setCurrentUserId } from '../services/mockData';
import SourceConnectors from '../components/SourceConnectors';
import { 
  FiUpload, 
  FiMail, 
  FiMessageSquare, 
  FiFileText, 
  FiType,
  FiGlobe,
  FiLock,
  FiUsers,
  FiArrowLeft
} from 'react-icons/fi';

export default function CreateKB() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [kbData, setKbData] = useState({
    name: '',
    description: '',
    visibility: 'private', // private, group, public
    sourceType: '', // email, slack, notes, files, text
    content: '',
    files: [],
    groupMembers: [],
    tags: [],
    integrationConnected: false
  });
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.id) {
      setCurrentUserId(user.id);
    }
  }, [user]);

  const sourceTypes = [
    {
      id: 'email',
      name: 'Email Import',
      description: 'Import knowledge from your email conversations',
      icon: FiMail,
      color: 'from-blue-500 to-blue-600'
    },
    {
      id: 'slack',
      name: 'Slack Messages',
      description: 'Import conversations and channels from Slack',
      icon: FiMessageSquare,
      color: 'from-purple-500 to-purple-600'
    },
    {
      id: 'notes',
      name: 'Meeting Notes',
      description: 'Upload structured meeting notes and minutes',
      icon: FiFileText,
      color: 'from-green-500 to-green-600'
    },
    {
      id: 'files',
      name: 'Documents & Files',
      description: 'Upload PDFs, docs, and other file formats',
      icon: FiUpload,
      color: 'from-orange-500 to-orange-600'
    },
    {
      id: 'text',
      name: 'Text Input',
      description: 'Manually input or paste text content',
      icon: FiType,
      color: 'from-gray-500 to-gray-600'
    }
  ];

  const visibilityOptions = [
    {
      id: 'private',
      name: 'Private',
      description: 'Only you can access this knowledge base',
      icon: FiLock,
      color: 'text-red-600'
    },
    {
      id: 'group',
      name: 'Group',
      description: 'Share with specific people or teams',
      icon: FiUsers,
      color: 'text-blue-600'
    },
    {
      id: 'public',
      name: 'Public',
      description: 'Anyone can discover and access this knowledge base',
      icon: FiGlobe,
      color: 'text-green-600'
    }
  ];

  const handleFileUpload = (files) => {
    setKbData(prev => ({
      ...prev,
      files: [...prev.files, ...Array.from(files)]
    }));
  };

  const removeFile = (index) => {
    setKbData(prev => ({
      ...prev,
      files: prev.files.filter((_, i) => i !== index)
    }));
  };

  const addGroupMember = (email) => {
    if (email && !kbData.groupMembers.includes(email)) {
      setKbData(prev => ({
        ...prev,
        groupMembers: [...prev.groupMembers, email]
      }));
    }
  };

  const removeGroupMember = (emailToRemove) => {
    setKbData(prev => ({
      ...prev,
      groupMembers: prev.groupMembers.filter(email => email !== emailToRemove)
    }));
  };

  const handleContentAdded = (contentData) => {
    // Handle different types of content being added
    if (contentData.type === 'email' || contentData.type === 'slack') {
      // Integration connected successfully
      setKbData(prev => ({ ...prev, integrationConnected: true }));
    } else if (contentData.type === 'notes' && contentData.files) {
      // Notes files uploaded
      setKbData(prev => ({ 
        ...prev, 
        files: [...prev.files, ...contentData.files] 
      }));
    }
  };

  const handleCreateKB = async () => {
    setIsCreating(true);
    setError('');

    try {
      // Insert knowledge base
      const { data: kb, error: kbError } = await supabase
        .from('knowledge_bases')
        .insert({
          name: kbData.name,
          description: kbData.description,
          visibility: kbData.visibility,
          source_type: kbData.sourceType,
          owner_id: user.id,
          tags: kbData.tags,
          group_members: kbData.visibility === 'group' ? kbData.groupMembers : []
        })
        .select()
        .single();

      if (kbError) throw kbError;

      // Handle file uploads if any
      if (kbData.files.length > 0) {
        for (const file of kbData.files) {
          const fileExt = file.name.split('.').pop();
          const fileName = `${kb.id}/${Date.now()}.${fileExt}`;
          
          const { error: uploadError } = await supabase.storage
            .from('kb-files')
            .upload(fileName, file);

          if (uploadError) throw uploadError;

          // Store file reference
          await supabase
            .from('kb_documents')
            .insert({
              kb_id: kb.id,
              file_name: file.name,
              file_path: fileName,
              file_size: file.size,
              content_type: file.type
            });
        }
      }

      // Handle text content
      if (kbData.content.trim()) {
        await supabase
          .from('kb_documents')
          .insert({
            kb_id: kb.id,
            title: 'Text Content',
            content: kbData.content,
            content_type: 'text/plain'
          });
      }

      navigate('/kbmanager');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                Create New Knowledge Base
              </h2>
              <p className="text-gray-600">
                Start by giving your knowledge base a name and description
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Knowledge Base Name
                </label>
                <input
                  type="text"
                  value={kbData.name}
                  onChange={(e) => setKbData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Project Alpha Documentation"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={kbData.description}
                  onChange={(e) => setKbData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe what this knowledge base contains..."
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                Choose Content Source
              </h2>
              <p className="text-gray-600">
                How would you like to add content to your knowledge base?
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sourceTypes.map((source) => {
                const Icon = source.icon;
                return (
                  <button
                    key={source.id}
                    onClick={() => setKbData(prev => ({ ...prev, sourceType: source.id }))}
                    className={`p-6 border-2 rounded-xl text-left transition-all ${
                      kbData.sourceType === source.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start space-x-4">
                      <div className={`p-3 rounded-lg bg-gradient-to-r ${source.color}`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-900 mb-1">
                          {source.name}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {source.description}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                Add Content
              </h2>
              <p className="text-gray-600">
                {kbData.sourceType === 'files' ? 'Upload your documents and files' :
                 kbData.sourceType === 'text' ? 'Enter or paste your text content' :
                 `Configure your ${sourceTypes.find(s => s.id === kbData.sourceType)?.name} import`}
              </p>
            </div>

            {kbData.sourceType === 'files' && (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                  <FiUpload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <div className="space-y-2">
                    <p className="text-lg font-medium text-gray-700">
                      Drop files here or click to browse
                    </p>
                    <p className="text-sm text-gray-500">
                      Support for PDF, DOC, TXT, and more
                    </p>
                  </div>
                  <input
                    type="file"
                    multiple
                    onChange={(e) => handleFileUpload(e.target.files)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>

                {kbData.files.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium text-gray-700">Uploaded Files:</h4>
                    {kbData.files.map((file, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <FiFileText className="w-5 h-5 text-gray-400" />
                          <div>
                            <p className="font-medium text-gray-700">{file.name}</p>
                            <p className="text-sm text-gray-500">
                              {(file.size / 1024 / 1024).toFixed(2)} MB
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => removeFile(index)}
                          className="text-red-500 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {kbData.sourceType === 'text' && (
              <div>
                <textarea
                  value={kbData.content}
                  onChange={(e) => setKbData(prev => ({ ...prev, content: e.target.value }))}
                  placeholder="Enter your text content here..."
                  rows={12}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            )}

            {(kbData.sourceType === 'email' || kbData.sourceType === 'slack' || kbData.sourceType === 'notes') && (
              <SourceConnectors 
                sourceType={kbData.sourceType}
                onContentAdded={handleContentAdded}
              />
            )}
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                Sharing & Privacy
              </h2>
              <p className="text-gray-600">
                Choose who can access your knowledge base
              </p>
            </div>

            <div className="space-y-4">
              {visibilityOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    onClick={() => setKbData(prev => ({ ...prev, visibility: option.id }))}
                    className={`w-full p-4 border-2 rounded-xl text-left transition-all ${
                      kbData.visibility === option.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center space-x-4">
                      <Icon className={`w-6 h-6 ${option.color}`} />
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-900 mb-1">
                          {option.name}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {option.description}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {kbData.visibility === 'group' && (
              <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
                <h4 className="font-medium text-gray-700">Group Members</h4>
                <div className="flex space-x-2">
                  <input
                    type="email"
                    placeholder="Enter email address"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        addGroupMember(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <button
                    onClick={(e) => {
                      const input = e.target.parentElement.querySelector('input');
                      addGroupMember(input.value);
                      input.value = '';
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Add
                  </button>
                </div>
                {kbData.groupMembers.length > 0 && (
                  <div className="space-y-2">
                    {kbData.groupMembers.map((email, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-white rounded border">
                        <span className="text-gray-700">{email}</span>
                        <button
                          onClick={() => removeGroupMember(email)}
                          className="text-red-500 hover:text-red-700 text-sm"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return kbData.name.trim().length > 0;
      case 2:
        return kbData.sourceType !== '';
      case 3:
        if (kbData.sourceType === 'text') {
          return kbData.content.trim().length > 0;
        } else if (kbData.sourceType === 'files') {
          return kbData.files.length > 0;
        } else if (kbData.sourceType === 'email' || kbData.sourceType === 'slack') {
          return kbData.integrationConnected === true;
        } else if (kbData.sourceType === 'notes') {
          return kbData.files.length > 0;
        }
        return true;
      case 4:
        return true;
      default:
        return false;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate('/kbmanager')}
            className="flex items-center space-x-2 text-gray-600 hover:text-gray-900"
          >
            <FiArrowLeft className="w-5 h-5" />
            <span>Back to Knowledge Bases</span>
          </button>
          
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-500">
              Step {step} of 4
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            {[1, 2, 3, 4].map((stepNum) => (
              <div
                key={stepNum}
                className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                  stepNum <= step
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {stepNum}
              </div>
            ))}
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-xl shadow-sm p-8 mb-8">
          {renderStepContent()}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>

          <div className="flex space-x-3">
            {step < 4 ? (
              <button
                onClick={() => setStep(step + 1)}
                disabled={!canProceed()}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            ) : (
              <button
                onClick={handleCreateKB}
                disabled={!canProceed() || isCreating}
                className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreating ? 'Creating...' : 'Create Knowledge Base'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
} 