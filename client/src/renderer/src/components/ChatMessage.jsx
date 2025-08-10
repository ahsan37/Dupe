import { useState } from 'react'
import PropTypes from 'prop-types'
import { FiAlertCircle, FiChevronUp, FiChevronDown } from 'react-icons/fi'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../hooks/useAuth'
import { useUserProfile } from '../hooks/useUserProfile'
import { useDupe } from '../hooks/useDupe'

export default function ChatMessage({ message, availableKBs, selectedKBs }) {
  const { user } = useAuth()
  const { profile } = useUserProfile()
  const { dupe } = useDupe()
  const { type, content, citations, timestamp, respondingKB, respondingKBs } = message

  // State for expanded citation (only one citation ID can be expanded at a time)
  const [expandedCitation, setExpandedCitation] = useState(null)

  // Format timestamp
  const formatTime = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(date)
  }

  // Parse citations from response text and get actual citation numbers used
  const getUsedCitationNumbers = (text) => {
    if (!text) return []
    const matches = text.match(/\[(\d+)\]/g) || []
    const citationNumbers = matches.map((match) => Number(match.replace(/[[\]]/g, '')))
    return [...new Set(citationNumbers)].sort((a, b) => a - b) // Remove duplicates and sort
  }

  // Get contributing dupes based on citations or fallback to selected KBs
  const getContributingDupes = () => {
    // Handle backward compatibility - convert old respondingKB to array format
    let allRespondingKBs = []

    if (respondingKBs && Array.isArray(respondingKBs)) {
      allRespondingKBs = respondingKBs
    } else if (respondingKB) {
      // Backward compatibility for old messages
      allRespondingKBs = [respondingKB]
    } else {
      // Fallback to current selection for very old messages
      allRespondingKBs = selectedKBs
        .map((kbId) => availableKBs.find((kb) => kb.id === kbId))
        .filter(Boolean)
    }

    // If no citations, return all responding KBs
    if (!citations || citations.length === 0) {
      return allRespondingKBs
    }

    // TODO: In the future, we could analyze citation metadata to determine
    // which specific KBs contributed to each citation. For now, we'll show
    // all selected KBs since the query was sent to all of them.
    return allRespondingKBs
  }

  const contributingDupes = getContributingDupes()

  // Group contributing dupes by owner for display
  const getUniqueOwners = () => {
    const ownerMap = new Map()

    contributingDupes.forEach((kb) => {
      let ownerKey, ownerInfo

      if (kb.is_own) {
        ownerKey = 'current_user'
        ownerInfo = {
          isOwn: true,
          displayName:
            dupe?.display_name ||
            profile?.display_name ||
            user?.user_metadata?.display_name ||
            'My Dupe',
          avatarUrl: profile?.avatar_url || null,
          kbs: []
        }
      } else {
        ownerKey = kb.owner_display_name || 'Unknown User'
        ownerInfo = {
          isOwn: false,
          displayName: kb.owner_display_name || 'Unknown User',
          avatarUrl: kb.owner_avatar_url || null,
          kbs: []
        }
      }

      if (!ownerMap.has(ownerKey)) {
        ownerMap.set(ownerKey, ownerInfo)
      }

      ownerMap.get(ownerKey).kbs.push(kb)
    })

    return Array.from(ownerMap.values())
  }

  const uniqueOwners = getUniqueOwners()

  const usedCitationNumbers = getUsedCitationNumbers(content)

  // Parse citations from response text
  const renderMessageWithCitations = (text) => {
    if (!text) return null

    const tokens = text.split(/(\[\d+\])/g)

    return tokens.map((token, idx) => {
      const match = token.match(/^\[(\d+)\]$/)
      if (match) {
        const citeId = Number(match[1])
        const isExpanded = expandedCitation === citeId
        const isAllExpanded = expandedCitation === 'all'

        const toggleCitation = () => {
          if (expandedCitation === citeId) {
            // If this specific citation is already expanded, collapse it
            setExpandedCitation(null)
          } else {
            // If this citation is not expanded (or all citations are shown), expand only this one
            setExpandedCitation(citeId)
          }
        }

        return (
          <span
            key={idx}
            className={`inline-flex items-center justify-center w-4 h-4 font-normal text-white rounded-full cursor-pointer hover:scale-110 transition-all duration-200 mx-1 hover:shadow-lg ${
              isExpanded
                ? 'ring-2 ring-stone-400 scale-110'
                : isAllExpanded
                  ? 'ring-1 ring-stone-300'
                  : ''
            }`}
            style={{
              backgroundColor: isExpanded
                ? 'rgb(41 37 36)'
                : isAllExpanded
                  ? 'rgb(68 64 60)'
                  : 'rgb(87 83 78)', // stone-800 for individual, stone-700 for all expanded, stone-600 for default
              fontSize: '10px'
            }}
            onClick={toggleCitation}
            title={`Click to ${isExpanded ? 'hide' : 'show'} citation ${isAllExpanded ? '(currently showing all)' : ''}`}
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
      style={{
        width: size,
        height: size,
        backgroundColor: '#62add1'
      }}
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
    // Create tooltip text for multiple contributors
    const getTooltipText = () => {
      if (uniqueOwners.length <= 1) return null

      const names = uniqueOwners
        .map((owner) => {
          if (owner.isOwn) {
            return 'My Dupe'
          }
          const name = owner.displayName
          return name.endsWith(' Dupe') ? name.slice(0, -5) + ' Dupe' : name
        })
        .join(', ')
      return `Response from: ${names}`
    }

    // Show multiple avatars if there are multiple contributing owners
    if (uniqueOwners.length > 1) {
      const visibleCount = Math.min(uniqueOwners.length, 3)
      const hasMoreIndicator = uniqueOwners.length > 3
      const totalAvatars = hasMoreIndicator ? 4 : visibleCount
      const containerWidth = size + (totalAvatars - 1) * (size * 0.6) // Better spacing calculation

      return (
        <div
          className="flex -space-x-2"
          style={{ width: containerWidth, height: size }}
          title={getTooltipText()}
        >
          {uniqueOwners.slice(0, 3).map((owner, index) => (
            <div
              key={owner.displayName}
              className={`rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2 relative`}
              style={{
                width: size * 0.8,
                height: size * 0.8,
                background: owner.avatarUrl
                  ? 'transparent'
                  : owner.isOwn
                    ? 'linear-gradient(to bottom right, #62add1, #4a8fb8)'
                    : 'linear-gradient(to bottom right, #78716c, #57534e)',
                borderColor: '#62add1',
                zIndex: 10 - index // Start from higher z-index
              }}
              title={owner.displayName}
            >
              {owner.avatarUrl ? (
                <img
                  src={owner.avatarUrl}
                  alt={owner.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-white text-xs font-bold">
                  {owner.displayName?.charAt(0).toUpperCase() || 'AI'}
                </span>
              )}
            </div>
          ))}
          {uniqueOwners.length > 3 && (
            <div
              className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2 bg-stone-600"
              style={{
                width: size * 0.8,
                height: size * 0.8,
                borderColor: '#62add1', // Consistent blue border
                zIndex: 7 // Higher than the background but lower than visible avatars
              }}
              title={`+${uniqueOwners.length - 3} more`}
            >
              <span className="text-white text-xs font-bold">+{uniqueOwners.length - 3}</span>
            </div>
          )}
        </div>
      )
    }

    // Single avatar for single owner (existing logic)
    const owner = uniqueOwners[0]
    if (!owner) return null

    return (
      <div
        className={`rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md border-2`}
        style={{
          width: size,
          height: size,
          background: owner.avatarUrl
            ? 'transparent'
            : owner.isOwn
              ? 'linear-gradient(to bottom right, #62add1, #4a8fb8)'
              : 'linear-gradient(to bottom right, #78716c, #57534e)',
          borderColor: '#62add1' // All responding dupes get blue border
        }}
      >
        {owner.avatarUrl ? (
          <img
            src={owner.avatarUrl}
            alt={owner.displayName}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-white text-sm font-bold">
            {owner.displayName?.charAt(0).toUpperCase() || 'AI'}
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
            className="text-white rounded-3xl rounded-br-md px-4 py-2 shadow-sm"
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

  if (type === 'assistant') {
    const getDupeName = () => {
      if (uniqueOwners.length === 0) return 'Assistant'

      if (uniqueOwners.length === 1) {
        const owner = uniqueOwners[0]
        return owner.displayName
      }

      // Multiple owners - show actual names
      const ownKBCount = uniqueOwners.filter((owner) => owner.isOwn).length
      const otherOwners = uniqueOwners.filter((owner) => !owner.isOwn)

      if (ownKBCount > 0 && otherOwners.length === 0) {
        return 'My Dupe'
      } else if (ownKBCount === 0 && otherOwners.length > 0) {
        if (otherOwners.length === 1) {
          return otherOwners[0].displayName
        } else {
          // Extract names, remove " Dupe" suffix if present, and join
          const names = otherOwners.map((owner) => {
            const name = owner.displayName
            return name.endsWith(' Dupe') ? name.slice(0, -5) : name
          })

          if (names.length <= 3) {
            return `${names.join(', ')} Dupe`
          } else {
            return `${names.slice(0, 2).join(', ')} +${names.length - 2} Dupe`
          }
        }
      } else {
        // Mix of own and others
        const otherNames = otherOwners.map((owner) => {
          const name = owner.displayName
          return name.endsWith(' Dupe') ? name.slice(0, -5) : name
        })

        if (otherNames.length === 0) {
          return 'My Dupe'
        } else if (otherNames.length <= 2) {
          return `My & ${otherNames.join(', ')} Dupe`
        } else {
          return `My, ${otherNames.slice(0, 1).join(', ')} +${otherNames.length - 1} Dupes`
        }
      }
    }

    return (
      <div className="flex justify-start items-end gap-2 mb-4">
        <AssistantAvatar size={32} />
        <div className="flex flex-col items-start max-w-[75%]">
          {/* Dupe name - subtle header */}
          <div className="text-xs text-stone-800 mb-1 px-1">{getDupeName()}</div>

          <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-3xl rounded-bl-md shadow-sm">
            <div className="px-4 py-2">
              <div className="text-stone-800 leading-relaxed text-sm whitespace-pre-wrap">
                {content ? (
                  renderMessageWithCitations(content)
                ) : message.isStreaming ? (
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

              {citations && citations.length > 0 && usedCitationNumbers.length > 0 && (
                <div
                  className="flex items-center justify-between mt-3 pt-2 border-t border-stone-200/50 cursor-pointer hover:bg-stone-50/60 -mx-4 px-4 py-2 rounded-lg transition-all duration-200 group"
                  onClick={() => {
                    if (expandedCitation === 'all') {
                      setExpandedCitation(null) // Collapse if all are already shown
                    } else {
                      setExpandedCitation('all') // Show all citations
                    }
                  }}
                  title={
                    expandedCitation === 'all'
                      ? 'Click to hide sources'
                      : 'Click to view all sources'
                  }
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-stone-800"></div>
                    <span className="text-xs text-stone-500 group-hover:text-stone-700 transition-colors duration-200">
                      {usedCitationNumbers.length} source
                      {usedCitationNumbers.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="text-xs text-stone-500 group-hover:text-stone-700 transition-colors duration-200 flex items-center gap-1">
                    {expandedCitation === 'all' ? (
                      <>
                        Hide{' '}
                        <motion.div
                          animate={{ rotate: 0 }}
                          initial={{ rotate: 180 }}
                          transition={{ duration: 0.2 }}
                        >
                          <FiChevronUp size={12} />
                        </motion.div>
                      </>
                    ) : (
                      <>
                        Show all{' '}
                        <motion.div
                          animate={{ rotate: 0 }}
                          initial={{ rotate: -180 }}
                          transition={{ duration: 0.2 }}
                        >
                          <FiChevronDown size={12} />
                        </motion.div>
                      </>
                    )}
                  </div>
                </div>
              )}

              <AnimatePresence mode="wait">
                {expandedCitation && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="mt-4 overflow-hidden"
                  >
                    <div className="space-y-3">
                      {expandedCitation === 'all'
                        ? // Show all citations with staggered animation
                          usedCitationNumbers.map((citeId, index) => {
                            const citation = citations[citeId - 1]
                            if (!citation) return null

                            const citationTitle =
                              citation.pineconeData?.title || citation.title || `Source ${citeId}`
                            const citationText =
                              citation.pineconeData?.snippet ||
                              citation.snippet ||
                              'No text available'

                            return (
                              <motion.div
                                key={citeId}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: 0.2,
                                  delay: index * 0.05,
                                  ease: 'easeOut'
                                }}
                                className="p-4 bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl shadow-sm"
                              >
                                <div className="flex items-start gap-3">
                                  <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm bg-stone-800">
                                    <span className="text-white text-xs font-medium">{citeId}</span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-medium text-stone-900 text-sm mb-2 leading-snug">
                                      {citationTitle}
                                    </h4>
                                    <p className="text-sm text-stone-700 leading-relaxed">
                                      {citationText}
                                    </p>
                                  </div>
                                </div>
                              </motion.div>
                            )
                          })
                        : (() => {
                            const citation = citations[expandedCitation - 1]
                            if (!citation) return null

                            const citationTitle =
                              citation.pineconeData?.title ||
                              citation.title ||
                              `Source ${expandedCitation}`
                            const citationText =
                              citation.pineconeData?.snippet ||
                              citation.snippet ||
                              'No text available'

                            return (
                              <motion.div
                                key={expandedCitation}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2, ease: 'easeOut' }}
                                className="p-4 bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl shadow-sm"
                              >
                                <div className="flex items-start gap-3">
                                  <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm bg-stone-800">
                                    <span className="text-white text-xs font-medium">
                                      {expandedCitation}
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-medium text-stone-900 text-sm mb-2 leading-snug">
                                      {citationTitle}
                                    </h4>
                                    <p className="text-sm text-stone-700 leading-relaxed">
                                      {citationText}
                                    </p>
                                  </div>
                                </div>
                              </motion.div>
                            )
                          })()}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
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
    timestamp: PropTypes.instanceOf(Date).isRequired,
    respondingKB: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
      is_own: PropTypes.bool,
      owner_display_name: PropTypes.string,
      owner_avatar_url: PropTypes.string,
      selectedKBs: PropTypes.arrayOf(PropTypes.string)
    }),
    respondingKBs: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string,
        name: PropTypes.string,
        is_own: PropTypes.bool,
        owner_display_name: PropTypes.string,
        owner_avatar_url: PropTypes.string,
        selectedKBs: PropTypes.arrayOf(PropTypes.string)
      })
    )
  }).isRequired,

  availableKBs: PropTypes.array.isRequired,
  selectedKBs: PropTypes.array.isRequired
}
