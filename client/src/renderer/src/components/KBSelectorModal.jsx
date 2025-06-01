import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import { FiSearch, FiX, FiCheck, FiDatabase } from 'react-icons/fi';

export default function KBSelectorModal({ isOpen, onClose, selectedKBs, onSelectKBs, availableKBs }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [tempSelectedKBs, setTempSelectedKBs] = useState(selectedKBs);
  const searchInputRef = useRef(null);

  // Focus search input when modal opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  // Reset temp selection when modal opens
  useEffect(() => {
    if (isOpen) {
      setTempSelectedKBs(selectedKBs);
    }
  }, [isOpen, selectedKBs]);

  const handleCancel = () => {
    onClose();
    setSearchQuery('');
  };

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        handleCancel();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredKBs = availableKBs.filter(kb =>
    kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    kb.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleToggleKB = (kbId) => {
    setTempSelectedKBs(prev => {
      if (prev.includes(kbId)) {
        return prev.filter(id => id !== kbId);
      } else {
        return [...prev, kbId];
      }
    });
  };

  const handleApply = () => {
    onSelectKBs(tempSelectedKBs);
    onClose();
    setSearchQuery('');
  };

  return createPortal(
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] animate-in fade-in duration-200"
        onClick={handleCancel}
      />
      
      {/* Modal */}
      <div className="fixed inset-0 flex items-center justify-center z-[110] p-4">
        <div 
          className="bg-white/95 backdrop-blur-2xl rounded-3xl shadow-2xl border border-white/40 max-w-2xl w-full max-h-[80vh] flex flex-col animate-in slide-in-from-bottom-4 duration-300"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-6 border-b border-slate-200/50">
            <h2 className="text-2xl font-semibold text-slate-900">Select Knowledge Bases</h2>
            <button
              onClick={handleCancel}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors duration-200"
            >
              <FiX size={20} className="text-slate-500" />
            </button>
          </div>

          {/* Search bar */}
          <div className="px-8 py-4 border-b border-slate-200/50">
            <div className="relative">
              <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search knowledge bases..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-slate-50/50 border border-slate-200/50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/50 transition-all duration-200"
              />
            </div>
          </div>

          {/* KB List */}
          <div className="flex-1 overflow-y-auto px-8 py-4">
            {filteredKBs.length === 0 ? (
              <div className="text-center py-12">
                <FiDatabase className="mx-auto mb-4 text-slate-300" size={48} />
                <p className="text-slate-500">No knowledge bases found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredKBs.map((kb) => {
                  const isSelected = tempSelectedKBs.includes(kb.id);
                  return (
                    <div
                      key={kb.id}
                      onClick={() => handleToggleKB(kb.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all duration-200 hover:scale-[1.01] ${
                        isSelected 
                          ? 'border-blue-500/50 bg-gradient-to-r from-blue-50/50 to-cyan-50/50' 
                          : 'border-slate-200/50 bg-white/50 hover:border-slate-300/50 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-medium text-slate-900 mb-1">{kb.name}</h3>
                          {kb.description && (
                            <p className="text-sm text-slate-600">{kb.description}</p>
                          )}
                          <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                            {kb.documentCount && (
                              <span>{kb.documentCount} documents</span>
                            )}
                            {kb.owner && (
                              <span>By {kb.owner}</span>
                            )}
                            {kb.isPublic && (
                              <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full">Public</span>
                            )}
                            {kb.isShared && (
                              <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">Shared</span>
                            )}
                          </div>
                        </div>
                        <div className={`ml-4 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                          isSelected 
                            ? 'bg-blue-500 border-blue-500' 
                            : 'border-slate-300 bg-white'
                        }`}>
                          {isSelected && <FiCheck className="text-white" size={14} />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-8 py-6 border-t border-slate-200/50 flex items-center justify-between">
            <div className="text-sm text-slate-600">
              {tempSelectedKBs.length} knowledge base{tempSelectedKBs.length !== 1 ? 's' : ''} selected
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCancel}
                className="px-6 py-2.5 text-slate-700 hover:bg-slate-100 rounded-xl transition-all duration-200"
              >
                Cancel
              </button>
              <button
                onClick={handleApply}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-500 to-cyan-400 text-white rounded-xl hover:shadow-lg hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={tempSelectedKBs.length === 0}
              >
                Apply Selection
              </button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}

KBSelectorModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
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
    })
  ).isRequired,
}; 