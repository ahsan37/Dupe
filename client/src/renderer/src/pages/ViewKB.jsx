import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useKnowledgeItems } from '../hooks/useKnowledgeItems'
import ShareDupeModal from '../components/ShareDupeModal'

import {
  FiArrowLeft,
  FiTrash2,
  FiShare2,
  FiDownload,
  FiFileText,
  FiCalendar,
  FiX,
  FiMaximize2,
  FiSearch,
  FiEdit2,
  FiCheck,
  FiXCircle
} from 'react-icons/fi'

export default function ViewKB() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { knowledgeBases, deleteKnowledgeBase, updateKnowledgeBase, loading: kbLoading, isUpdating: kbUpdating} = useKnowledgeBases()
  const { knowledgeItems, deleteKnowledgeItem, loading: itemsLoading, updateKnowledgeItem, isUpdating: itemUpdating, isDeleting} = useKnowledgeItems(id)

  // Simple state management
  const [selectedItem, setSelectedItem] = useState(null)
  const [showContentModal, setShowContentModal] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  
  // Confirmation modal state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [itemToDelete, setItemToDelete] = useState(null)
  const [deleteError, setDeleteError] = useState(null)
  const [showDeleteKBConfirm, setShowDeleteKBConfirm] = useState(false)
  const [kbDeleteError, setKbDeleteError] = useState(null)

  // Editing state management
  const [editingKBTitle, setEditingKBTitle] = useState(false)
  const [editedKBTitle, setEditedKBTitle] = useState('')
  const [editingItem, setEditingItem] = useState(null)
  const [editedItemTitle, setEditedItemTitle] = useState('')
  const [editedItemContent, setEditedItemContent] = useState('')

  // Modal editing state
  const [editingInModal, setEditingInModal] = useState(false)
  const [modalEditTitle, setModalEditTitle] = useState('')
  const [modalEditContent, setModalEditContent] = useState('')

  // Find the current KB from the list
  const kb = knowledgeBases.find((kb) => kb.id === id)
  const loading = kbLoading || itemsLoading

  // Filter knowledge items based on search
  const filteredItems = knowledgeItems.filter(
    (item) =>
      !searchTerm ||
      item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.raw_text?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleDeleteKB = () => {
    setKbDeleteError(null)
    setShowDeleteKBConfirm(true)
  }

  const confirmDeleteKB = async () => {
    try {
      await deleteKnowledgeBase(id)
      navigate('/kbmanager')
    } catch (err) {
      console.error('Error deleting KB:', err)
      setKbDeleteError(err.message)
    }
  }

  const cancelDeleteKB = () => {
    setShowDeleteKBConfirm(false)
    setKbDeleteError(null)
  }

  const handleDeleteItem = (item) => {
    setItemToDelete(item)
    setDeleteError(null)
    setShowDeleteConfirm(true)
  }

  const confirmDeleteItem = async () => {
    if (!itemToDelete) return

    try {
      await deleteKnowledgeItem(itemToDelete.id)
      console.log('Item deleted successfully')
      setShowDeleteConfirm(false)
      setItemToDelete(null)
      setDeleteError(null)
      
      // Close content modal if the deleted item was being viewed
      if (selectedItem?.id === itemToDelete.id) {
        closeContentModal()
      }
    } catch (err) {
      console.error('Error deleting item:', err)
      setDeleteError(err.message)
    }
  }

  const cancelDeleteItem = () => {
    setShowDeleteConfirm(false)
    setItemToDelete(null)
    setDeleteError(null)
  }

  // KB Title editing functions
  const startEditingKBTitle = () => {
    setEditedKBTitle(kb.name)
    setEditingKBTitle(true)
  }

  const saveKBTitle = async () => {
    if (editedKBTitle.trim() === '' || editedKBTitle === kb.name) {
      setEditingKBTitle(false)
      return
    }

    try {
      await updateKnowledgeBase(id, { name: editedKBTitle.trim() })
      setEditingKBTitle(false)
    } catch (err) {
      console.error('Error updating KB title:', err)
      alert('Failed to update knowledge base title: ' + err.message)
    }
  }

  const cancelKBTitleEdit = () => {
    setEditedKBTitle('')
    setEditingKBTitle(false)
  }

  // Item editing functions
  const startEditingItem = (item) => {
    setEditingItem(item.id)
    setEditedItemTitle(item.title || '')
    setEditedItemContent(item.raw_text || '')
  }

  const saveItemEdit = async () => {
    if (!editingItem) return

    const originalItem = knowledgeItems.find((item) => item.id === editingItem)
    if (!originalItem) return

    // Check if anything actually changed
    const titleChanged = editedItemTitle !== (originalItem.title || '')
    const contentChanged = editedItemContent !== (originalItem.raw_text || '')

    if (!titleChanged && !contentChanged) {
      cancelItemEdit()
      return
    }

    try {
      const updates = {}
      if (titleChanged) updates.title = editedItemTitle.trim()
      if (contentChanged) updates.raw_text = editedItemContent.trim()

      await updateKnowledgeItem(editingItem, updates)
      cancelItemEdit()
    } catch (err) {
      console.error('Error updating item:', err)
      alert('Failed to update content: ' + err.message)
    }
  }

  const cancelItemEdit = () => {
    setEditingItem(null)
    setEditedItemTitle('')
    setEditedItemContent('')
  }

  // Modal editing functions
  const startModalEdit = () => {
    if (!selectedItem) return
    setModalEditTitle(selectedItem.title || '')
    setModalEditContent(selectedItem.raw_text || '')
    setEditingInModal(true)
  }

  const saveModalEdit = async () => {
    if (!selectedItem) return

    // Check if anything actually changed
    const titleChanged = modalEditTitle !== (selectedItem.title || '')
    const contentChanged = modalEditContent !== (selectedItem.raw_text || '')

    if (!titleChanged && !contentChanged) {
      cancelModalEdit()
      return
    }

    try {
      const updates = {}
      if (titleChanged) updates.title = modalEditTitle.trim()
      if (contentChanged) updates.raw_text = modalEditContent.trim()

      await updateKnowledgeItem(selectedItem.id, updates)
      // Update the selectedItem with new data for immediate UI feedback
      const updatedItem = { ...selectedItem, ...updates }
      setSelectedItem(updatedItem)
      setEditingInModal(false)
    } catch (err) {
      console.error('Error updating item in modal:', err)
      alert('Failed to update content: ' + err.message)
    }
  }

  const cancelModalEdit = () => {
    setEditingInModal(false)
    setModalEditTitle('')
    setModalEditContent('')
  }

  const handleViewContent = (item) => {
    setSelectedItem(item)
    setShowContentModal(true)
    // Reset modal editing state when opening
    setEditingInModal(false)
    setModalEditTitle('')
    setModalEditContent('')
  }

  const closeContentModal = () => {
    setShowContentModal(false)
    setSelectedItem(null)
    // Reset modal editing state when closing
    setEditingInModal(false)
    setModalEditTitle('')
    setModalEditContent('')
  }

  const getSourceTypeIcon = (sourceType) => {
    switch (sourceType) {
      case 'email':
        return '📧'
      case 'slack':
        return '💬'
      case 'notes':
        return '📝'
      case 'files':
        return '📁'
      case 'text_note':
        return '📄'
      default:
        return '📋'
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 flex items-center justify-center">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-stone-800"></div>
      </div>
    )
  }

  if (!kb) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
            <h2 className="text-base font-medium text-stone-900 mb-2">Knowledge base not found</h2>
            <p className="text-stone-700 text-sm mb-4">
              The knowledge base you are looking for does not exist or you do not have access to it.
            </p>
            <button
              onClick={() => navigate('/kbmanager')}
              className="flex items-center space-x-2 text-stone-700 hover:text-stone-900 text-sm font-medium"
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>Back to Knowledge Bases</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate('/kbmanager')}
            className="flex items-center space-x-2 text-stone-600 hover:text-stone-900 transition-colors"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to Knowledge Bases</span>
          </button>

          {kb && (
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate(`/kb/${id}/add-content`)}
                className="flex items-center space-x-2 px-4 py-2 bg-stone-800 text-white rounded-lg hover:bg-stone-900 transition-colors text-sm font-medium"
              >
                <FiDownload className="w-4 h-4" />
                <span>Add Content</span>
              </button>
              <button
                onClick={() => setShowShareModal(true)}
                className="flex items-center space-x-2 px-3 py-2 text-stone-700 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
              >
                <FiShare2 className="w-4 h-4" />
                <span>Share</span>
              </button>
              <button
                onClick={handleDeleteKB}
                className="flex items-center space-x-2 px-3 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors text-sm font-medium"
              >
                <FiTrash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Knowledge Base Header */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6 mb-6">
          <div className="flex items-start">
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                {editingKBTitle ? (
                  <div className="flex items-center space-x-2 flex-1">
                    <input
                      type="text"
                      value={editedKBTitle}
                      onChange={(e) => setEditedKBTitle(e.target.value)}
                      className="text-2xl font-medium text-stone-900 bg-transparent border-b-2 border-stone-300 focus:border-stone-800 focus:outline-none flex-1"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveKBTitle()
                        if (e.key === 'Escape') cancelKBTitleEdit()
                      }}
                    />
                    <button
                      onClick={saveKBTitle}
                      disabled={kbUpdating}
                      className="p-1 text-green-600 hover:text-green-800 disabled:opacity-50"
                    >
                      {kbUpdating ? (
                        <div className="w-4 h-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <FiCheck className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={cancelKBTitleEdit}
                      className="p-1 text-stone-500 hover:text-stone-700"
                    >
                      <FiXCircle className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <h1 className="text-2xl font-medium text-stone-900">{kb.name}</h1>
                    <button
                      onClick={startEditingKBTitle}
                      className="p-1 text-stone-400 hover:text-stone-600 transition-colors"
                    >
                      <FiEdit2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {kb.description && <p className="text-stone-600 mb-4">{kb.description}</p>}

              <div className="flex items-center space-x-6 text-sm text-stone-500">
                <div className="flex items-center space-x-2">
                  <FiFileText className="w-4 h-4" />
                  <span>{knowledgeItems.length} items</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiCalendar className="w-4 h-4" />
                  <span>
                    Updated {new Date(kb.updated_at || kb.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl">
          <div className="p-6 border-b border-stone-200/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <h3 className="font-medium text-stone-900 text-base">Content Library</h3>
              </div>
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <FiSearch className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    placeholder="Search content..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-stone-800 focus:border-transparent"
                  />
                </div>
                {/* <button
                  onClick={() => navigate(`/kb/${id}/add-content`)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors text-sm font-medium text-white bg-stone-800 hover:bg-stone-900"
                >
                  <FiDownload className="w-4 h-4" />
                  <span>Add Content</span>
                </button> */}
              </div>
            </div>
          </div>
          <div className="p-6">
            {filteredItems.length > 0 ? (
              <div className="space-y-3">
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 border border-stone-200/60 rounded-lg transition-colors ${
                      editingItem === item.id ? 'bg-stone-50' : 'hover:bg-stone-50/40'
                    }`}
                  >
                    {editingItem === item.id ? (
                      // Edit mode
                      <div className="space-y-4">
                        <div className="flex items-center space-x-3">
                          <span className="text-lg">{getSourceTypeIcon(item.source_type)}</span>
                          <div className="flex-1">
                            <input
                              type="text"
                              value={editedItemTitle}
                              onChange={(e) => setEditedItemTitle(e.target.value)}
                              placeholder="Content Title"
                              className="w-full font-medium text-stone-900 text-sm bg-white border border-stone-300 rounded px-3 py-2 focus:ring-2 focus:ring-stone-800 focus:border-transparent"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700 mb-2">
                            Content
                          </label>
                          <textarea
                            value={editedItemContent}
                            onChange={(e) => setEditedItemContent(e.target.value)}
                            rows={6}
                            className="w-full text-sm text-stone-800 bg-white border border-stone-300 rounded px-3 py-2 focus:ring-2 focus:ring-stone-800 focus:border-transparent resize-none"
                            placeholder="Enter content..."
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="text-xs text-stone-500">
                            Added{' '}
                            {new Date(item.created_at || item.ingested_at).toLocaleDateString()}
                          </div>
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={cancelItemEdit}
                              className="px-3 py-1 text-xs text-stone-600 border border-stone-300 rounded hover:bg-stone-100 transition-colors"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={saveItemEdit}
                              disabled={itemUpdating}
                              className="px-3 py-1 text-xs text-white bg-stone-800 rounded hover:bg-stone-900 disabled:opacity-50 transition-colors"
                            >
                              {itemUpdating ? 'Saving...' : 'Save'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      // View mode
                      <div
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() => handleViewContent(item)}
                      >
                        <div className="flex items-center space-x-3">
                          <span className="text-lg">{getSourceTypeIcon(item.source_type)}</span>
                          <div>
                            <p className="font-medium text-stone-900 text-sm">
                              {item.title || 'Untitled Content'}
                            </p>
                            <p className="text-xs text-stone-500">
                              Added{' '}
                              {new Date(item.created_at || item.ingested_at).toLocaleDateString()}
                              {item.raw_text &&
                                ` • ${Math.round(item.raw_text.length / 100) * 100} chars`}
                            </p>
                            {item.raw_text && (
                              <p className="text-xs text-stone-400 mt-1 truncate max-w-md">
                                {item.raw_text.substring(0, 120)}...
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation()
                              startEditingItem(item)
                            }}
                          >
                            <FiEdit2 className="w-4 h-4" />
                          </button>
                          <button
                            className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleViewContent(item)
                            }}
                          >
                            <FiMaximize2 className="w-4 h-4" />
                          </button>
                          <button
                            className="p-2 text-red-400 hover:text-red-600 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteItem(item)
                            }}
                          >
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : knowledgeItems.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <FiFileText className="w-8 h-8 text-stone-400" />
                </div>
                <p className="text-stone-500 mb-4">No content in this knowledge base yet.</p>
                <button
                  onClick={() => navigate(`/kb/${id}/add-content`)}
                  className="px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors bg-stone-800 hover:bg-stone-900"
                >
                  Add Your First Content
                </button>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <FiSearch className="w-8 h-8 text-stone-400" />
                </div>
                <p className="text-stone-500 mb-4">No content matches your search.</p>
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-sm text-stone-700 hover:text-stone-900 font-medium"
                >
                  Clear search
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content Modal - with inline editing capability */}
      {showContentModal && selectedItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-stone-200">
              <div className="flex items-center space-x-3">
                <span className="text-xl">{getSourceTypeIcon(selectedItem.source_type)}</span>
                <div className="flex-1">
                  {editingInModal ? (
                    <input
                      type="text"
                      value={modalEditTitle}
                      onChange={(e) => setModalEditTitle(e.target.value)}
                      placeholder="Content Title"
                      className="text-lg font-medium text-stone-900 bg-transparent border-b border-stone-300 focus:border-stone-800 focus:outline-none w-full"
                      autoFocus
                    />
                  ) : (
                    <h2 className="text-lg font-medium text-stone-900">
                      {selectedItem.title || 'Untitled Content'}
                    </h2>
                  )}
                  <p className="text-sm text-stone-500 mt-1">
                    Added{' '}
                    {new Date(
                      selectedItem.created_at || selectedItem.ingested_at
                    ).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                {editingInModal ? (
                  <>
                    <button
                      onClick={saveModalEdit}
                      disabled={itemUpdating}
                      className="p-2 text-green-600 hover:text-green-800 disabled:opacity-50 transition-colors"
                    >
                      {itemUpdating ? (
                        <div className="w-5 h-5 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <FiCheck className="w-5 h-5" />
                      )}
                    </button>
                    <button
                      onClick={cancelModalEdit}
                      className="p-2 text-stone-500 hover:text-stone-700 transition-colors"
                    >
                      <FiXCircle className="w-5 h-5" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={startModalEdit}
                      className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
                    >
                      <FiEdit2 className="w-5 h-5" />
                    </button>
                    <button
                      onClick={closeContentModal}
                      className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
                    >
                      <FiX className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 scrollbar-hide">
              <div>
                <h3 className="text-sm font-medium text-stone-700 mb-3">Content</h3>
                {editingInModal ? (
                  <textarea
                    value={modalEditContent}
                    onChange={(e) => setModalEditContent(e.target.value)}
                    rows={12}
                    className="w-full text-sm text-stone-800 bg-stone-50 border border-stone-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-stone-800 focus:border-transparent resize-none"
                    placeholder="Enter content..."
                  />
                ) : (
                  <div className="bg-stone-50 rounded-lg p-4 max-h-96 overflow-y-auto scrollbar-hide">
                    {selectedItem.raw_text ? (
                      <pre className="text-sm text-stone-800 whitespace-pre-wrap font-sans leading-relaxed">
                        {selectedItem.raw_text}
                      </pre>
                    ) : (
                      <p className="text-sm text-stone-500 italic">No content available</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 p-6 border-t border-stone-200">
              {editingInModal ? (
                <>
                  <button
                    onClick={cancelModalEdit}
                    className="px-4 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={saveModalEdit}
                    disabled={itemUpdating}
                    className="px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium bg-stone-800 hover:bg-stone-900 disabled:opacity-50"
                  >
                    {itemUpdating ? 'Saving...' : 'Save Changes'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={closeContentModal}
                    className="px-4 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(selectedItem.raw_text || '')
                    }}
                    className="px-4 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
                  >
                    Copy Content
                  </button>
                  <button
                    onClick={() => handleDeleteItem(selectedItem)}
                    className="px-4 py-2 text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium"
                  >
                    Delete
                  </button>
                  <button
                    onClick={startModalEdit}
                    className="px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium bg-stone-800 hover:bg-stone-900"
                  >
                    Edit Content
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      <ShareDupeModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        preselectedKBId={id}
      />

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && itemToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <FiTrash2 className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-stone-900">Delete Content</h3>
                  <p className="text-sm text-stone-500">This action cannot be undone</p>
                </div>
              </div>

              <div className="mb-6">
                <p className="text-sm text-stone-700 mb-2">
                  Are you sure you want to delete this content?
                </p>
                <div className="bg-stone-50 rounded-lg p-3 border">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-lg">{getSourceTypeIcon(itemToDelete.source_type)}</span>
                    <p className="font-medium text-stone-900 text-sm">
                      {itemToDelete.title || 'Untitled Content'}
                    </p>
                  </div>
                  {itemToDelete.raw_text && (
                    <p className="text-xs text-stone-500 truncate">
                      {itemToDelete.raw_text.substring(0, 100)}...
                    </p>
                  )}
                </div>
              </div>

              {deleteError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-700">{deleteError}</p>
                </div>
              )}

              <div className="flex items-center justify-end space-x-3">
                <button
                  onClick={cancelDeleteItem}
                  className="px-4 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteItem}
                  disabled={isDeleting}
                  className="px-4 py-2 text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center space-x-2"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <FiTrash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KB Delete Confirmation Modal */}
      {showDeleteKBConfirm && kb && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <FiTrash2 className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-stone-900">Delete Knowledge Base</h3>
                  <p className="text-sm text-stone-500">This action cannot be undone</p>
                </div>
              </div>

              <div className="mb-6">
                <p className="text-sm text-stone-700 mb-3">
                  Are you sure you want to delete this knowledge base? This will permanently remove:
                </p>
                <ul className="text-sm text-stone-600 space-y-1 mb-4">
                  <li>• All {knowledgeItems.length} content items</li>
                  <li>• All vector embeddings in Pinecone</li>
                  <li>• All sharing permissions</li>
                  <li>• The knowledge base itself</li>
                </ul>
                <div className="bg-stone-50 rounded-lg p-3 border">
                  <p className="font-medium text-stone-900 text-sm">{kb.name}</p>
                  <p className="text-xs text-stone-500 mt-1">
                    Created {new Date(kb.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {kbDeleteError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-700">{kbDeleteError}</p>
                </div>
              )}

              <div className="flex items-center justify-end space-x-3">
                <button
                  onClick={cancelDeleteKB}
                  className="px-4 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteKB}
                  disabled={kbLoading}
                  className="px-4 py-2 text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center space-x-2"
                >
                  {kbLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <FiTrash2 className="w-4 h-4" />
                      <span>Delete Knowledge Base</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
