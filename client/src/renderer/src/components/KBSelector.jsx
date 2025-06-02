import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { FiChevronDown, FiDatabase } from 'react-icons/fi'
import KBSelectorModal from './KBSelectorModal'

export default function KBSelector({ selectedKBs, onSelectKBs, availableKBs }) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedKBNames, setSelectedKBNames] = useState([])

  // Get selected KB names
  useEffect(() => {
    const names = selectedKBs
      .map((id) => availableKBs.find((kb) => kb.id === id)?.name)
      .filter(Boolean)
    setSelectedKBNames(names)
  }, [selectedKBs, availableKBs])

  const getDisplayText = () => {
    if (selectedKBNames.length === 0) return 'Select Knowledge Base'
    if (selectedKBNames.length === 1) return selectedKBNames[0]
    return `${selectedKBNames.length} Knowledge Bases`
  }

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="inline-flex items-center bg-stone-50/80 backdrop-blur-xl text-stone-700 text-sm font-medium px-4 py-2.5 rounded-2xl border border-amber-100/50 shadow-sm hover:bg-stone-100/90 hover:shadow-md transition-all duration-200 hover:scale-[1.02] group"
        title={
          selectedKBNames.length > 0
            ? `Selected: ${selectedKBNames.join(', ')}`
            : 'Click to select knowledge bases'
        }
      >
        <FiDatabase
          size={16}
          className="mr-2 text-stone-500 group-hover:text-stone-700 transition-colors"
        />
        <span className="font-medium">{getDisplayText()}</span>
        <FiChevronDown
          size={16}
          className="ml-2 transition-transform duration-200 group-hover:rotate-180"
        />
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
      isShared: PropTypes.bool
    })
  ).isRequired
}
