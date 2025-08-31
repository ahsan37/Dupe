import { useEffect, useState } from 'react'
import { FiArrowRight } from 'react-icons/fi'

export default function PublicPasswordGate({ displayName, onSubmit, error }) {
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
    <div className="fixed inset-0 z-20 flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-stone-900/20 backdrop-blur-sm" />

      <div className="relative z-10 w-full max-w-md">
        <div className="rounded-2xl border border-stone-200/60 bg-amber-50/90 backdrop-blur px-8 py-8 shadow-xl">
          <h2 className="text-center text-3xl font-medium">
            <span className="bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent">Ask</span>{' '}
            <span className="text-stone-900">{displayName} Anything</span>
          </h2>
          <p className="mt-2 text-center text-sm text-stone-600">
            This content is password protected
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div className="relative">
              <label htmlFor="password" className="sr-only">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="appearance-none rounded-xl relative block w-full pr-10 px-3 py-2 border border-stone-900 placeholder-stone-400 text-stone-900 focus:outline-none focus:ring-stone-700 focus:border-stone-700 focus:z-10 sm:text-sm bg-white/80"
                placeholder="Enter password"
                autoFocus
              />

              <button
                type="submit"
                aria-label="Submit password"
                disabled={submitting}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-stone-700 hover:bg-stone-700 hover:scale-105 disabled:bg-stone-600 text-white shadow-lg flex items-center justify-center transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-stone-500"
              >
                <FiArrowRight
                  size={14}
                  className="text-white"
                  style={{ color: '#62add1' }}
                />
              </button>
            </div>

            {error && (
              <div className="text-red-600 text-sm text-center">
                {error}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}


