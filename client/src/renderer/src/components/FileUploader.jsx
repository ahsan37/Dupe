import { useState, useRef, useCallback } from 'react'
import PropTypes from 'prop-types'
import {
  FiUpload,
  FiFile,
  FiFileText,
  FiImage,
  FiAlertCircle,
  FiLoader,
  FiCheckCircle
} from 'react-icons/fi'
import { fileIngestionAPI } from '../api'

export default function FileUploader({
  onFilesUploaded,
  kbIds = [],
  maxFiles = 10,
  maxSizePerFile = 10 * 1024 * 1024
}) {
  const [files, setFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [uploadResults, setUploadResults] = useState([])
  const fileInputRef = useRef(null)

  const getFileIcon = (type) => {
    if (type.includes('image')) return FiImage
    if (
      type.includes('text') ||
      type.includes('pdf') ||
      type.includes('word') ||
      type.includes('sheet')
    )
      return FiFileText
    return FiFile
  }

  const processFiles = async (fileList) => {
    if (kbIds.length === 0) {
      setError('No knowledge base selected')
      return
    }

    setUploading(true)
    setError('')
    setUploadResults([])

    try {
      // Use the API service to upload files
      const results = await fileIngestionAPI.ingestMultipleFiles(fileList, kbIds)

      setUploadResults(results)
      onFilesUploaded(results)
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    const droppedFiles = Array.from(e.dataTransfer.files)
    handleFiles(droppedFiles)
  }, [])

  const handleFiles = (selectedFiles) => {
    const validFiles = []
    const errors = []

    for (const file of selectedFiles) {
      const validation = fileIngestionAPI.validateFile(file, maxSizePerFile)

      if (!validation.valid) {
        errors.push(`${file.name}: ${validation.error}`)
        continue
      }

      if (files.length + validFiles.length >= maxFiles) {
        errors.push(`Maximum ${maxFiles} files allowed`)
        break
      }

      validFiles.push(file)
    }

    if (errors.length > 0) {
      setError(errors.join(', '))
    } else {
      setError('')
    }

    if (validFiles.length > 0) {
      setFiles(validFiles)
      processFiles(validFiles)
    }
  }

  const clearAll = () => {
    setFiles([])
    setError('')
    setUploadResults([])
  }

  const supportedTypes = fileIngestionAPI.getSupportedFileTypes()

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => !uploading && fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-all ${
          uploading
            ? 'border-stone-200 bg-stone-50 cursor-not-allowed'
            : 'border-stone-300 cursor-pointer hover:border-stone-400 hover:bg-stone-50/40'
        }`}
      >
        <div className="w-12 h-12 bg-stone-100 rounded-lg flex items-center justify-center mx-auto mb-4">
          {uploading ? (
            <FiLoader className="w-6 h-6 text-stone-500 animate-spin" />
          ) : (
            <FiUpload className="w-6 h-6 text-stone-500" />
          )}
        </div>
        <h3 className="text-base font-medium text-stone-900 mb-2">
          {uploading ? 'Processing Files...' : 'Upload Files'}
        </h3>
        <p className="text-stone-600 text-sm mb-4">
          {uploading
            ? 'Files are being processed and ingested'
            : 'Drop files here or click to browse'}
        </p>
        <p className="text-xs text-stone-500">
          Supports: PDF, DOC/DOCX, XLS/XLSX, TXT, MD, CSV, Images • Max{' '}
          {fileIngestionAPI.formatFileSize(maxSizePerFile)} per file
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={supportedTypes.join(',')}
        onChange={(e) => handleFiles(Array.from(e.target.files || []))}
        className="hidden"
        disabled={uploading}
      />

      {/* Error Message */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center gap-2">
            <FiAlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        </div>
      )}

      {/* Upload Results */}
      {uploadResults.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-stone-900">
              Upload Results ({uploadResults.length})
            </h4>
            <button
              onClick={clearAll}
              className="text-xs text-stone-500 hover:text-stone-700 transition-colors"
            >
              Clear All
            </button>
          </div>

          <div className="space-y-2">
            {uploadResults.map((result, index) => {
              const Icon = getFileIcon(result.file.type)
              const isSuccess = result.success

              return (
                <div
                  key={index}
                  className={`flex items-center justify-between p-3 rounded-lg border ${
                    isSuccess ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Icon className="w-4 h-4 text-stone-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">
                        {result.file.name}
                      </p>
                      <p className="text-xs text-stone-500">
                        {fileIngestionAPI.formatFileSize(result.file.size)} • {result.file.type}
                      </p>
                      {!isSuccess && <p className="text-xs text-red-600 mt-1">{result.error}</p>}
                      {isSuccess && result.result?.results && (
                        <p className="text-xs text-green-600 mt-1">
                          Added to {result.result.results.filter((r) => r.success).length} knowledge
                          base(s)
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isSuccess ? (
                      <FiCheckCircle className="w-4 h-4 text-green-600" />
                    ) : (
                      <FiAlertCircle className="w-4 h-4 text-red-600" />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Progress indicator during upload */}
      {uploading && (
        <div className="text-center py-4">
          <div className="flex items-center justify-center gap-2 text-stone-600">
            <FiLoader className="w-4 h-4 animate-spin" />
            <span className="text-sm">
              Processing files with Graphlit... This may take a moment.
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

FileUploader.propTypes = {
  onFilesUploaded: PropTypes.func.isRequired,
  kbIds: PropTypes.arrayOf(PropTypes.string),
  maxFiles: PropTypes.number,
  maxSizePerFile: PropTypes.number
}
