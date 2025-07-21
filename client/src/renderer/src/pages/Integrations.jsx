import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import PropTypes from 'prop-types'
import {
  FiArrowLeft,
  FiCheck,
  FiPlus,
  FiSettings,
  FiMail,
  FiMessageSquare,
  FiCalendar,
  FiExternalLink,
  FiAlertCircle,
  FiUsers,
  FiToggleLeft,
  FiToggleRight,
  FiClock
} from 'react-icons/fi'
import meetingNotesService from '../services/meeting-notes'
import MeetingManager from '../components/MeetingManager'

export default function Integrations() {
  const navigate = useNavigate()
  const [connectingIntegration, setConnectingIntegration] = useState(null)
  const [showMeetingManager, setShowMeetingManager] = useState(false)
  
  // Mock dupe ID - in real app, get this from auth context
  const dupeId = 'mock-dupe-id'

  // Integration states
  const [integrations, setIntegrations] = useState({
    slack: {
      connected: false,
      workspace: null,
      lastSync: null,
      channels: 0
    },
    email: {
      connected: false,
      provider: null,
      lastSync: null,
      emails: 0
    },
    calendar: {
      connected: false,
      platform: null,
      user_email: null,
      auto_join_enabled: false,
      lastSync: null,
      meetings: 0,
      completed_meetings: 0
    }
  })

  // Load integration status on mount
  useEffect(() => {
    loadMeetingNotesStatus()
  }, [])

  const loadMeetingNotesStatus = async () => {
    try {
      const status = await meetingNotesService.getStatus(dupeId)
      
      setIntegrations(prev => ({
        ...prev,
        calendar: {
          connected: status.connected,
          platform: status.platform,
          user_email: status.user_email,
          auto_join_enabled: status.auto_join_enabled,
          lastSync: status.last_sync,
          meetings: status.meetings_this_month || 0,
          completed_meetings: status.completed_meetings || 0
        }
      }))
    } catch (error) {
      console.error('Failed to load meeting notes status:', error)
    }
  }

  const integrationConfigs = [
    {
      id: 'slack',
      name: 'Slack',
      description: 'Import conversations, channels, and direct messages from your Slack workspace',
      icon: FiMessageSquare,
      features: [
        'Import channel conversations',
        'Access direct messages', 
        'Search across all messages',
        'Real-time syncing'
      ],
      comingSoon: false
    },
    {
      id: 'email', 
      name: 'Email',
      description: 'Connect your email to extract knowledge from conversations and important threads',
      icon: FiMail,
      features: [
        'Import email conversations',
        'Extract key information',
        'Search email content',
        'Automatic categorization'
      ],
      comingSoon: false
    },
    {
      id: 'calendar',
      name: 'Meeting Notes', 
      description: 'Automatically capture meeting transcripts, summaries, and action items from your calendar',
      icon: FiCalendar,
      features: [
        'Auto-capture meeting transcripts',
        'Generate meeting summaries', 
        'Extract action items',
        'Support for Zoom, Teams, Google Meet'
      ],
      comingSoon: false
    }
  ]

  const handleConnect = async (integrationId) => {
    if (integrationId === 'calendar') {
      setConnectingIntegration(integrationId)
      
      try {
        // In mock mode, this simulates OAuth + connection
        const result = await meetingNotesService.connectCalendar(dupeId, 'google_calendar', {
          oauth_client_id: 'mock-client-id',
          oauth_client_secret: 'mock-client-secret',
          oauth_refresh_token: 'mock-refresh-token',
          user_email: 'user@example.com'
        })
        
        if (result.success) {
          setIntegrations(prev => ({
            ...prev,
            calendar: {
              connected: true,
              platform: 'Google Calendar',
              user_email: result.calendar.user_email,
              auto_join_enabled: result.calendar.auto_join_enabled,
              lastSync: new Date(),
              meetings: 0,
              completed_meetings: 0
            }
          }))
        } else {
          alert('Failed to connect: ' + result.error)
        }
      } catch (error) {
        alert('Connection failed: ' + error.message)
      }
      
      setConnectingIntegration(null)
    } else {
      // Handle other integrations (Slack, Email) - mock for now
      setConnectingIntegration(integrationId)

      setTimeout(() => {
        setIntegrations((prev) => ({
          ...prev,
          [integrationId]: {
            ...prev[integrationId],
            connected: true,
            lastSync: new Date(),
            workspace: integrationId === 'slack' ? 'Your Workspace' : null,
            provider: integrationId !== 'slack' ? 'Connected Account' : null
          }
        }))
        setConnectingIntegration(null)
      }, 2000)
    }
  }

  const handleDisconnect = async (integrationId) => {
    if (
      confirm(
        `Are you sure you want to disconnect ${integrationConfigs.find((i) => i.id === integrationId)?.name}?`
      )
    ) {
      if (integrationId === 'calendar') {
        const result = await meetingNotesService.disconnect(dupeId, integrations.calendar.platform)
        if (result.success) {
          setIntegrations(prev => ({
            ...prev,
            calendar: {
              connected: false,
              platform: null,
              user_email: null,
              auto_join_enabled: false,
              lastSync: null,
              meetings: 0,
              completed_meetings: 0
            }
          }))
        }
      } else {
        // Handle other integrations
        setIntegrations((prev) => ({
          ...prev,
          [integrationId]: {
            connected: false,
            workspace: null,
            provider: null,
            lastSync: null,
            channels: 0,
            emails: 0,
            meetings: 0
          }
        }))
      }
    }
  }

  const handleAutoJoinToggle = async () => {
    if (!integrations.calendar.connected) return;

    const newEnabled = !integrations.calendar.auto_join_enabled;
    
    try {
      const result = await meetingNotesService.setAutoJoin(
        dupeId, 
        'google_calendar', 
        newEnabled
      );
      
      if (result.success) {
        setIntegrations(prev => ({
          ...prev,
          calendar: {
            ...prev.calendar,
            auto_join_enabled: newEnabled
          }
        }));
        
        alert(result.message);
      } else {
        alert('Failed to update auto-join: ' + result.error);
      }
    } catch (error) {
      alert('Failed to update auto-join: ' + error.message);
    }
  }

  const IntegrationCard = ({ config }) => {
    const integration = integrations[config.id]
    const isConnecting = connectingIntegration === config.id
    const Icon = config.icon

    return (
      <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl overflow-hidden transition-all duration-200 hover:shadow-lg hover:shadow-stone-900/5">
        <div className="p-5">
          {/* Header */}
          <div className="flex items-start gap-3 mb-4">
            <div className="w-8 h-8 bg-stone-100 rounded-lg flex items-center justify-center">
              <Icon className="w-4 h-4 text-stone-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-base font-medium text-stone-900">{config.name}</h3>
                {integration.connected && (
                  <div className="flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-md text-xs font-medium">
                    <FiCheck size={10} />
                    Connected
                  </div>
                )}
                {config.comingSoon && !integration.connected && (
                  <div className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-md text-xs font-medium">
                    Coming Soon
                  </div>
                )}
              </div>
              <p className="text-stone-600 text-xs leading-relaxed">{config.description}</p>
            </div>
          </div>

          {integration.connected ? (
            <div className="space-y-4">
              {/* Connection Status */}
              <div className="bg-stone-50/80 rounded-lg border border-stone-200/40 p-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs font-medium text-stone-500 uppercase tracking-wider mb-0.5">
                      {config.id === 'slack' ? 'Workspace' : 'Account'}
                    </p>
                    <p className="text-xs font-medium text-stone-800 truncate">
                      {integration.workspace || integration.user_email || integration.provider || 'Connected'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-stone-500 uppercase tracking-wider mb-0.5">
                      Last Sync
                    </p>
                    <p className="text-xs font-medium text-stone-800">
                      {integration.lastSync
                        ? new Date(integration.lastSync).toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric'
                          })
                        : 'Never'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Auto-join toggle for meeting notes */}
              {config.id === 'calendar' && (
                <div className="bg-stone-50/80 rounded-lg border border-stone-200/40 p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-stone-900 mb-0.5">Auto-join meetings</p>
                      <p className="text-xs text-stone-600">
                        Automatically send bots to all calendar meetings
                      </p>
                    </div>
                    <button
                      onClick={handleAutoJoinToggle}
                      className="flex items-center transition-opacity hover:opacity-80"
                    >
                      {integration.auto_join_enabled ? (
                        <FiToggleRight className="w-6 h-6 text-green-600" />
                      ) : (
                        <FiToggleLeft className="w-6 h-6 text-stone-400" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-stone-50/80 rounded-lg p-3 text-center">
                  <div className="text-lg font-light text-stone-900 mb-0.5">
                    {integration.channels || integration.emails || integration.meetings || 0}
                  </div>
                  <div className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                    {config.id === 'slack'
                      ? 'Channels'
                      : config.id === 'email'
                        ? 'Emails'
                        : 'This Month'}
                  </div>
                </div>
                <div className="bg-stone-50/80 rounded-lg p-3 text-center">
                  <div className="text-lg font-light text-stone-900 mb-0.5">
                    {config.id === 'calendar' ? integration.completed_meetings || 0 : 0}
                  </div>
                  <div className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                    {config.id === 'calendar' ? 'Completed' : 'Knowledge Items'}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <button 
                  onClick={() => config.id === 'calendar' ? setShowMeetingManager(true) : {}}
                  className="flex items-center gap-2 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors text-xs font-medium"
                >
                  <FiSettings size={14} />
                  {config.id === 'calendar' ? 'Meetings' : 'Settings'}
                </button>
                
                <button
                  onClick={() => handleDisconnect(config.id)}
                  className="flex items-center gap-2 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors text-xs font-medium"
                >
                  Disconnect
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Features */}
              <div>
                <h4 className="text-xs font-medium text-stone-800 mb-2">Features:</h4>
                <div className="space-y-1.5">
                  {config.features.map((feature, index) => (
                    <div key={index} className="flex items-start gap-2 text-xs text-stone-700">
                      <div className="w-1 h-1 bg-stone-400 rounded-full flex-shrink-0 mt-1.5"></div>
                      <span className="leading-relaxed">{feature}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Connect Button */}
              <button
                onClick={() => handleConnect(config.id)}
                disabled={isConnecting || config.comingSoon}
                className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 ${
                  config.comingSoon 
                    ? 'bg-stone-100 text-stone-500 cursor-not-allowed' 
                    : 'bg-stone-800 hover:bg-stone-900 text-white'
                } rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium text-xs`}
              >
                {isConnecting ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Connecting...
                  </>
                ) : config.comingSoon ? (
                  <>
                    <FiClock size={14} />
                    Coming Soon
                  </>
                ) : (
                  <>
                    <FiPlus size={14} />
                    Connect {config.name}
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  IntegrationCard.propTypes = {
    config: PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      icon: PropTypes.elementType.isRequired,
      features: PropTypes.arrayOf(PropTypes.string).isRequired,
      comingSoon: PropTypes.bool.isRequired
    }).isRequired
  }

  const connectedCount = Object.values(integrations).filter((i) => i.connected).length

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
              <main className="flex-1 overflow-auto scrollbar-hide">
        <div className="pt-8 pb-12">
          <div className="mx-auto max-w-5xl px-6">
            {/* Header */}
            <div className="mb-8">
              <div className="flex items-center gap-4 mb-6">
                <button
                  onClick={() => navigate('/profile')}
                  className="p-2 hover:bg-stone-200/60 rounded-lg transition-colors"
                >
                  <FiArrowLeft size={18} className="text-stone-600" />
                </button>
                <div>
                  <h1 className="text-2xl font-medium text-stone-900 tracking-tight">Integrations</h1>
                  <p className="text-stone-600 text-sm font-light">
                    Connect your tools to automatically import knowledge
                  </p>
                </div>
              </div>

              {/* Status Bar */}
              <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-sky-400 rounded-lg flex items-center justify-center">
                      <FiUsers className="text-white" size={14} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-stone-900">Smart Knowledge Import</div>
                      <div className="text-xs text-stone-600">
                        {meetingNotesService.mockMode ? (
                          '🧪 Demo mode - using mock data'
                        ) : (
                          'Secure and private connections'
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-medium text-stone-500">Connected</div>
                    <div className="text-xl font-light text-stone-900">{connectedCount}/3</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Integration Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 mb-8">
              {integrationConfigs.map((config) => (
                <IntegrationCard key={config.id} config={config} />
              ))}
            </div>

            {/* Help Section */}
            <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FiAlertCircle className="text-amber-600" size={14} />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-medium text-stone-900 mb-2">
                    Need help getting started?
                  </h3>
                  <p className="text-stone-600 mb-4 leading-relaxed text-sm">
                    All integrations use secure OAuth connections and only access the data you explicitly authorize. 
                    Meeting transcripts are automatically captured and organized in your knowledge base.
                  </p>
                  <div className="flex gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors text-xs font-medium">
                      <FiExternalLink size={12} />
                      Documentation
                    </button>
                    <button className="flex items-center gap-2 px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors text-xs font-medium">
                      <FiMail size={12} />
                      Support
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Meeting Manager Modal */}
      <MeetingManager
        dupeId={dupeId}
        isVisible={showMeetingManager}
        onClose={() => setShowMeetingManager(false)}
      />
    </div>
  )
}
