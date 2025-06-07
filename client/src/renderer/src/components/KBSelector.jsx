import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { FiChevronDown } from 'react-icons/fi'
import KBSelectorModal from './KBSelectorModal'
import { useDupe } from '../hooks/useDupe'

export default function KBSelector({ selectedKBs, onSelectKBs, availableKBs }) {
  const { dupe } = useDupe()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedKBDetails, setSelectedKBDetails] = useState([])

  // Get selected KB details with owner information
  useEffect(() => {
    const details = selectedKBs
      .map((id) => availableKBs.find((kb) => kb.id === id))
      .filter(Boolean)
      .map((kb) => ({
        ...kb,
        // Only use owner_display_name for connected KBs, not for user's own KBs
        ownerName: kb.is_own ? 'My Dupe' : kb.owner_display_name || 'Unknown User',
        ownerAvatarUrl: kb.is_own ? dupe?.avatar_url : kb.owner_avatar_url
      }))
    setSelectedKBDetails(details)
  }, [selectedKBs, availableKBs, dupe?.avatar_url])

  const getDisplayText = () => {
    if (selectedKBDetails.length === 0) return 'Select Knowledge Base'

    // Group by owner for display
    const byOwner = selectedKBDetails.reduce((acc, kb) => {
      const owner = kb.ownerName
      if (!acc[owner]) acc[owner] = []
      acc[owner].push(kb)
      return acc
    }, {})

    const ownerEntries = Object.entries(byOwner)

    if (ownerEntries.length === 1) {
      const [owner, kbs] = ownerEntries[0]
      if (kbs.length === 1) {
        // Single KB from single owner: "You: Project Alpha"
        return `${owner}: ${kbs[0].name}`
      } else {
        // Multiple KBs from single owner: "You: 3 KBs"
        return `${owner}: ${kbs.length} Space${kbs.length !== 1 ? 's' : ''}`
      }
    } else {
      // Multiple owners: "3 from 2 people"
      const totalKBs = selectedKBDetails.length
      const totalOwners = ownerEntries.length
      return `${totalKBs} Space${totalKBs !== 1 ? 's' : ''} from ${totalOwners} people`
    }
  }

  const getTooltipText = () => {
    if (selectedKBDetails.length === 0) return 'Choose who to ask'

    // Group by owner for tooltip
    const byOwner = selectedKBDetails.reduce((acc, kb) => {
      const owner = kb.ownerName
      if (!acc[owner]) acc[owner] = []
      acc[owner].push(kb.name)
      return acc
    }, {})

    const ownerEntries = Object.entries(byOwner)
    if (ownerEntries.length === 1) {
      const [owner, kbNames] = ownerEntries[0]
      return `Asking ${owner}: ${kbNames.join(', ')}`
    }

    // Multiple owners
    return ownerEntries.map(([owner, kbNames]) => `${owner}: ${kbNames.join(', ')}`).join('\n')
  }

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="inline-flex items-center bg-stone-50/90 backdrop-blur-2xl text-stone-700 text-sm font-medium px-3 py-2 rounded-3xl border border-stone-500 shadow-sm hover:bg-stone-100/90 hover:shadow-md transition-all duration-300 group"
        title={getTooltipText()}
      >
        {/* Show avatars for selected owners */}
        {selectedKBDetails.length > 0 &&
          (() => {
            // Group by owner to show unique avatars
            const ownerGroups = selectedKBDetails.reduce((acc, kb) => {
              const ownerKey = kb.ownerName
              if (!acc[ownerKey]) {
                acc[ownerKey] = {
                  name: kb.ownerName,
                  avatarUrl: kb.ownerAvatarUrl,
                  count: 0
                }
              }
              acc[ownerKey].count++
              return acc
            }, {})

            const owners = Object.values(ownerGroups)

            return (
              <div className="flex -space-x-1 mr-3">
                {owners.slice(0, 3).map((owner, index) => (
                  <div key={owner.name} className="relative" style={{ zIndex: 10 - index }}>
                    <div
                      className="w-8 h-8 rounded-full border-2 overflow-hidden bg-white"
                      style={{ borderColor: '#62add1' }}
                    >
                      {owner.avatarUrl ? (
                        <img
                          src={owner.avatarUrl}
                          alt={owner.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{ backgroundColor: '#62add1' }}
                        >
                          <span className="text-white text-xs font-medium">
                            {owner.name?.charAt(0)?.toUpperCase() || 'U'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          })()}

        <div className="flex items-center space-x-.5">
          <span className="font-md text-md">{getDisplayText()}</span>
          <FiChevronDown
            size={16}
            className="text-gray-400 group-hover:text-gray-600 transition-colors duration-200"
          />
        </div>
      </button>

      <KBSelectorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        selectedKBs={selectedKBs}
        onSelectKBs={onSelectKBs}
        availableKBs={availableKBs}
      />
    </>
  )
}

KBSelector.propTypes = {
  selectedKBs: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSelectKBs: PropTypes.func.isRequired,
  availableKBs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      description: PropTypes.string,
      documentCount: PropTypes.number,
      owner: PropTypes.string,
      isPublic: PropTypes.bool,
      isShared: PropTypes.bool,
      is_own: PropTypes.bool,
      owner_display_name: PropTypes.string,
      owner_user_id: PropTypes.string,
      owner_avatar_url: PropTypes.string
    })
  ).isRequired
}
