import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { FiArrowLeft } from 'react-icons/fi'
import { useNavigate, useLocation } from 'react-router-dom'
import { updatesAPI } from '../api'

export default function ThreadDetail() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  
  // Get thread data from navigation state
  const threadData = location.state?.threadData
  const [selectedEmailId, setSelectedEmailId] = useState(null)
  const [emails, setEmails] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchThreadDetails = async () => {
      if (!threadData?.analysisId) {
        setError('No analysis ID provided')
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError(null)
        
        console.log('Fetching thread details for analysis ID:', threadData.analysisId)
        const threadDetails = await updatesAPI.getThreadDetails(threadData.analysisId)
        
        console.log('Thread details received:', threadDetails)
        setEmails(threadDetails.emails || [])
        
      } catch (err) {
        console.error('Failed to fetch thread details:', err)
        setError(err.message)
        
        // Fallback to mock data if API fails
        setEmails([
          {
            id: '1',
            from: 'Victoria Jannings',
            to: 'Pedro Brandão, John Doe, Jack Smith & 3 more',
            date: '2 min ago',
            content: 'Las Vegas has more than 100,000 hotel rooms to choose from. There is something for every budget, and enough entertainment within walking distance to keep anyone occupied for months, never mind the usual weekend stay or honeymoon. There are few cities which have as many luxury hotels as Las Vegas.'
          },
          {
            id: '2',
            from: 'Rebecca Moreno',
            to: 'Pedro',
            date: 'Yesterday at 12:32',
            content: 'Hi Pedro my friend! Quick reminder of our call in 2 hours. Don\'t forget!'
          },
          {
            id: '3',
            from: 'Michael Johnson',
            to: 'All',
            date: '19/04/2016 at 21:54',
            content: 'Never mind the usual weekend stay or honeymoon. There are few cities which have as many luxury hotels as Las Vegas.'
          }
        ])
      } finally {
        setLoading(false)
      }
    }

    fetchThreadDetails()
  }, [threadData])

  const handleGoBack = () => {
    navigate('/updates')
  }

  const handleEmailClick = (emailId) => {
    setSelectedEmailId(emailId)
  }

  if (!threadData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="text-center py-12">
            <p className="text-stone-600">No thread data available</p>
            <button
              onClick={handleGoBack}
              className="mt-4 px-4 py-2 bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header with back button */}
        <div className="flex items-center mb-8">
          <button
            onClick={handleGoBack}
            className="flex items-center space-x-2 text-stone-700 hover:text-stone-900 transition-colors"
          >
            <FiArrowLeft className="w-5 h-5" />
            <span className="text-sm font-medium">Back to Updates</span>
          </button>
        </div>

        {/* Subject line */}
        <div className="mb-8">
          <h1 className="text-2xl font-light text-stone-900 tracking-tight">
            {threadData.subject}
          </h1>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900 mx-auto mb-4"></div>
              <p className="text-stone-600">Loading thread details...</p>
            </div>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="text-center py-8">
            <p className="text-red-600 mb-4">Failed to load thread details: {error}</p>
            <p className="text-stone-600 text-sm">Showing example data instead</p>
          </div>
        )}

        {/* Email thread */}
        {!loading && (
          <div className="space-y-4">
            {emails.map((email) => (
              <div
                key={email.id}
                onClick={() => handleEmailClick(email.id)}
                className={`
                  bg-white rounded-lg border cursor-pointer transition-all duration-200
                  ${selectedEmailId === email.id 
                    ? 'border-[#62ADD1] shadow-md' 
                    : 'border-stone-200 hover:border-stone-300'
                  }
                `}
              >
                {/* Email header */}
                <div className="px-6 py-4 border-b border-stone-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-stone-200 rounded-full flex items-center justify-center">
                        <span className="text-stone-600 font-medium text-sm">
                          {email.from.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-stone-900">{email.from}</span>
                        </div>
                        <div className="text-sm text-stone-500">
                          To {email.to}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm text-stone-500">
                      {email.date}
                    </div>
                  </div>
                </div>

                {/* Email content */}
                <div className="px-6 py-4">
                  <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                    {email.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
} 