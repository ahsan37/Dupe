import {
  FiMail,
  FiMessageSquare,
  FiFolder,
  FiGithub,
  FiFileText,
  FiLink,
  FiEdit3,
  FiInfo
} from 'react-icons/fi'

export default function IntegrationsPanel() {
  // Mock data for integrations
  const integrations = [
    {
      id: 'gmail',
      name: 'Gmail',
      icon: FiMail,
      connected: true,
      knowledgeSpaces: ['@inbox', '@enron-resturcturing', '@enron-financials']
    },
    {
      id: 'slack',
      name: 'Slack',
      icon: FiMessageSquare,
      connected: false,
      knowledgeSpaces: ['@team-chat', '@support-channel', '@announcements']
    },
    {
      id: 'notion',
      name: 'Notion',
      icon: FiFileText,
      connected: false,
      knowledgeSpaces: ['@project-docs', '@meeting-notes']
    },
    {
      id: 'github',
      name: 'GitHub',
      icon: FiGithub,
      connected: false,
      knowledgeSpaces: []
    },
    {
      id: 'google-drive',
      name: 'Google Drive',
      icon: FiFolder,
      connected: false,
      knowledgeSpaces: ['@shared-files', '@presentations', '@contracts']
    }
  ]

  return (
    <div>
      <div
        className="w-full bg-white border border-stone-800 rounded-lg"
        style={{ borderWidth: '1px' }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-800">
          <h2 className="text-lg font-medium text-stone-900">Connected Tools</h2>
        </div>

        {/* Integrations List */}
        <div>
          {integrations.map((integration, index) => {
            const Icon = integration.icon
            const isLast = index === integrations.length - 1

            return (
              <div key={integration.id}>
                <div
                  className={`px-6 py-4 flex items-center justify-between ${isLast ? 'pb-6' : ''}`}
                >
                  {/* Left side - Icon, Name, and Knowledge Spaces */}
                  <div className="flex items-center space-x-6 flex-1">
                    {/* Icon */}
                    <Icon className="w-5 h-5 text-stone-800 flex-shrink-0" />

                    {/* Content */}
                    <div className="flex-1">
                      <div className="text-sm text-stone-500 font-light mb-1">
                        {integration.name}
                      </div>
                      {integration.connected ? (
                        <div className="flex flex-wrap gap-1">
                          {integration.knowledgeSpaces.map((space, spaceIndex) => (
                            <span key={spaceIndex} className="text-sm font-bold text-stone-800">
                              {space}
                              {spaceIndex < integration.knowledgeSpaces.length - 1 && ' '}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="text-sm font-medium text-stone-900">Not connected</div>
                      )}
                    </div>
                  </div>

                  {/* Right side - Action Button */}
                  <div className="flex-shrink-0">
                    {integration.connected ? (
                      <button className="flex items-center space-x-2 px-3 py-1.5 rounded-lg text-stone-800 hover:text-stone-600 hover:bg-stone-100 transition-colors">
                        <FiEdit3 size={14} />
                        <span className="text-sm font-medium">Edit</span>
                      </button>
                    ) : (
                      <button className="flex items-center space-x-2 px-3 py-1.5 rounded-lg text-stone-800 hover:text-stone-600 hover:bg-stone-100 transition-colors">
                        <FiLink size={14} />
                        <span className="text-sm font-medium">Connect</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Separator line */}
                {!isLast && <div className="border-b border-stone-800 mx-6"></div>}
              </div>
            )
          })}
        </div>
      </div>

      {/* Info section outside the box */}
      <div className="flex items-center space-x-2 mt-3 px-2">
        <FiInfo className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
        <p className="text-sm text-stone-500 font-light leading-relaxed">
          Connect your favorite tools to automatically sync knowledge from your workspace into your
          Dupes knowledge spaces.
        </p>
      </div>
    </div>
  )
}
