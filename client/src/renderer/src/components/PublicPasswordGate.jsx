import { useEffect, useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { FiArrowRight } from 'react-icons/fi'

export default function PublicPasswordGate({ displayName, userAvatarUrl, onSubmit, error }) {
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const passwordInputRef = useRef(null)

  // Debug logging
  console.log('PublicPasswordGate props:', { displayName, userAvatarUrl, error })

  useEffect(() => {
    if (passwordInputRef.current) {
      passwordInputRef.current.focus()
    }
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!password?.trim()) return
    setSubmitting(true)
    if (onSubmit) onSubmit(password)
  }

  useEffect(() => {
    if (error) {
      setSubmitting(false)
    }
  }, [error])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.75, ease: 'easeOut' }}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />

      {/* Modal Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ 
          duration: 0.2, 
          ease: [0.4, 0.0, 0.2, 1],
          type: 'tween'
        }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="bg-stone-800 backdrop-blur-2xl rounded-xl shadow-xl border border-stone-700/60">
          {/* Header */}
          <div className="px-6 py-4 border-b border-stone-700/50">
            <div className="flex items-center gap-3">
              <div 
                className="w-5 h-5 rounded-full bg-stone-700"
                style={{
                  border: '2px solid white',
                  boxShadow: '0 0 10px rgba(98, 173, 209, 0.6), 0 0 20px rgba(98, 173, 209, 0.4), 0 0 30px rgba(98, 173, 209, 0.2)',
                }}
              />
              <h2 className="text-xl font-light text-stone-100">
                Dupe
              </h2>
            </div>
          </div>

          {/* Content */}
          <div className="px-6 py-6">
            {/* User Avatar & Info */}
            <div className="text-center mb-6">
              {userAvatarUrl ? (
                <div className="flex justify-center mb-4">
                  <div 
                    className="w-16 h-16 rounded-full overflow-hidden border-2 shadow-lg"
                    style={{ borderColor: '#62add1' }}
                  >
                    <img
                      src={userAvatarUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex justify-center mb-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-stone-600 to-stone-800 rounded-full flex items-center justify-center border-2" style={{ borderColor: '#62add1' }}>
                    <span className="text-white font-semibold text-lg">
                      {displayName?.charAt(0)?.toUpperCase() || 'U'}
                    </span>
                  </div>
                </div>
              )}
              
              <h3 className="text-xl font-medium text-stone-100 mb-2">
                Ask <span style={{ color: '#62add1' }}>{displayName}</span>
              </h3>
      
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-stone-300 mb-2">
                  Password
                </label>
                <input
                  ref={passwordInputRef}
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 bg-stone-700/60 border border-stone-600/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400/30 focus:border-sky-400 transition-all duration-200 text-stone-100 placeholder-stone-400 text-sm"
                  placeholder="Enter password"
                  autoFocus
                />
              </div>

              {/* Error Message */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-lg p-3 text-sm"
                >
                  {error}
                </motion.div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting || !password.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                style={{
                  backgroundColor: '#62add1',
                  borderColor: '#62add1',
                  hover: {
                    backgroundColor: '#5a9bc4',
                    borderColor: '#5a9bc4',
                  },
                }}
              >
                {submitting ? (
                  <>
                    <div 
                      className="w-4 h-4 border-2 rounded-full animate-spin"
                      style={{ 
                        borderColor: 'rgba(255, 255, 255, 0.3)',
                        borderTopColor: 'white'
                      }}
                    />
                    Verifying...
                  </>
                ) : (
                  <>
                    Access Dupe
                    <FiArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-stone-700/50">
            <p className="text-xs text-stone-400 text-center">
              Enter the password provided by the Dupe owner
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}


