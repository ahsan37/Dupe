import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useUserProfile } from '../hooks/useUserProfile'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useConnections } from '../hooks/useConnections'
import { FiUser, FiEdit3, FiSave, FiX, FiPlus } from 'react-icons/fi'
import EditableListPanel from '../components/EditableListPanel'
import PrivacySettingsPanel from '../components/PrivacySettingsPanel'
import SpacesPanel from '../components/SpacesPanel'
import ShareDupeModal from '../components/ShareDupeModal'

export default function Dashboard() {
  const { user } = useAuth()
  const { profile } = useUserProfile()
  const { myKBs } = useKnowledgeBases()
  const { acceptedConnections } = useConnections()
  
  const [isUpdating, setIsUpdating] = useState(false)
  const [activeTab, setActiveTab] = useState('Knowledge Bases')
  const [showShareModal, setShowShareModal] = useState(false)
  const [isEditingLink, setIsEditingLink] = useState(false)
  const [linkText, setLinkText] = useState('')
  
  const bioText = 'Share your Dupe through a public link so others can ask questions about your knowledge.'

  useEffect(() => {
    if (user?.user_metadata?.display_name) {
      const displayName = user.user_metadata.display_name.trim()
      if (displayName) {
        const firstName = displayName.split(' ')[0]
        setLinkText((firstName || 'User').toLowerCase())
      }
    } else if (user?.email) {
      const firstName = user.email.split('@')[0] || 'User'
      setLinkText(firstName.toLowerCase())
    } else {
      setLinkText('user')
    }
  }, [user?.user_metadata?.display_name, user?.email])


  const handleLinkSave = async () => {
    setIsUpdating(true)
    try {
      // TODO: Save the custom link when backend supports it
      setIsEditingLink(false)
    } catch (err) {
      console.error('Failed to update link:', err)
    } finally {
      setIsUpdating(false)
    }
  }

  const handleLinkCancel = () => {
    setLinkText(getFirstName().toLowerCase())
    setIsEditingLink(false)
  }

  const handleLinkClick = () => {
    if (!isEditingLink) {
      setShowShareModal(true)
    }
  }

  const getFirstName = () => {
    if (user?.user_metadata?.display_name) {
      const displayName = user.user_metadata.display_name.trim()
      if (displayName) {
        const firstName = displayName.split(' ')[0]
        return firstName || 'User'
      }
    }
    if (user?.email) {
      return user.email.split('@')[0] || 'User'
    }
    return 'User'
  }

  // Deprecated: list-based privacy items replaced by dedicated panel

  // Calculate total items across all knowledge bases
  const totalItems = myKBs.reduce((sum, kb) => sum + (kb.documentCount || 0), 0)

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-light text-stone-900 tracking-tight">My Dupe</h1>
            <p className="text-stone-600 mt-1">the building blocks of your Dupe</p>
          </div>
          <button
            onClick={() => {
              // TODO: Add content functionality will be implemented later
            }}
            className="flex items-center space-x-3 px-4 py-2.5 border border-stone-800 text-stone-800 hover:bg-stone-50 font-medium text-sm rounded-lg transition-colors"
          >
            <div className="w-4 h-4 rounded-full bg-stone-800 text-white flex items-center justify-center">
              <FiPlus size={10} />
            </div>
            <span>Add Content to Dupe</span>
          </button>
        </div>

        {/* Main Content Container */}
        <div className="flex gap-12">
          {/* Profile Card */}
          <div className="mt-12 mb-8 max-w-sm">
            {/* Profile Picture */}
            <div className="mb-4">
              <div 
                className="w-20 h-20 rounded-full overflow-hidden border-2 shadow-lg flex items-center justify-center"
                style={{
                  borderColor: '#62add1',
                  backgroundColor: profile?.avatar_url ? 'transparent' : '#f5f5f4'
                }}
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-stone-100">
                    <FiUser size={32} className="text-stone-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Name */}
            <div className="mb-4">
              <h2 className="text-2xl font-medium text-stone-900">
                Dupe {getFirstName()}
              </h2>
            </div>

            {/* Description */}
            <div className="mb-4 max-w-xs">
              <p className="text-stone-700 text-sm leading-relaxed mb-2">
                {bioText}
              </p>
            </div>

            {/* Share Button and Link */}
            <div className="mb-6">
              <div className="flex border border-stone-800 rounded-lg overflow-hidden max-w-xs">
                {/* Share Button */}
                <button
                  onClick={() => setShowShareModal(true)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white font-medium text-sm transition-colors"
                  style={{ borderWidth: '0px' }}
                >
                  Share
                </button>
                
                {/* Divider */}
                <div className="w-px bg-stone-800"></div>
                
                {/* Link Section */}
                <div className="flex-1 px-3 py-2 bg-white">
                  {isEditingLink ? (
                    <div className="flex items-center space-x-1">
                      <span className="text-stone-400 text-xs">askdupe.com/</span>
                      <input
                        value={linkText}
                        onChange={(e) => setLinkText(e.target.value)}
                        className="text-stone-600 text-xs bg-transparent border-b border-stone-300 focus:border-stone-800 focus:outline-none transition-all min-w-0 flex-1"
                        placeholder="username"
                      />
                      <div className="flex space-x-1">
                        <button
                          onClick={handleLinkSave}
                          disabled={isUpdating}
                          className="flex items-center px-1 py-0.5 bg-stone-800 hover:bg-stone-900 text-white rounded transition-colors disabled:opacity-50"
                        >
                          <FiSave size={8} />
                        </button>
                        <button
                          onClick={handleLinkCancel}
                          disabled={isUpdating}
                          className="flex items-center px-1 py-0.5 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded transition-colors disabled:opacity-50"
                        >
                          <FiX size={8} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between group">
                      <p 
                        className="text-sm cursor-pointer hover:text-stone-800 transition-colors"
                        onClick={handleLinkClick}
                      >
                        <span className="text-stone-400">askdupe.com/</span>
                        <span className="text-stone-600">{linkText}</span>
                      </p>
                      <button
                        onClick={() => setIsEditingLink(true)}
                        className="text-stone-500 hover:text-stone-700 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <FiEdit3 size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Metrics */}
            <div className="space-y-4 max-w-xs">
              <div>
                <div className="text-lg font-bold text-stone-900 mb-1">
                  {myKBs.length}
                </div>
                <div className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                  Knowledge Bases
                </div>
              </div>
              
              <div className="border-t border-dashed border-stone-800 my-4"></div>
              
              <div>
                <div className="text-lg font-bold text-stone-900 mb-1">
                  {totalItems}
                </div>
                <div className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                  Questions Answered
                </div>
              </div>
              
              <div className="border-t border-dashed border-stone-800 my-4"></div>
              
              <div>
                <div className="text-lg font-bold text-stone-900 mb-1">
                  {acceptedConnections.length}
                </div>
                <div className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                  Connections
                </div>
              </div>
            </div>
          </div>

          {/* Tabbed Section */}
          <div className="flex-1 mt-12 ml-8">
            {/* Tab Navigation */}
            <div className="flex space-x-6 mb-6">
              {['Knowledge Bases', 'Privacy Settings'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    activeTab === tab
                      ? 'bg-stone-800 text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Content Area */}
            <div className={`w-full h-96 ${
              activeTab === 'Knowledge Bases' || activeTab === 'Privacy Settings'
                ? '' 
                : 'bg-white border-2 border-stone-800 rounded-lg p-6'
            }`}>
              {activeTab === 'Knowledge Bases' ? (
                <SpacesPanel />
              ) : activeTab === 'Privacy Settings' ? (
                <PrivacySettingsPanel
                  title="Privacy Settings"
                  description="Set privacy guidelines and preferences for how your Dupe should handle confidential information in conversations."
                />
              ) : (
                <div className="text-center text-stone-500 mt-20">
                  <h3 className="text-lg font-medium mb-2">{activeTab}</h3>
                  <p className="text-sm">Content coming soon...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <ShareDupeModal isOpen={showShareModal} onClose={() => setShowShareModal(false)} />
    </div>
  )
} 