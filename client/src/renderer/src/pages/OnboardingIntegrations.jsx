import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useGmail } from '../hooks/useGmail'
import { FiArrowRight } from 'react-icons/fi'
import { GmailIcon, OutlookIcon, NotionIcon, GoogleDriveIcon } from '../components/icons'

export default function OnboardingIntegrations() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { gmailConnection, isConnecting: gmailConnecting, connectGmail, error: gmailError } = useGmail()
  const [connecting, setConnecting] = useState(null)
  const [connected, setConnected] = useState({
    gmail: false,
    outlook: false,
    notion: false,
    gdrive: false
  })
  const [errorMessage, setErrorMessage] = useState(null)

  const getFirstName = () => {
    if (user?.user_metadata?.display_name) {
      const displayName = user.user_metadata.display_name.trim()
      if (displayName) {
        const firstName = displayName.split(' ')[0]
        return firstName || 'there'
      }
    }
    if (user?.email) {
      return user.email.split('@')[0] || 'there'
    }
    return 'there'
  }

  const integrations = [
    {
      id: 'gmail',
      name: 'Gmail',
      icon: GmailIcon,
      comingSoon: false,
      description: 'Recommended',
      hint: 'Best for learning communication patterns'
    },
    {
      id: 'outlook',
      name: 'Outlook',
      icon: OutlookIcon,
      comingSoon: false,
      description: 'Email',
      hint: 'Alternative email source'
    },
    {
      id: 'notion',
      name: 'Notion',
      icon: NotionIcon,
      comingSoon: true,
      description: 'Coming Soon',
      hint: 'Documents and notes'
    },
    {
      id: 'gdrive',
      name: 'Google Drive',
      icon: GoogleDriveIcon,
      comingSoon: true,
      description: 'Coming Soon',
      hint: 'Files and documents'
    }
  ]

  const handleConnect = async (integrationId) => {
    if (integrations.find((i) => i.id === integrationId)?.comingSoon) return

    if (integrationId === 'gmail') {
      try {
        setConnecting(integrationId)
        setErrorMessage(null)
        await connectGmail()
        setConnected((prev) => ({
          ...prev,
          gmail: true
        }))
      } catch (error) {
        console.error('Failed to connect Gmail:', error)
        setErrorMessage('Failed to connect Gmail. Please try again.')
      } finally {
        setConnecting(null)
      }
    } else {
      // Mock connection for other integrations
      setConnecting(integrationId)

      setTimeout(() => {
        setConnected((prev) => ({
          ...prev,
          [integrationId]: true
        }))
        setConnecting(null)
      }, 1500)
    }
  }

  const handleContinue = () => {
    sessionStorage.setItem('onboarding-integrations-complete', 'true')
    navigate('/onboarding-clustering')
  }

  const handleTestClustering = () => {
    sessionStorage.setItem('onboarding-integrations-complete', 'true')
    navigate('/onboarding-clustering?test=true')
  }

  const connectedCount = Object.values(connected).filter(Boolean).length

  // Check if user completed the founder QA flow
  // useEffect(() => {
  //   const founderQAComplete = sessionStorage.getItem('onboarding-founder-qa-complete')
  //   if (!founderQAComplete) {
  //     navigate('/onboarding-founder-qa', { replace: true })
  //   }
  // }, [navigate])

  // Update connected state when Gmail connection changes
  useEffect(() => {
    setConnected((prev) => ({
      ...prev,
      gmail: !!gmailConnection
    }))
  }, [gmailConnection])

  // Clear error message after 5 seconds
  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => {
        setErrorMessage(null)
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [errorMessage])

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-6"
      style={{
        background: `linear-gradient(135deg, #f9f7f0 0%, rgba(249, 247, 240, 0.9) 70%, rgba(98, 173, 209, 0.1) 100%)`
      }}
    >
      <div className="max-w-2xl mx-auto text-center">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#62add1' }}></div>
            <div className="w-8 h-0.5 bg-stone-400"></div>
            <div className="w-2 h-2 rounded-full bg-stone-400"></div>
            <div className="w-8 h-0.5 bg-stone-400"></div>
            <div className="w-2 h-2 rounded-full bg-stone-400"></div>
          </div>
          <p className="text-xs text-stone-600 text-center">Step 1 of 3</p>
        </div>

        {/* Header */}
        <div className="mb-16">
          <h1 className="text-4xl font-light text-stone-700 tracking-tight mb-6">
            Connect your tools
          </h1>
          <p className="text-stone-600 text-lg font-light leading-relaxed">
            Choose what you'd like your Dupe to learn from.
            <br />
            Start with email for the best results.
          </p>
        </div>

        {/* Integration Options */}
        <div className="grid grid-cols-2 gap-4 mb-12">
          {integrations.map((integration) => {
            const Icon = integration.icon
            const isConnected = connected[integration.id]
            const isConnecting = connecting === integration.id || (integration.id === 'gmail' && gmailConnecting)

            return (
              <button
                key={integration.id}
                onClick={() => handleConnect(integration.id)}
                disabled={isConnecting || integration.comingSoon}
                className={`p-6 border rounded-lg transition-all duration-100 ${
                  integration.comingSoon
                    ? 'bg-white/50 border-stone-300/50 opacity-50 cursor-not-allowed'
                    : isConnected
                    ? 'bg-white/80 border-stone-400'
                    : 'bg-white/50 border-stone-300/50 hover:bg-white/80 hover:border-stone-400'
                }`}
                style={
                  isConnected
                    ? { borderColor: '#62add1', backgroundColor: 'rgba(98, 173, 209, 0.1)' }
                    : {}
                }
              >
                <div className="flex flex-col items-center gap-3">
                  <div className="relative">
                    <Icon
                      size={24}
                      className={isConnected ? 'text-stone-700' : 'text-stone-600'}
                      style={isConnected ? { color: '#62add1' } : {}}
                    />
                    {integration.id === 'gmail' && !integration.comingSoon && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full" style={{ backgroundColor: '#62add1' }}>
                        <div className="w-full h-full rounded-full animate-pulse" style={{ backgroundColor: '#62add1' }}></div>
                      </div>
                    )}
                  </div>
                  
                  <div className="text-center">
                    <div className="text-sm text-stone-700 font-medium">{integration.name}</div>
                    <div className={`text-xs mt-1 ${integration.id === 'gmail' && !integration.comingSoon ? 'font-medium' : ''}`} 
                         style={integration.id === 'gmail' && !integration.comingSoon ? { color: '#62add1' } : { color: '#78716c' }}>
                      {integration.description}
                    </div>
                    <div className="text-xs text-stone-600 mt-1">{integration.hint}</div>
                  </div>
                  
                  {isConnecting && (
                    <div 
                      className="w-4 h-4 border-2 border-transparent rounded-full animate-spin"
                      style={{ borderTopColor: '#62add1', borderRightColor: '#62add1' }}
                    ></div>
                  )}
                  {isConnected && (
                    <div className="text-xs font-medium" style={{ color: '#62add1' }}>
                      ✓ Connected
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* Error Message */}
        {(errorMessage || gmailError) && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700 text-sm">
              {errorMessage || gmailError}
            </p>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="text-center">
          {connectedCount > 0 ? (
            <div className="space-y-4">
              <p className="text-stone-600 text-sm">
                Great! Your Dupe will learn from {connectedCount} source{connectedCount > 1 ? 's' : ''}.
              </p>
              <button
                onClick={handleContinue}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-lg transition-all duration-200 text-sm font-medium text-white hover:opacity-90"
                style={{ backgroundColor: '#62add1' }}
              >
                Continue Setup
                <FiArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-stone-600 text-sm">
                No connections yet? You can always add them later.
              </p>
              <button
                onClick={handleContinue}
                className="text-stone-600 hover:text-stone-700 transition-colors text-sm underline"
              >
                Skip and continue
              </button>
            </div>
          )}

          {/* Temporary: Navigate to test clustering flow */}
          <div className="mt-6 pt-4 border-t border-stone-700/50">
            <button
              onClick={handleTestClustering}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg transition-all duration-200 text-xs font-medium border hover:opacity-90"
              style={{ borderColor: '#62add1', color: '#62add1' }}
            >
              Demo Mode (Skip Setup)
              <FiArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
