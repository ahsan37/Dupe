import { useState } from 'react'
import PropTypes from 'prop-types'
import { FiType, FiPlus, FiCheck, FiAlertCircle, FiX } from 'react-icons/fi'
import { textIngestionAPI } from '../api'

export default function TextInput({ onTextIngested, selectedKBs = [] }) {
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [validationError, setValidationError] = useState('')

  const handleTextChange = (e) => {
    const newText = e.target.value
    setText(newText)
    
    // Clear previous errors
    setError('')
    setSuccess('')
    
    // Validate text in real-time
    if (newText) {
      const validation = textIngestionAPI.validateText(newText)
      setValidationError(validation.valid ? '' : validation.error)
    } else {
      setValidationError('')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Validate inputs
    if (!text.trim()) {
      setError('Please enter some text to add')
      return
    }

    if (selectedKBs.length === 0) {
      setError('Please select at least one knowledge base')
      return
    }

    const validation = textIngestionAPI.validateText(text)
    if (!validation.valid) {
      setError(validation.error)
      return
    }

    setIsSubmitting(true)
    setError('')
    setSuccess('')

    try {
      console.log('Submitting text to knowledge bases:', selectedKBs)
      
      const result = await textIngestionAPI.ingestTextToKBs(
        text.trim(),
        selectedKBs,
        title.trim() || null
      )

      // Check results
      const successCount = result.results?.filter(r => r.success).length || 0
      const errorCount = result.results?.filter(r => !r.success).length || 0

      if (successCount > 0) {
        setSuccess(
          `Successfully added text to ${successCount} knowledge base${successCount !== 1 ? 's' : ''}` +
          (errorCount > 0 ? ` (${errorCount} failed)` : '')
        )
        
        // Clear form on success
        setText('')
        setTitle('')
        
        // Notify parent component
        if (onTextIngested) {
          onTextIngested(result)
        }
      } else {
        setError(`Failed to add text to knowledge bases: ${result.results?.[0]?.error || 'Unknown error'}`)
      }
    } catch (err) {
      console.error('Text ingestion error:', err)
      setError(err.message || 'Failed to add text. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClear = () => {
    setText('')
    setTitle('')
    setError('')
    setSuccess('')
    setValidationError('')
  }

  const getCharacterCount = () => text.length
  const getCharacterCountColor = () => {
    const count = getCharacterCount()
    if (count > 50000) return 'text-red-600'
    if (count > 25000) return 'text-amber-600'
    return 'text-stone-500'
  }

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-stone-100 rounded-lg">
          <FiType className="w-5 h-5 text-stone-600" />
        </div>
        <div>
          <h3 className="font-medium text-stone-900">Add Text Content</h3>
          <p className="text-sm text-stone-600">
            Add notes, documentation, or any text content to your knowledge bases
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title Input */}
        <div>
          <label htmlFor="text-title" className="block text-sm font-medium text-stone-700 mb-2">
            Title (optional)
          </label>
          <input
            id="text-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter a title for this content..."
            className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-500 focus:border-stone-500 transition-all text-sm"
            disabled={isSubmitting}
          />
        </div>

        {/* Text Input */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="text-content" className="block text-sm font-medium text-stone-700">
              Text Content
            </label>
            <span className={`text-xs ${getCharacterCountColor()}`}>
              {textIngestionAPI.formatTextLength(getCharacterCount())}
            </span>
          </div>
          <textarea
            id="text-content"
            value={text}
            onChange={handleTextChange}
            placeholder="Paste or type your text content here..."
            className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-500 focus:border-stone-500 transition-all text-sm resize-none"
            rows={8}
            disabled={isSubmitting}
          />
          {text && (
            <div className="mt-2 p-3 bg-stone-50 rounded-lg">
              <p className="text-xs text-stone-600 mb-1">Preview:</p>
              <p className="text-sm text-stone-700">
                {textIngestionAPI.getTextPreview(text, 200)}
              </p>
            </div>
          )}
        </div>

        {/* Validation Error */}
        {validationError && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
            <FiAlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <p className="text-red-700 text-sm">{validationError}</p>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
            <FiAlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {/* Success Message */}
        {success && (
          <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
            <FiCheck className="w-4 h-4 text-green-600 flex-shrink-0" />
            <p className="text-green-700 text-sm">{success}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-2">
          <div className="text-sm text-stone-500">
            {selectedKBs.length > 0 ? (
              `Will be added to ${selectedKBs.length} knowledge base${selectedKBs.length !== 1 ? 's' : ''}`
            ) : (
              'Select knowledge bases above to add content'
            )}
          </div>
          
          <div className="flex items-center gap-3">
            {(text || title) && (
              <button
                type="button"
                onClick={handleClear}
                disabled={isSubmitting}
                className="flex items-center gap-2 px-4 py-2 text-stone-600 hover:text-stone-800 hover:bg-stone-100 rounded-lg transition-colors text-sm font-medium disabled:opacity-50"
              >
                <FiX size={16} />
                Clear
              </button>
            )}
            
            <button
              type="submit"
              disabled={isSubmitting || !text.trim() || selectedKBs.length === 0 || validationError}
              className="flex items-center gap-2 px-6 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Adding...
                </>
              ) : (
                <>
                  <FiPlus size={16} />
                  Add Text
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

TextInput.propTypes = {
  onTextIngested: PropTypes.func,
  selectedKBs: PropTypes.arrayOf(PropTypes.string)
} 