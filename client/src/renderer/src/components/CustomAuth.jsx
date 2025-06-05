import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { FiMail, FiLock, FiUser, FiEye, FiEyeOff, FiCheck } from 'react-icons/fi'
import FingerprintScanner from './FingerprintScanner'

export default function CustomAuth() {
  const [isSignUp, setIsSignUp] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [forceHovered, setForceHovered] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    displayName: ''
  })
  const animationTimeoutRef = useRef(null)

  // Auth state listener to handle dupe creation after email confirmation
  useEffect(() => {
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        // Small delay to ensure auth context is fully established
        setTimeout(async () => {
          await ensureDupeExists(session.user, null, true) // Skip RLS check
        }, 500)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  // Trigger to run fingerprint scanning animation and keep it scanned if there is anything in the password field
  useEffect(() => {
    // Clear any existing timeout
    if (animationTimeoutRef.current) {
      clearTimeout(animationTimeoutRef.current)
    }

    if (formData.password.length > 0 && !loading) {
      setForceHovered(true)
    } else {
      setForceHovered(false)
    }

    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current)
      }
    }
  }, [formData.password, loading])

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
    // Clear messages when user starts typing
    if (error) setError('')
    if (success) setSuccess('')
  }

  const validateForm = () => {
    if (!formData.email.trim()) {
      setError('Email is required')
      return false
    }
    if (!formData.password.trim()) {
      setError('Password is required')
      return false
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters')
      return false
    }
    if (isSignUp && !formData.displayName.trim()) {
      setError('Full name is required')
      return false
    }
    return true
  }

  const ensureDupeExists = async (user, displayName = null, skipRLSCheck = false) => {
    try {
      if (!skipRLSCheck) {
        // Try to check if user already has a dupe (only when not skipping)
        const { data: existingDupe, error: checkError } = await supabase
          .from('dupes')
          .select('id')
          .eq('user_id', user.id)
          .single()

        if (checkError) {
          if (checkError.code === 'PGRST116') {
            // No dupe found, create one
          } else if (checkError.status === 406) {
            // RLS error - auth context not ready, wait and retry with direct function call
            console.log('Auth context not ready, creating dupe directly...')
          } else {
            console.error('Error checking for existing dupe:', checkError)
            return
          }
        } else if (existingDupe) {
          console.log('✅ User already has a dupe:', existingDupe.id)
          return
        }
      }

      // Create dupe using the function (it has its own duplicate check)
      let dupeName = 'My Dupe' // fallback

      if (displayName) {
        // Use provided display name (from signup)
        const fullName = displayName.trim()
        const firstName = fullName.split(' ')[0] || fullName || 'My'
        dupeName = `${firstName} Dupe`
      } else if (user.user_metadata?.display_name) {
        // Use display name from user metadata
        const fullName = user.user_metadata.display_name.trim()
        const firstName = fullName.split(' ')[0] || fullName || 'My'
        dupeName = `${firstName} Dupe`
      }

      const { data: dupeData, error: dupeError } = await supabase.rpc('create_dupe', {
        p_display_name: dupeName
      })

      if (dupeError) {
        if (dupeError.message?.includes('dupe_already_exists')) {
          console.log('✅ User already has a dupe (from function check)')
        } else {
          console.error('Error creating dupe:', dupeError)
        }
      } else {
        console.log('✅ Dupe created successfully:', dupeData)
      }
    } catch (err) {
      console.error('Error in ensureDupeExists:', err)
    }
  }

  const handleAuth = async (e) => {
    e.preventDefault()

    if (!validateForm()) return

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      if (isSignUp) {
        // Set flag to indicate this is a new signup
        localStorage.setItem('dupe_new_signup', 'true')
        
        // Sign up with display name in metadata
        const { data, error } = await supabase.auth.signUp({
          email: formData.email.trim(),
          password: formData.password,
          options: {
            emailRedirectTo: undefined, // Disable email confirmation redirect
            data: {
              display_name: formData.displayName.trim(),
              avatar_url: '', // You can set this later via updateUser
              preferences: {
                theme: 'light',
                notifications: true
              }
            }
          }
        })

        if (error) throw error

        // With email confirmation disabled, user should be immediately signed in
        if (data.user && data.session) {
          console.log('✅ User signed up and logged in immediately:', data.user)
          setSuccess('Account created successfully! Redirecting to your welcome page...')
          // The auth state change will handle navigation
        } else if (data.user && !data.session) {
          // This should not happen with confirmation disabled, but handle gracefully
          setSuccess('Account created! Please check your email for a confirmation link.')
        }
      } else {
        // Regular login - don't set the signup flag
        // Sign in
        const { data, error } = await supabase.auth.signInWithPassword({
          email: formData.email.trim(),
          password: formData.password
        })

        if (error) throw error

        console.log('✅ User signed in:', data.user)
        setSuccess('Authentication successful! Redirecting...')
      }
    } catch (err) {
      console.error('Auth error:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleScanComplete = () => {
    // Animation completed - this is now just for the hover-like behavior
    // No need to do anything special here since it's a one-time animation
  }

  const toggleMode = () => {
    setIsSignUp(!isSignUp)
    setError('')
    setSuccess('')
    setFormData({ email: '', password: '', displayName: '' })
    setForceHovered(false) // Reset hover state when switching modes
    
    // Clear any pending animation timeout
    if (animationTimeoutRef.current) {
      clearTimeout(animationTimeoutRef.current)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-4">
            <FingerprintScanner 
              forceHovered={forceHovered} 
              isScanning={false}
              onScanComplete={handleScanComplete}
            />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="text-gray-600">
            {isSignUp ? 'Sign up to get started with Dupe' : 'Sign in to your Dupe account'}
          </p>
        </div>

        {/* Auth Tabs */}
        <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
          <button
            type="button"
            onClick={() => setIsSignUp(false)}
            className={`flex-1 py-2 px-4 text-sm font-medium rounded-lg transition-all duration-200 ${
              !isSignUp ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setIsSignUp(true)}
            className={`flex-1 py-2 px-4 text-sm font-medium rounded-lg transition-all duration-200 ${
              isSignUp ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-5">
          {/* Display Name - Only for Sign Up */}
          {isSignUp && (
            <div>
              <label htmlFor="displayName" className="block text-sm font-medium text-gray-700 mb-2">
                Full Name
              </label>
              <div className="relative">
                <FiUser
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                  size={18}
                />
                <input
                  id="displayName"
                  name="displayName"
                  type="text"
                  value={formData.displayName}
                  onChange={handleInputChange}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                  placeholder="Enter your full name"
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Email Address
            </label>
            <div className="relative">
              <FiMail
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="Enter your email"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <div className="relative">
              <FiLock
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={handleInputChange}
                className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
              </button>
            </div>
            {isSignUp && (
              <p className="text-xs text-gray-500 mt-1">Password must be at least 6 characters</p>
            )}
          </div>

          {/* Success Message */}
          {success && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
              <div className="flex items-center">
                <FiCheck className="w-5 h-5 text-green-600 mr-2" />
                <p className="text-green-700 text-sm">{success}</p>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-500 to-cyan-400 text-white py-3 px-6 rounded-xl font-medium hover:from-blue-600 hover:to-cyan-500 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]"
          >
            {loading ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                {isSignUp ? 'Creating Account...' : 'Signing In...'}
              </div>
            ) : isSignUp ? (
              'Create Account'
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              onClick={toggleMode}
              className="text-blue-600 hover:text-blue-700 font-medium transition-colors"
            >
              {isSignUp ? 'Sign in here' : 'Sign up here'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
