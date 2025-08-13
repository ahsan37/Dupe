import { useAuth } from '../hooks/useAuth'
import { useDupe } from '../hooks/useDupe'
import { useNavigate, useLocation } from 'react-router-dom'
import { FiMessageCircle, FiUsers, FiLogOut, FiTarget, FiBarChart, FiBell } from 'react-icons/fi'
import PropTypes from 'prop-types'
import { supabase } from '../supabaseClient'

export default function Layout({ children }) {
  const { user } = useAuth()
  const { dupe } = useDupe()
  const navigate = useNavigate()
  const location = useLocation()

  const navigationItems = [
    {
      name: 'Ask',
      href: '/ask',
      icon: FiMessageCircle,
      current: location.pathname === '/ask'
    },
    {
      name: 'Updates',
      href: '/updates',
      icon: FiBell,
      current: location.pathname === '/updates'
    },
    {
      name: 'Connections',
      href: '/connections',
      icon: FiUsers,
      current: location.pathname === '/connections'
    },
    // {
    //   name: 'Clustering',
    //   href: '/clustering',
    //   icon: FiTarget,
    //   current: location.pathname === '/clustering'
    // },
    // {
    //   name: 'Clustering Report',
    //   href: '/clustering-report',
    //   icon: FiBarChart,
    //   current: location.pathname === '/clustering-report'
    // }
  ]

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      // If session is missing, user is already signed out - no need to show error
      if (error.message?.includes('Auth session missing')) {
        console.log('Session already expired or missing - user is signed out')
      } else {
        console.error('Error signing out:', error)
      }
    }
    // Navigation will happen automatically via AuthProvider state change
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-b from-stone-800 to-stone-900">
      {/* Minimal Sidebar - Fixed position */}
      <div className="fixed left-0 top-0 h-full z-50 group">
        <div className="h-full w-16 hover:w-64 bg-gradient-to-b from-stone-800 to-stone-900 backdrop-blur-xl shadow-xl shadow-stone-900/25 transition-all duration-300 ease-out flex flex-col">
          {/* My Dupe section */}
          <div className="p-3 border-b border-stone-700/60">
            <button
              onClick={() => navigate('/kbmanager')}
              className={`w-full flex items-center justify-start space-x-3 px-3 py-3 rounded-xl transition-all duration-200 ${
                location.pathname === '/kbmanager'
                  ? 'text-white shadow-sm'
                  : 'text-stone-300 hover:bg-stone-700/60 hover:text-stone-100'
              }`}
              style={
                location.pathname === '/kbmanager'
                  ? { backgroundColor: 'rgba(98, 173, 209, 0.2)' }
                  : {}
              }
              title="My Dupe"
            >
              <div className="flex items-center justify-center w-6 h-6 flex-shrink-0">
                <div
                  className="w-6 h-6 rounded-full border-2 shadow-lg shadow-blue-400/50"
                  style={{
                    borderColor: '#62add1',
                    boxShadow: '0 0 8px rgba(98, 173, 209, 0.6)'
                  }}
                />
              </div>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden whitespace-nowrap">
                <h1 className="font-medium text-lg text-stone-100 tracking-tight">My Dupe</h1>
              </div>
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-3 space-y-2">
            {navigationItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.name}
                  onClick={() => navigate(item.href)}
                  className={`w-full flex items-center space-x-3 px-3 py-3 rounded-xl text-left transition-all duration-200 group/item ${
                    item.current
                      ? 'text-white shadow-sm'
                      : 'text-stone-300 hover:bg-stone-700/60 hover:text-stone-100'
                  }`}
                  style={item.current ? { backgroundColor: 'rgba(98, 173, 209, 0.2)' } : {}}
                  title={item.name}
                >
                  {typeof item.icon === 'function' && item.name === 'My Dupe' ? (
                    <item.icon />
                  ) : (
                    <Icon
                      size={18}
                      className={`flex-shrink-0 ${item.current ? 'text-white' : 'text-stone-400'}`}
                    />
                  )}
                  <span className="font-light text-base opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden whitespace-nowrap">
                    {item.name}
                  </span>
                </button>
              )
            })}
          </nav>

          {/* User section */}
          <div className="p-3 border-t border-stone-700/60">
            <button
              onClick={() => navigate('/profile')}
              className={`w-full flex items-center space-x-3 px-3 py-3 rounded-xl transition-all duration-200 ${
                location.pathname === '/profile'
                  ? 'text-white shadow-sm'
                  : 'text-stone-300 hover:bg-stone-700/60 hover:text-stone-100'
              }`}
              style={
                location.pathname === '/profile'
                  ? { backgroundColor: 'rgba(98, 173, 209, 0.2)' }
                  : {}
              }
              title="View Profile"
            >
              <div
                className="h-6 w-6 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-lg"
                style={{ backgroundColor: '#62add1' }}
              >
                {dupe?.avatar_url ? (
                  <img src={dupe.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-white text-xs font-medium">
                    {user?.email?.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <span className="font-light text-base opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden whitespace-nowrap">
                {user?.user_metadata?.display_name || user?.email}
              </span>
            </button>

            <button
              onClick={handleSignOut}
              className="w-full flex items-center space-x-3 px-3 py-3 rounded-xl text-stone-300 hover:bg-stone-700/60 hover:text-stone-100 transition-all duration-200"
              title="Sign out"
            >
              <FiLogOut size={18} className="text-stone-400 flex-shrink-0" />
              <span className="font-light text-base opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden whitespace-nowrap">
                Sign out
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main content area with dark background */}
      <div className="ml-16 flex-1 h-screen p-3">
        {/* Content container with warm background and curved border */}
        <div className="h-full bg-gradient-to-br from-amber-50/50 via-stone-50 to-yellow-50/40 rounded-2xl shadow-lg shadow-stone-900/20 overflow-auto scrollbar-hide">
          {children}
        </div>
      </div>
    </div>
  )
}

Layout.propTypes = {
  children: PropTypes.node.isRequired
}
