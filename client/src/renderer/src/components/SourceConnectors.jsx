import { useState } from 'react';
import PropTypes from 'prop-types';
import { 
  FiMail, 
  FiMessageSquare, 
  FiFileText, 
  FiUpload,
  FiCheck,
  FiExternalLink
} from 'react-icons/fi';

export default function SourceConnectors({ sourceType, onContentAdded }) {
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);

  const handleEmailConnect = () => {
    setConnecting(true);
    // Simulate connection process
    setTimeout(() => {
      setConnecting(false);
      setConnected(true);
      onContentAdded({ type: 'email', connected: true });
    }, 2000);
  };

  const handleSlackConnect = () => {
    setConnecting(true);
    // Simulate connection process
    setTimeout(() => {
      setConnecting(false);
      setConnected(true);
      onContentAdded({ type: 'slack', connected: true });
    }, 2000);
  };

  const handleNotesUpload = (files) => {
    // Handle notes file upload
    const validFiles = Array.from(files).filter(file => 
      file.type.includes('text') || 
      file.name.endsWith('.md') || 
      file.name.endsWith('.txt') ||
      file.name.endsWith('.docx')
    );
    
    if (validFiles.length > 0) {
      onContentAdded({ type: 'notes', files: validFiles });
    }
  };

  const renderEmailConnector = () => (
    <div className="space-y-4">
      <div className="flex items-center space-x-3 mb-4">
        <div className="p-3 bg-blue-100 rounded-lg">
          <FiMail className="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h3 className="font-medium text-gray-900">Connect Email Account</h3>
          <p className="text-sm text-gray-600">
            Import conversations and knowledge from your email
          </p>
        </div>
      </div>

      {!connected ? (
        <div className="space-y-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">Supported Email Providers</h4>
            <div className="grid grid-cols-2 gap-3">
              {['Gmail', 'Outlook', 'Apple Mail', 'Yahoo Mail'].map((provider) => (
                <div key={provider} className="flex items-center space-x-2 p-2 bg-white rounded border">
                  <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-blue-600 rounded text-white text-xs flex items-center justify-center">
                    {provider[0]}
                  </div>
                  <span className="text-sm text-gray-700">{provider}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={handleEmailConnect}
            disabled={connecting}
            className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {connecting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Connecting...</span>
              </>
            ) : (
              <>
                <FiExternalLink className="w-4 h-4" />
                <span>Connect Email Account</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <FiCheck className="w-5 h-5 text-green-600" />
            <span className="font-medium text-green-900">Email Connected Successfully</span>
          </div>
          <p className="text-sm text-green-700 mt-1">
            Your email account is now connected and ready to import conversations.
          </p>
        </div>
      )}
    </div>
  );

  const renderSlackConnector = () => (
    <div className="space-y-4">
      <div className="flex items-center space-x-3 mb-4">
        <div className="p-3 bg-purple-100 rounded-lg">
          <FiMessageSquare className="w-6 h-6 text-purple-600" />
        </div>
        <div>
          <h3 className="font-medium text-gray-900">Connect Slack Workspace</h3>
          <p className="text-sm text-gray-600">
            Import messages, channels, and threads from Slack
          </p>
        </div>
      </div>

      {!connected ? (
        <div className="space-y-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">What will be imported:</h4>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• Public channel messages</li>
              <li>• Direct messages (with permission)</li>
              <li>• Threaded conversations</li>
              <li>• Shared files and documents</li>
            </ul>
          </div>

          <button
            onClick={handleSlackConnect}
            disabled={connecting}
            className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
          >
            {connecting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Connecting...</span>
              </>
            ) : (
              <>
                <FiExternalLink className="w-4 h-4" />
                <span>Connect to Slack</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <FiCheck className="w-5 h-5 text-green-600" />
            <span className="font-medium text-green-900">Slack Connected Successfully</span>
          </div>
          <p className="text-sm text-green-700 mt-1">
            Your Slack workspace is now connected and ready to import messages.
          </p>
        </div>
      )}
    </div>
  );

  const renderNotesUploader = () => (
    <div className="space-y-4">
      <div className="flex items-center space-x-3 mb-4">
        <div className="p-3 bg-green-100 rounded-lg">
          <FiFileText className="w-6 h-6 text-green-600" />
        </div>
        <div>
          <h3 className="font-medium text-gray-900">Upload Meeting Notes</h3>
          <p className="text-sm text-gray-600">
            Upload structured notes, minutes, and documentation
          </p>
        </div>
      </div>

      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
        <div className="text-center">
          <FiUpload className="w-8 h-8 text-gray-400 mx-auto mb-3" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-gray-700">
              Drop notes files here or click to browse
            </p>
            <p className="text-xs text-gray-500">
              Supports: TXT, MD, DOCX, PDF
            </p>
          </div>
          <input
            type="file"
            multiple
            accept=".txt,.md,.docx,.pdf"
            onChange={(e) => handleNotesUpload(e.target.files)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      </div>

      <div className="bg-blue-50 rounded-lg p-3">
        <p className="text-sm text-blue-700">
          <strong>Tip:</strong> For best results, ensure your notes are well-structured with clear headings and bullet points.
        </p>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (sourceType) {
      case 'email':
        return renderEmailConnector();
      case 'slack':
        return renderSlackConnector();
      case 'notes':
        return renderNotesUploader();
      default:
        return (
          <div className="text-center py-8">
            <p className="text-gray-500">Select a content source to continue</p>
          </div>
        );
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      {renderContent()}
    </div>
  );
}

SourceConnectors.propTypes = {
  sourceType: PropTypes.string.isRequired,
  onContentAdded: PropTypes.func.isRequired
}; 