import PropTypes from 'prop-types'
import { FiAlertCircle } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'
import { useUserProfile } from '../hooks/useUserProfile'

export default function ChatMessage({ message, onHoverCitation, availableKBs, selectedKBs }) {
  const { user } = useAuth()
  const { profile } = useUserProfile()
  const { type, content, citations, timestamp } = message

  // Format timestamp
  const formatTime = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(date)
  }

  // Parse citations from response text
  const renderMessageWithCitations = (text) => {
    if (!text) return null

    const tokens = text.split(/(\[\d+\])/g)

    return tokens.map((token, idx) => {
      const match = token.match(/^\[(\d+)\]$/)
      if (match) {
        const citeId = Number(match[1])
        return (
          <span
            key={idx}
            className="inline-flex items-center justify-center w-5 h-5 text-xs font-medium text-white rounded-full cursor-pointer hover:scale-110 transition-all duration-200 mx-1 hover:shadow-lg"
            style={{ backgroundColor: '#2A424E' }}
            onMouseEnter={() => onHoverCitation(citeId)}
            onMouseLeave={() => onHoverCitation(null)}
            title={`Source ${citeId}`}
          >
            {citeId}
          </span>
        )
      }
      return <span key={idx}>{token}</span>
    })
  }

  // User Avatar Component
  const UserAvatar = ({ size = 32 }) => (
    <div
      className={`rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md`}
      style={{ width: size, height: size, backgroundColor: '#62add1' }}
    >
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt="Your profile" className="w-full h-full object-cover" />
      ) : (
        <span className="text-white text-sm font-medium">
          {user?.user_metadata?.display_name?.charAt(0).toUpperCase() ||
            user?.email?.charAt(0).toUpperCase() ||
            'U'}
        </span>
      )}
    </div>
  )

  UserAvatar.propTypes = {
    size: PropTypes.number
  }

  // Assistant Avatar Component
  const AssistantAvatar = ({ size = 32 }) => {
    const respondingKB = availableKBs.find((kb) => selectedKBs.includes(kb.id)) || availableKBs[0]

    // Get avatar URL and display name from the responding KB
    const getAvatarInfo = () => {
      if (!respondingKB) return { avatarUrl: null, displayName: 'AI' }

      // For own KBs, use the current user's avatar
      if (respondingKB.is_own) {
        return {
          avatarUrl: respondingKB.owner_avatar_url || null,
          displayName: respondingKB.owner_display_name || respondingKB.owner || 'You'
        }
      }

      // For shared KBs, use the owner's avatar
      return {
        avatarUrl: respondingKB.owner_avatar_url || null,
        displayName: respondingKB.owner_display_name || respondingKB.owner || 'AI'
      }
    }

    const { avatarUrl, displayName } = getAvatarInfo()

    return (
      <div
        className={`rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2`}
        style={{
          width: size,
          height: size,
          background: avatarUrl
            ? 'transparent'
            : 'linear-gradient(to bottom right, #62add1, #4a8fb8)',
          borderColor: '#62add1'
        }}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
        ) : (
          <span className="text-white text-sm font-bold">
            {respondingKB?.name?.charAt(0).toUpperCase() || 'AI'}
          </span>
        )}
      </div>
    )
  }

  AssistantAvatar.propTypes = {
    size: PropTypes.number
  }

  if (type === 'user') {
    return (
      <div className="flex justify-end items-end gap-2 mb-4">
        <div className="flex flex-col items-end max-w-[70%]">
          <div
            className="text-white rounded-2xl rounded-br-md px-4 py-3 shadow-sm"
            style={{ backgroundColor: '#62add1' }}
          >
            <p className="text-sm leading-relaxed">{content}</p>
          </div>
          <span className="text-xs text-stone-500 mt-1 px-1">{formatTime(timestamp)}</span>
        </div>
        <UserAvatar size={32} />
      </div>
    )
  }

  // Error message
  if (type === 'error') {
    return (
      <div className="flex justify-start items-end gap-2 mb-4">
        <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0 shadow-md">
          <FiAlertCircle className="text-white" size={16} />
        </div>
        <div className="flex flex-col items-start max-w-[70%]">
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
            <p className="text-sm leading-relaxed">{content}</p>
          </div>
          <span className="text-xs text-stone-500 mt-1 px-1">{formatTime(timestamp)}</span>
        </div>
      </div>
    )
  }

  // Assistant message - left aligned like iMessage
  if (type === 'assistant') {
    const respondingKB = availableKBs.find((kb) => selectedKBs.includes(kb.id)) || availableKBs[0]

    // Get dupe name for display
    const getDupeName = () => {
      if (!respondingKB) return 'Assistant'

      // For own KBs, show "You"
      if (respondingKB.is_own) {
        return respondingKB.owner_display_name || 'You'
      }

      // For shared KBs, show the owner's name
      return respondingKB.owner_display_name || respondingKB.owner || 'Assistant'
    }

    return (
      <div className="flex justify-start items-end gap-2 mb-4">
        <AssistantAvatar size={32} />
        <div className="flex flex-col items-start max-w-[75%]">
          {/* Dupe name - subtle header */}
          <div className="text-xs text-stone-500 mb-1 px-1">{getDupeName()}</div>

          <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-2xl rounded-bl-md shadow-sm">
            <div className="px-4 py-3">
              <div className="text-stone-700 leading-relaxed text-sm">
                {content ? (
                  renderMessageWithCitations(content)
                ) : message.isStreaming ? (
                  // Show dots only when streaming but no content yet
                  <div className="flex items-center space-x-1">
                    <div className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"></div>
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.2s' }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.4s' }}
                    ></div>
                  </div>
                ) : null}
              </div>

              {/* Citations indicator */}
              {citations && citations.length > 0 && (
                <div className="flex items-center gap-2 mt-3 pt-2 border-t border-stone-200/50">
                  <div
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: '#62add1' }}
                  ></div>
                  <span className="text-xs text-stone-500">
                    {citations.length} source{citations.length !== 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          <span className="text-xs text-stone-500 mt-1 px-1">{formatTime(timestamp)}</span>
        </div>
      </div>
    )
  }

  return null
}

ChatMessage.propTypes = {
  message: PropTypes.shape({
    id: PropTypes.number.isRequired,
    type: PropTypes.oneOf(['user', 'assistant', 'error']).isRequired,
    content: PropTypes.string.isRequired,
    citations: PropTypes.array,
    isStreaming: PropTypes.bool,
    timestamp: PropTypes.instanceOf(Date).isRequired
  }).isRequired,
  onHoverCitation: PropTypes.func.isRequired,
  availableKBs: PropTypes.array.isRequired,
  selectedKBs: PropTypes.array.isRequired
}
