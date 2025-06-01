import { useAuth } from '../hooks/useAuth'
import { useNavigate, useLocation } from 'react-router-dom'
import { FiSearch, FiDatabase, FiLogOut } from 'react-icons/fi'
import PropTypes from 'prop-types'
import { supabase } from '../supabaseClient'

export default function Layout({ children }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const navigationItems = [
    {
      name: 'Search',
      href: '/search',
      icon: FiSearch,
      current: location.pathname === '/search'
    },
    {
      name: 'Manage KBs',
      href: '/kbmanager',
      icon: FiDatabase,
      current: location.pathname === '/kbmanager'
    }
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
    <div className="min-h-screen flex">
      {/* Minimal Sidebar - Fixed position */}
      <div className="fixed left-0 top-0 h-full z-50 group">
        <div className="h-full w-16 hover:w-64 bg-white border-r border-slate-100 shadow-sm transition-all duration-300 ease-out flex flex-col">
          {/* Logo section */}
          <div className="p-4 border-b border-slate-100">
            <div className="flex items-center space-x-3">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">D</span>
              </div>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden whitespace-nowrap">
                <h1 className="font-medium text-lg text-slate-800 tracking-tight">Dupe</h1>
                <p className="text-xs text-slate-500 font-light">Knowledge Search</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-3 space-y-2">
            {navigationItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.name}
                  onClick={() => navigate(item.href)}
                  className={`w-full flex items-center space-x-3 px-3 py-3 rounded-lg text-left transition-all duration-200 group/item ${
                    item.current
                      ? 'bg-gradient-to-r from-blue-500/10 to-cyan-400/10 text-blue-600'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                  title={item.name}
                >
                  <Icon
                    size={18}
                    className={`flex-shrink-0 ${item.current ? 'text-blue-600' : 'text-slate-400'}`}
                  />
                  <span className="font-light text-base opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden whitespace-nowrap">
                    {item.name}
                  </span>
                </button>
              )
            })}
          </nav>

          {/* User section */}
          <div className="p-3 border-t border-slate-100">
            <div className="flex items-center space-x-3 mb-3">
              <div className="h-8 w-8 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 flex items-center justify-center flex-shrink-0">
                <span className="text-white text-xs font-medium">
                  {user?.email?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden">
                <p className="font-light text-slate-900 truncate text-sm">{user?.email}</p>
                <p className="text-xs text-slate-500 font-light">Account</p>
              </div>
            </div>

            <button
              onClick={handleSignOut}
              className="w-full flex items-center space-x-3 px-3 py-3 rounded-lg text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all duration-200"
              title="Sign out"
            >
              <FiLogOut size={18} className="text-slate-400 flex-shrink-0" />
              <span className="font-light text-base opacity-0 group-hover:opacity-100 transition-opacity duration-300 overflow-hidden whitespace-nowrap">
                Sign out
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="ml-16 flex-1 min-h-screen bg-white">{children}</div>
    </div>
  )
}

Layout.propTypes = {
  children: PropTypes.node.isRequired
}
