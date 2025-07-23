import { useState, useRef, useEffect } from 'react'
import {
  FiUser,
  FiCamera,
  FiEdit3,
  FiSave,
  FiX,
  FiMail,
  FiCalendar,
  FiSettings,
  FiTrash2,
  FiMessageSquare,
  FiShare2
} from 'react-icons/fi'
import { useUserProfile } from '../hooks/useUserProfile'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import ShareDupeModal from '../components/ShareDupeModal'

export default function UserProfile() {
  const { user } = useAuth() // Auth info (email, real name, etc.)
  const { profile, loading, error, uploadAvatar, deleteAvatar } = useUserProfile()
  const [isEditing, setIsEditing] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [formData, setFormData] = useState({
    real_name: '', // User's actual name from auth
    bio: ''
  })
  const fileInputRef = useRef(null)
  const navigate = useNavigate()

  // Initialize form data when user/profile loads
  useEffect(() => {
    if (user) {
      setFormData({
        real_name: user.user_metadata?.display_name || '',
        bio: profile?.bio || ''
      })
    }
  }, [user, profile])

  const handleSave = async () => {
    try {
      setUpdating(true)

      // Update the user's real name in auth metadata
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          display_name: formData.real_name.trim()
        }
      })

      if (authError) throw authError

      // Update bio in profile (if you have a bio field)
      // await updateProfile({ bio: formData.bio })

      setIsEditing(false)
    } catch (err) {
      console.error('Failed to update profile:', err)
      alert('Failed to update profile. Please try again.')
    } finally {
      setUpdating(false)
    }
  }

  const handleCancel = () => {
    if (user) {
      setFormData({
        real_name: user.user_metadata?.display_name || '',
        bio: profile?.bio || ''
      })
    }
    setIsEditing(false)
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setUploading(true)
      await uploadAvatar(file)
    } catch (err) {
      console.error('Failed to upload avatar:', err)
      alert(err.message || 'Failed to upload avatar. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteAvatar = async () => {
    if (!confirm('Are you sure you want to remove your profile photo?')) return

    try {
      setUploading(true)
      await deleteAvatar()
    } catch (err) {
      console.error('Failed to delete avatar:', err)
      alert(err.message || 'Failed to delete avatar. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-stone-300 border-t-sky-400 rounded-full animate-spin"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen p-6">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md mx-auto">
          <div className="text-center">
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mx-auto mb-3">
              <FiX className="text-red-600" size={20} />
            </div>
            <h3 className="text-lg font-medium text-red-900 mb-1">Error Loading Profile</h3>
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-6 bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl">
          <div className="p-5 border-b border-stone-200/50">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-medium text-stone-900">Profile Settings</h1>
                <p className="text-stone-600 text-sm">Manage your account and preferences</p>
              </div>

              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors font-medium text-sm"
                >
                  <FiEdit3 size={14} />
                  Edit Profile
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={updating}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
                  >
                    <FiSave size={14} />
                    {updating ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    onClick={handleCancel}
                    disabled={updating}
                    className="flex items-center gap-2 px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
                  >
                    <FiX size={14} />
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Profile Avatar Section */}
          <div className="p-5">
            <div className="flex items-center gap-5">
              <div className="relative">
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-stone-100 border border-stone-200">
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <FiUser size={24} className="text-stone-400" />
                    </div>
                  )}
                </div>

                {/* Upload button */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="absolute -bottom-1 -right-1 w-7 h-7 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Upload avatar"
                >
                  <FiCamera size={12} />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>

              <div className="flex-1">
                <h2 className="text-lg font-medium text-stone-900 mb-1">
                  {user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User'}
                </h2>
                <div className="flex items-center gap-2 text-stone-600 mb-1 text-sm">
                  <FiMail size={14} />
                  <span>{user?.email}</span>
                </div>
                {user?.created_at && (
                  <div className="flex items-center gap-2 text-stone-500 text-xs">
                    <FiCalendar size={12} />
                    <span>Member since {new Date(user.created_at).toLocaleDateString()}</span>
                  </div>
                )}

                {/* Avatar actions */}
                <div className="flex items-center gap-4 mt-3">
                  {uploading && (
                    <div className="flex items-center gap-2 text-stone-600 text-xs">
                      <div className="w-3 h-3 border-2 border-stone-300 border-t-stone-800 rounded-full animate-spin"></div>
                      Uploading...
                    </div>
                  )}
                  {profile?.avatar_url && !uploading && (
                    <button
                      onClick={handleDeleteAvatar}
                      className="flex items-center gap-2 text-red-500 hover:text-red-600 text-xs transition-colors"
                    >
                      <FiTrash2 size={12} />
                      Remove photo
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Profile Information - Left Column */}
          <div className="lg:col-span-2">
            <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-5">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-7 h-7 bg-stone-800 rounded-lg flex items-center justify-center">
                  <FiUser className="text-white" size={14} />
                </div>
                <h3 className="text-base font-medium text-stone-900">Personal Information</h3>
              </div>

              <div className="space-y-5">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-2">Full Name</label>
                  {isEditing ? (
                    <input
                      type="text"
                      name="real_name"
                      value={formData.real_name}
                      onChange={(e) => setFormData({ ...formData, real_name: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-stone-800 focus:border-stone-800 transition-all text-stone-900 placeholder-stone-400 text-sm"
                      placeholder="Enter your full name"
                    />
                  ) : (
                    <div className="px-3 py-2 bg-stone-50/80 rounded-lg border border-stone-200/50">
                      <p className="text-stone-900 text-sm">
                        {user?.user_metadata?.display_name || (
                          <span className="text-stone-400 italic">Not set</span>
                        )}
                      </p>
                    </div>
                  )}
                </div>

                {/* Bio */}
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-2">Bio</label>
                  {isEditing ? (
                    <textarea
                      name="bio"
                      value={formData.bio}
                      onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-stone-800 focus:border-stone-800 transition-all text-stone-900 placeholder-stone-400 resize-none text-sm"
                      placeholder="Tell us about yourself..."
                    />
                  ) : (
                    <div className="px-3 py-2 bg-stone-50/80 rounded-lg border border-stone-200/50 min-h-[70px]">
                      <p className="text-stone-900 text-sm">
                        {profile?.bio || (
                          <span className="text-stone-400 italic">No bio added yet</span>
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Account & Dupe Info */}
          <div className="space-y-5">
            {/* Dupe Information */}
            {profile && (
              <div className="bg-sky-50/80 backdrop-blur border border-sky-200/60 rounded-xl p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-7 h-7 bg-sky-400 rounded-lg flex items-center justify-center">
                    <span className="text-white font-bold text-xs">D</span>
                  </div>
                  <h3 className="text-base font-medium text-stone-900">Your AI Dupe</h3>
                </div>

                <div className="space-y-3">
                  <div className="pb-3 border-b border-sky-200/50">
                    <p className="text-xs font-medium text-sky-700 uppercase tracking-wider mb-1">
                      Dupe Name
                    </p>
                    <p className="text-sm text-stone-700">{profile.display_name}</p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-sky-700 uppercase tracking-wider mb-1">
                      Created
                    </p>
                    <p className="text-sm text-stone-700">
                      {new Date(profile.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-sky-200/50">
                  <p className="text-xs text-sky-700 leading-relaxed mb-3">
                    Your AI duplicate helps you search and organize your knowledge bases with
                    intelligent understanding.
                  </p>
                  
                  <button
                    onClick={() => setShowShareModal(true)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-sky-400 hover:bg-sky-500 text-white rounded-lg transition-colors text-sm font-medium"
                  >
                    <FiShare2 size={14} />
                    Share Your Dupe
                  </button>
                </div>
              </div>
            )}

            {/* Integrations Card */}
            <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-7 h-7 bg-stone-800 rounded-lg flex items-center justify-center">
                  <FiSettings className="text-white" size={14} />
                </div>
                <h3 className="text-base font-medium text-stone-900">Integrations</h3>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-stone-600">
                  Connect your tools to automatically import knowledge from Slack, email, and
                  meeting notes.
                </p>

                <div className="grid grid-cols-3 gap-2">
                  <div className="text-center p-2 bg-stone-50/80 rounded-lg border border-stone-200/50">
                    <FiMessageSquare className="w-4 h-4 text-stone-600 mx-auto mb-1" />
                    <div className="text-xs text-stone-600">Slack</div>
                  </div>
                  <div className="text-center p-2 bg-stone-50/80 rounded-lg border border-stone-200/50">
                    <FiMail className="w-4 h-4 text-stone-600 mx-auto mb-1" />
                    <div className="text-xs text-stone-600">Email</div>
                  </div>
                  <div className="text-center p-2 bg-stone-50/80 rounded-lg border border-stone-200/50">
                    <FiCalendar className="w-4 h-4 text-stone-600 mx-auto mb-1" />
                    <div className="text-xs text-stone-600">Calendar</div>
                  </div>
                </div>

                <button
                  onClick={() => navigate('/integrations')}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors text-xs font-medium"
                >
                  <FiSettings size={12} />
                  Manage Integrations
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Share Modal */}
      <ShareDupeModal 
        isOpen={showShareModal} 
        onClose={() => setShowShareModal(false)} 
      />
    </div>
  )
}
