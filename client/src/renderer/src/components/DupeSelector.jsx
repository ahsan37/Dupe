import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { FiChevronDown } from 'react-icons/fi'
import DupeSelectorModal from './DupeSelectorModal'
import { useDupe } from '../hooks/useDupe'

export default function DupeSelector({ selectedDupes, onSelectDupes, availableKBs }) {
  const { dupe } = useDupe()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [availableDupes, setAvailableDupes] = useState([])

  // Process available KBs to get available dupes
  useEffect(() => {
    const dupeMap = new Map()
    
    availableKBs.forEach((kb) => {
      let dupeKey, dupeName, dupeAvatarUrl
      
      if (kb.is_own) {
        dupeKey = 'my-dupe'
        dupeName = 'My Dupe'
        dupeAvatarUrl = dupe?.avatar_url
      } else {
        dupeKey = kb.owner_user_id || kb.owner_display_name || 'unknown'
        dupeName = kb.owner_display_name || 'Unknown User'
        dupeAvatarUrl = kb.owner_avatar_url
      }

      if (!dupeMap.has(dupeKey)) {
        dupeMap.set(dupeKey, {
          id: dupeKey,
          name: dupeName,
          avatarUrl: dupeAvatarUrl,
          isOwn: kb.is_own,
          kbCount: 0,
          kbs: []
        })
      }

      const dupeData = dupeMap.get(dupeKey)
      dupeData.kbCount++
      dupeData.kbs.push(kb)
    })

    // Sort dupes - current user first, then by name
    const dupes = Array.from(dupeMap.values()).sort((a, b) => {
      if (a.isOwn && !b.isOwn) return -1
      if (!a.isOwn && b.isOwn) return 1
      return a.name.localeCompare(b.name)
    })

    setAvailableDupes(dupes)
  }, [availableKBs, dupe?.avatar_url])

  const getDisplayText = () => {
    if (selectedDupes.length === 0) return 'Select Dupes'

    const selectedDupeDetails = selectedDupes
      .map(dupeId => availableDupes.find(d => d.id === dupeId))
      .filter(Boolean)

    if (selectedDupeDetails.length === 1) {
      const selectedDupe = selectedDupeDetails[0]
      return selectedDupe.name
    } else {
      return `${selectedDupeDetails.length} Dupes`
    }
  }

  const getTooltipText = () => {
    if (selectedDupes.length === 0) return 'Choose which dupes to ask'

    const selectedDupeDetails = selectedDupes
      .map(dupeId => availableDupes.find(d => d.id === dupeId))
      .filter(Boolean)

    return selectedDupeDetails.map(dupe => dupe.name).join('\n')
  }

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="inline-flex items-center bg-stone-50/90 backdrop-blur-2xl text-stone-700 text-sm font-medium px-3 py-2 rounded-3xl border border-stone-500 shadow-sm hover:bg-stone-100/90 hover:shadow-md transition-all duration-300 group"
        title={getTooltipText()}
      >
        {/* Show avatars for selected dupes */}
        {selectedDupes.length > 0 && (
          <div className="flex -space-x-1 mr-3">
            {selectedDupes.slice(0, 3).map((dupeId, index) => {
              const dupeData = availableDupes.find(d => d.id === dupeId)
              if (!dupeData) return null
              
              return (
                <div key={dupeId} className="relative" style={{ zIndex: 10 - index }}>
                  <div
                    className="w-8 h-8 rounded-full border-2 overflow-hidden bg-white"
                    style={{ borderColor: '#62add1' }}
                  >
                    {dupeData.avatarUrl ? (
                      <img
                        src={dupeData.avatarUrl}
                        alt={dupeData.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{ backgroundColor: '#62add1' }}
                      >
                        <span className="text-white text-xs font-medium">
                          {dupeData.name?.charAt(0)?.toUpperCase() || 'U'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
            {selectedDupes.length > 3 && (
              <div className="relative" style={{ zIndex: 7 }}>
                <div
                  className="w-8 h-8 rounded-full border-2 bg-stone-200 flex items-center justify-center"
                  style={{ borderColor: '#62add1' }}
                >
                  <span className="text-stone-600 text-xs font-medium">
                    +{selectedDupes.length - 3}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center space-x-.5">
          <span className="font-md text-md">{getDisplayText()}</span>
          <FiChevronDown
            size={16}
            className="text-gray-400 group-hover:text-gray-600 transition-colors duration-200"
          />
        </div>
      </button>

      <DupeSelectorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        selectedDupes={selectedDupes}
        onSelectDupes={onSelectDupes}
        availableDupes={availableDupes}
      />
    </>
  )
}

DupeSelector.propTypes = {
  selectedDupes: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSelectDupes: PropTypes.func.isRequired,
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