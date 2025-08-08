import { useState } from 'react'
import { FiEdit3, FiSave, FiX, FiPlus, FiInfo, FiTrash2 } from 'react-icons/fi'
import PropTypes from 'prop-types'

export default function EditableListPanel({ 
  title,
  description,
  defaultItems = [],
  placeholder = "Enter text...",
  defaultNewItemText = 'New item',
  showQuotes = false
}) {
  const [items, setItems] = useState(defaultItems)
  const [editingText, setEditingText] = useState('')

  const handleEdit = (id) => {
    const item = items.find(item => item.id === id)
    setEditingText(item.text)
    setItems(prev => prev.map(item => 
      item.id === id ? { ...item, isEditing: true } : { ...item, isEditing: false }
    ))
  }

  const handleSave = (id) => {
    setItems(prev => prev.map(item => 
      item.id === id ? { ...item, text: editingText, isEditing: false } : item
    ))
    setEditingText('')
  }

  const handleCancel = (id) => {
    setItems(prev => prev.map(item => 
      item.id === id ? { ...item, isEditing: false } : item
    ))
    setEditingText('')
  }

  const handleDelete = (id) => {
    setItems(prev => prev.filter(item => item.id !== id))
  }

  const handleAddMore = () => {
    const newId = Math.max(...items.map(item => item.id), 0) + 1
    const newItem = {
      id: newId,
      text: defaultNewItemText,
      isEditing: true
    }
    setItems(prev => [...prev, newItem])
    setEditingText(defaultNewItemText)
  }

  return (
    <div>
      <div className="w-full bg-white border border-stone-800 rounded-lg" style={{ borderWidth: '1px' }}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-800">
          <h2 className="text-lg font-medium text-stone-900">{title}</h2>
        </div>

        {/* Items List */}
        <div>
          {items.map((item, index) => {
            const isLast = index === items.length - 1

            return (
              <div key={item.id}>
                <div className="px-6 py-6 flex items-center justify-between">
                  {/* Left side - Question */}
                  <div className="flex-1 mr-4">
                    {item.isEditing ? (
                      <textarea
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-stone-800 focus:border-stone-800 transition-all text-stone-900 text-base resize-none"
                        rows={2}
                        placeholder={placeholder}
                      />
                    ) : (
                      <p className="text-base text-stone-700 leading-relaxed">
                        {showQuotes ? `"${item.text}"` : item.text}
                      </p>
                    )}
                  </div>

                  {/* Right side - Action Buttons */}
                  <div className="flex-shrink-0">
                    {item.isEditing ? (
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleSave(item.id)}
                          className="flex items-center space-x-1 px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors text-xs font-medium"
                        >
                          <FiSave size={12} />
                          <span>Save</span>
                        </button>
                        <button
                          onClick={() => handleCancel(item.id)}
                          className="flex items-center space-x-1 px-3 py-1.5 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-lg transition-colors text-xs font-medium"
                        >
                          <FiX size={12} />
                          <span>Cancel</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => handleEdit(item.id)}
                          className="text-stone-800 hover:text-stone-600 transition-colors"
                        >
                          <FiEdit3 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="text-stone-800 hover:text-stone-600 transition-colors"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Separator line */}
                {!isLast && (
                  <div className="border-b border-stone-800 mx-6"></div>
                )}
              </div>
            )
          })}

          {/* Add More Button */}
          <div className="px-6 py-6">
            <button
              onClick={handleAddMore}
              className="flex items-center space-x-3 text-stone-800 hover:text-stone-600 transition-colors"
            >
              <div className="w-4 h-4 rounded-full bg-stone-800 text-white flex items-center justify-center">
                <FiPlus size={10} />
              </div>
              <span className="text-lg font-medium">Add More</span>
            </button>
          </div>
        </div>
      </div>

      {/* Info section outside the box */}
      {description && (
        <div className="flex items-center space-x-2 mt-3 px-2">
          <FiInfo className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
          <p className="text-sm text-stone-500 font-light leading-relaxed">
            {description}
          </p>
        </div>
      )}
    </div>
  )
} 

EditableListPanel.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  defaultItems: PropTypes.arrayOf(PropTypes.object),
  placeholder: PropTypes.string,
  defaultNewItemText: PropTypes.string,
  showQuotes: PropTypes.bool
}