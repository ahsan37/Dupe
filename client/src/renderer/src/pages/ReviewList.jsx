import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FiArrowLeft } from 'react-icons/fi'
import { supabase } from '../supabaseClient'

const API_BASE_URL = 'http://localhost:3000/api'

export default function ReviewList() {
  const navigate = useNavigate()
  const { type } = useParams() // 'privacy' | 'unsorted'

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [analyses, setAnalyses] = useState([])

  const title = useMemo(() => (type === 'privacy' ? 'Privacy Review' : 'Unsorted Threads'), [type])
  const description = useMemo(
    () =>
      type === 'privacy'
        ? "These threads may include personal or sensitive content. Review each one and choose whether to add it to your Dupe or remove it."
        : "These relevant threads haven't been assigned to a space yet. Choose a space for each thread or remove it if it's not useful.",
    [type]
  )

  const columns = [
    { key: 'subject', header: 'Subject', className: 'flex-1 min-w-0 mr-6' },
    { key: 'sender', header: 'Sender', className: 'w-48 flex-shrink-0 mr-4' },
    { key: 'snippet', header: 'Snippet', className: 'flex-1 min-w-0' }
  ]

  const getAuthToken = async () => {
    const {
      data: { session },
      error: sessionError
    } = await supabase.auth.getSession()
    if (sessionError || !session?.access_token) throw new Error('Authentication required. Please log in again.')
    return session.access_token
  }

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        setError(null)
        const token = await getAuthToken()
        const res = await fetch(`${API_BASE_URL}/gmail/thread-analysis`, {
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || 'Failed to fetch analyses')
        }
        const json = await res.json()
        setAnalyses(Array.isArray(json.analyses) ? json.analyses : [])
      } catch (e) {
        setError(e.message)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [type])

  const items = useMemo(() => {
    const filtered = analyses.filter((a) => {
      if (type === 'privacy') return a.sensitivity?.isSensitive === true
      // unsorted: relevant and no KB matches
      const isRelevant = a.relevance?.isRelevant === true
      const matches = Array.isArray(a.knowledgeBaseCategorization?.matches)
        ? a.knowledgeBaseCategorization.matches
        : []
      return isRelevant && matches.length === 0
    })

    return filtered.map((a) => {
      const sender = a.lastEmail?.fromName || a.lastEmail?.fromEmail || 'Unknown'
      const snippet = a.lastEmail?.snippet || ''
      return {
        id: a.id,
        subject: a.subject || 'No Subject',
        sender,
        snippet
      }
    })
  }, [analyses, type])

  const handleGoBack = () => navigate('/updates')

  const handleAddToDupe = (row) => console.log('Add to Dupe (stub):', row)
  const handleChooseSpace = (row) => console.log('Choose Space (stub):', row)
  const handleDelete = (row) => console.log('Delete Thread (stub):', row)
  const handleManage = (row) => console.log('Manage Thread (stub):', row)

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Back */}
        <div className="flex items-center mb-8">
          <button onClick={handleGoBack} className="flex items-center space-x-2 text-stone-700 hover:text-stone-900 transition-colors">
            <FiArrowLeft className="w-5 h-5" />
            <span className="text-sm font-medium">Back to Updates</span>
          </button>
        </div>

        {/* Title */}
        <div className="mb-6">
          <h1 className="text-2xl font-light text-stone-900 tracking-tight">{title}</h1>
          <p className="text-stone-600 mt-2">{description}</p>
        </div>

        {/* Table */}
        <div className="w-full bg-white border border-stone-800 rounded-lg">
          {/* Header row */}
          <div className="px-6 py-3 border-b border-stone-200">
            <div className="flex items-center">
              {columns.map((col, idx) => (
                <div key={idx} className={`text-sm font-semibold text-stone-500 ${col.className || 'flex-1'}`}>
                  {col.header}
                </div>
              ))}
              <div className="w-64 flex-shrink-0 text-sm font-semibold text-stone-500">Actions</div>
            </div>
          </div>

          {/* Body */}
          <div>
            {loading && (
              <div className="px-6 py-8 text-center text-stone-500">Loading…</div>
            )}
            {error && !loading && (
              <div className="px-6 py-8 text-center text-red-600">{error}</div>
            )}
            {!loading && !error && items.map((row, idx) => {
              const isLast = idx === items.length - 1
              return (
                <div key={row.id}>
                  <div className="px-6 py-4 flex items-center hover:bg-stone-50 transition-colors">
                    <div className="text-sm text-stone-700 flex-1 min-w-0 mr-6 truncate">{row.subject}</div>
                    <div className="text-sm text-stone-700 w-48 flex-shrink-0 mr-4 truncate">{row.sender}</div>
                    <div className="text-sm text-stone-700 flex-1 min-w-0 truncate">{row.snippet}</div>

                    {/* Actions */}
                    <div className="w-64 flex-shrink-0 flex items-center justify-end space-x-2">
                      {type === 'privacy' ? (
                        <button
                          onClick={() => handleAddToDupe(row)}
                          className="px-3 py-1.5 text-xs border rounded-lg transition-colors hover:bg-stone-50"
                          style={{ borderColor: '#62ADD1', color: '#62ADD1' }}
                        >
                          Add to Dupe
                        </button>
                      ) : (
                        <button
                          onClick={() => handleChooseSpace(row)}
                          className="px-3 py-1.5 text-xs border rounded-lg transition-colors hover:bg-stone-50 text-stone-800 border-stone-800"
                        >
                          Choose Space
                        </button>
                      )}
                      <button
                        onClick={() => handleManage(row)}
                        className="px-3 py-1.5 text-xs border rounded-lg transition-colors hover:bg-stone-50 text-stone-800 border-stone-800"
                      >
                        Manage
                      </button>
                      <button
                        onClick={() => handleDelete(row)}
                        className="px-3 py-1.5 text-xs border rounded-lg transition-colors hover:bg-red-50 text-red-700 border-red-200"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  {!isLast && <div className="border-b border-stone-200 mx-6"></div>}
                </div>
              )
            })}
            {!loading && !error && items.length === 0 && (
              <div className="px-6 py-8 text-center text-stone-500">No threads to review</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
} 