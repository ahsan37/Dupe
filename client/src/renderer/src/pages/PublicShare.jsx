import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import PublicChatUI from '../components/PublicChatUI'
import PublicPasswordGate from '../components/PublicPasswordGate'

export default function PublicShare() {
  const { username, slug } = useParams()
  const [password, setPassword] = useState(undefined)
  const [loading, setLoading] = useState(true)
  const [passwordError, setPasswordError] = useState(null)
  const [dupeInfo, setDupeInfo] = useState(null)
  const [knowledgeBases, setKnowledgeBases] = useState(null)
  const [requiresPassword, setRequiresPassword] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function resolveShare() {
      try {
        setLoading(true)
        // Do not show any error at start; only show after an invalid attempt
        setPasswordError(null)
        setRequiresPassword(false)
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
        if (!API_BASE_URL) throw new Error('VITE_API_BASE_URL not set')
        const res = await fetch(`${API_BASE_URL}/public-share-resolve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, slug, password })
        })
        if (cancelled) return

        if (res.status === 401) {
          const data = await res.json().catch(() => ({}))
          setRequiresPassword(!!data?.requires_password)
          // Store dupeInfo if provided in 401 response
          if (data?.dupeInfo) {
            setDupeInfo(data.dupeInfo)
          }
          // Only surface error if a password was provided and was wrong
          if (password) {
            setPasswordError(data?.error || 'Password required')
          } else {
            setPasswordError(null)
          }
          setLoading(false)
          return
        }
        if (!res.ok) {
          throw new Error('Share link not found')
        }
        const data = await res.json()
        setDupeInfo(data.dupeInfo)
        setKnowledgeBases(data.knowledgeBases)
        setRequiresPassword(false)
      } catch (e) {
        setPasswordError((e && e.message) || 'Not found')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    resolveShare()
    return () => {
      cancelled = true
    }
  }, [username, slug, password])

  if (loading) {
    return (
      <div 
        className="min-h-screen flex items-center justify-center"
        style={{
          background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.9) 70%, rgba(98, 173, 209, 0.1) 100%)`
        }}
      >
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-stone-700"></div>
          <p className="text-stone-600">Loading chat...</p>
        </div>
      </div>
    )
  }

  if (requiresPassword && !knowledgeBases) {
    // Use real dupeInfo if available from API, otherwise fallback to placeholder
    const displayDupe = dupeInfo || {
      display_name: (username || 'Someone').slice(0, 1).toUpperCase() + (username || 'Someone').slice(1),
      avatar_url: null
    }
    return (
      <div className="relative min-h-screen">
        {/* Background: render blurred PublicChatUI scaffold */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none">
          <PublicChatUI
            knowledgeBases={[]}
            dupeInfo={displayDupe}
            username={username}
            slug={slug}
            passwordParam={undefined}
          />
        </div>
        {/* Overlay gate */}
        <PublicPasswordGate
          displayName={displayDupe.display_name}
          userAvatarUrl={displayDupe.avatar_url}
          error={passwordError}
          onSubmit={setPassword}
        />
      </div>
    )
  }

  if (!dupeInfo || !knowledgeBases) {
    return (
      <div 
        className="min-h-screen flex items-center justify-center"
        style={{
          background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.9) 70%, rgba(98, 173, 209, 0.1) 100%)`
        }}
      >
        <div className="max-w-md w-full text-center space-y-8 p-8">
          <h1 className="text-6xl font-bold text-stone-400">404</h1>
          <h2 className="mt-4 text-3xl font-bold text-stone-700">Share link not found</h2>
          <p className="mt-2 text-stone-600">This link doesn't exist, was revoked, or expired.</p>
        </div>
      </div>
    )
  }

  return (
    <PublicChatUI
      knowledgeBases={knowledgeBases}
      dupeInfo={dupeInfo}
      username={username}
      slug={slug}
      passwordParam={password}
    />
  )
}


