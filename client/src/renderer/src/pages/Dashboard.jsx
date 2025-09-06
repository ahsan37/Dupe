import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useUserProfile } from '../hooks/useUserProfile'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useConnections } from '../hooks/useConnections'
import { FiUser, FiEdit3, FiSave, FiX, FiUsers, FiFolder, FiPlus, FiExternalLink } from 'react-icons/fi'
import SpacesPanel from '../components/SpacesPanel'
import ShareDupeModal from '../components/ShareDupeModal'

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { profile } = useUserProfile()
  const { myKBs } = useKnowledgeBases()
  const { acceptedConnections } = useConnections()

  const [isUpdating, setIsUpdating] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [isEditingLink, setIsEditingLink] = useState(false)
  const [linkText, setLinkText] = useState('')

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


  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-light text-stone-900 tracking-tight">My Dupe</h1>
            <p className="text-stone-600 mt-1">the building blocks of your Dupe</p>
          </div>
          <button
            onClick={() => navigate('/create-kb')}
            className="px-4 py-2 bg-stone-800 text-stone-50 font-medium text-sm rounded-lg hover:bg-stone-900 transition-colors flex items-center gap-2"
          >
            <FiPlus size={16} />
            Create Knowledge Base
          </button>
        </div>

        {/* Main Content Container */}
        <div className="flex gap-12">
          {/* Profile Card */}
          <div className="mt-12 mb-8 max-w-sm">
            <div className="bg-stone-50 border border-stone-800 rounded-lg p-6" style={{ borderWidth: '1px' }}>
              {/* Profile Picture */}
              <div className="flex flex-col items-center mb-6">
                <div
                  className="w-24 h-24 rounded-full overflow-hidden border-3 shadow-xl flex items-center justify-center mb-4"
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
                      <FiUser size={36} className="text-stone-400" />
                    </div>
                  )}
                </div>

                {/* Name */}
                <h2 className="text-2xl font-semibold text-stone-900 mb-2">{getFirstName()} Dupe</h2>
                
                {/* Share Description */}
                <p className="text-sm text-stone-600 leading-relaxed text-center mb-3 max-w-xs">
                  Share your Dupe through a public link so others can ask questions about your knowledge.
                </p>
              </div>

              {/* Share Button and Link */}
              <div className="mb-6">
                <div className="flex border border-stone-800 rounded-xl overflow-hidden shadow-sm">
                  {/* Share Button */}
                  <button
                    onClick={() => setShowShareModal(true)}
                    className="px-5 py-3 bg-stone-800 text-white font-medium text-sm hover:bg-stone-900 transition-colors flex items-center gap-2"
                  >
                    <FiExternalLink size={14} />
                    Share
                  </button>

                  {/* Divider */}
                  <div className="w-px bg-stone-300"></div>

                  {/* Link Section */}
                  <div className="flex-1 px-4 py-3 bg-white">
                    {isEditingLink ? (
                      <div className="flex items-center space-x-2">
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
                            className="flex items-center px-2 py-1 bg-stone-800 hover:bg-stone-900 text-white rounded transition-colors disabled:opacity-50"
                          >
                            <FiSave size={10} />
                          </button>
                          <button
                            onClick={handleLinkCancel}
                            disabled={isUpdating}
                            className="flex items-center px-2 py-1 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded transition-colors disabled:opacity-50"
                          >
                            <FiX size={10} />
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
                          <span className="text-stone-600 font-medium">{linkText}</span>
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

              {/* Metrics - Horizontal Layout */}
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-stone-50/50 rounded-lg">
                  <div className="text-2xl font-bold text-stone-900 mb-1">{myKBs.length}</div>
                  <div className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                    Spaces
                  </div>
                </div>

                <div className="text-center p-3 bg-stone-50/50 rounded-lg">
                  <div className="text-2xl font-bold text-stone-900 mb-1">
                    {acceptedConnections.length}
                  </div>
                  <div className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                    Connections
                  </div>
                </div>
              </div>
            </div>
          </div>



          {/* Knowledge Base Management Section */}
          <div className="flex-1 mt-12 ml-8">
            <SpacesPanel />
          </div>
        </div>
      </div>
      <ShareDupeModal isOpen={showShareModal} onClose={() => setShowShareModal(false)} />
    </div>
  )
}
