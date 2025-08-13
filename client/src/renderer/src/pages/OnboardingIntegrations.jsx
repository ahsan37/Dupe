import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { FiArrowRight } from 'react-icons/fi'
import { GmailIcon, OutlookIcon, NotionIcon, GoogleDriveIcon } from '../components/icons'

export default function OnboardingIntegrations() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [connecting, setConnecting] = useState(null)
  const [connected, setConnected] = useState({
    gmail: false,
    outlook: false,
    notion: false,
    gdrive: false
  })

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
      comingSoon: false
    },
    {
      id: 'outlook',
      name: 'Outlook',
      icon: OutlookIcon,
      comingSoon: false
    },
    {
      id: 'notion',
      name: 'Notion',
      icon: NotionIcon,
      comingSoon: true
    },
    {
      id: 'gdrive',
      name: 'Google Drive',
      icon: GoogleDriveIcon,
      comingSoon: true
    }
  ]

  const handleConnect = async (integrationId) => {
    if (integrations.find((i) => i.id === integrationId)?.comingSoon) return

    setConnecting(integrationId)

    setTimeout(() => {
      setConnected((prev) => ({
        ...prev,
        [integrationId]: true
      }))
      setConnecting(null)
    }, 1500)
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

  return (
    <div className="min-h-screen bg-stone-800 text-stone-300 flex items-center justify-center p-6">
      <div className="max-w-2xl mx-auto text-center">
        {/* Header */}
        <div className="mb-16">
          <h1 className="text-4xl font-light text-stone-300 tracking-tight mb-6">
            Welcome to Dupe, <span style={{ color: '#62add1' }}>{getFirstName()}</span>
          </h1>
          <p className="text-stone-400 text-lg font-light leading-relaxed">
            The first AI duplicate for you.
            <br />
            Connect your email to get started.
          </p>
        </div>

        {/* Integration Options */}
        <div className="grid grid-cols-2 gap-4 mb-12">
          {integrations.map((integration) => {
            const Icon = integration.icon
            const isConnected = connected[integration.id]
            const isConnecting = connecting === integration.id

            return (
              <button
                key={integration.id}
                onClick={() => handleConnect(integration.id)}
                disabled={isConnecting || integration.comingSoon}
                className={`p-6 border rounded-lg transition-all duration-100 ${
                  integration.comingSoon
                    ? 'bg-black/20 border-stone-700/50 opacity-50 cursor-not-allowed'
                    : isConnected
                    ? 'bg-stone-700/30 border-stone-600'
                    : 'bg-black/20 border-stone-700/50 hover:bg-black/40 hover:border-stone-600'
                }`}
                style={
                  isConnected
                    ? { borderColor: '#62add1', backgroundColor: 'rgba(98, 173, 209, 0.1)' }
                    : {}
                }
              >
                <div className="flex flex-col items-center gap-3">
                  <Icon
                    size={24}
                    className={isConnected ? 'text-stone-300' : 'text-stone-400'}
                    style={isConnected ? { color: '#62add1' } : {}}
                  />
                  <span className="text-sm text-stone-300 font-medium">{integration.name}</span>
                  {isConnecting && (
                    <div 
                      className="w-4 h-4 border-2 border-transparent rounded-full animate-spin"
                      style={{ borderTopColor: '#62add1', borderRightColor: '#62add1' }}
                    ></div>
                  )}
                  {isConnected && (
                    <div className="text-xs font-medium" style={{ color: '#62add1' }}>
                      connected
                    </div>
                  )}
                  {integration.comingSoon && (
                    <div className="text-xs text-stone-500">coming soon</div>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* Bottom Actions */}
        <div className="text-center">
          {connectedCount > 0 ? (
            <button
              onClick={handleContinue}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-lg transition-all duration-200 text-sm font-medium text-white hover:opacity-90"
              style={{ backgroundColor: '#62add1' }}
            >
              Begin
              <FiArrowRight size={16} />
            </button>
          ) : (
            <button
              onClick={handleContinue}
              className="text-stone-500 hover:text-stone-400 transition-colors text-sm"
            >
              skip for now
            </button>
          )}

          {/* Temporary: Navigate to test clustering flow */}
          <div className="mt-4">
            <button
              onClick={handleTestClustering}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg transition-all duration-200 text-sm font-medium border hover:opacity-90"
              style={{ borderColor: '#62add1', color: '#62add1' }}
            >
              Test Mode
              <FiArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
