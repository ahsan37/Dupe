import { supabase } from '../supabaseClient'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL; // Extracted base URL

/**
 * API service for file ingestion to knowledge bases
 */
class FileIngestionAPI {
  /**
   * Upload and ingest a file to one or more knowledge bases
   * @param {File} file - The file to upload
   * @param {string[]} kbIds - Array of knowledge base IDs
   * @returns {Promise<Object>} Upload results
   */
  async ingestFileToKBs(file, kbIds) {
    try {
      // Get auth token from Supabase session
      const {
        data: { session },
        error: sessionError
      } = await supabase.auth.getSession()

      if (sessionError || !session?.access_token) {
        throw new Error('Authentication required. Please log in again.')
      }

      // Prepare form data
      const formData = new FormData()
      formData.append('file', file)
      formData.append('kb_ids', JSON.stringify(kbIds))

      const apiUrl = `${API_BASE_URL}/ingest-file-to-kbs`; // Use the constant
      console.log(`Attempting to POST to: ${apiUrl}`);

      // Call backend API
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`
          // 'Content-Type': 'multipart/form-data' // Browser usually sets this with boundary for FormData
        },
        body: formData
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`);

      if (!response.ok) {
        let errorData = { error: `Upload failed with status: ${response.status} ${response.statusText}` };
        try {
          // Try to parse error response if it's JSON
          const text = await response.text(); // Get response as text first
          console.log(`Error response text from ${apiUrl}: ${text}`);
          if (text) { // Only try to parse if text is not empty
            errorData = JSON.parse(text); 
          }
        } catch (e) {
          // If parsing fails or text is empty, use the status text or a generic message
          console.error('Failed to parse error response as JSON:', e);
        }
        throw new Error(errorData.error || `Upload failed with status: ${response.status}`);
      }

      return await response.json() // This might still fail if response.ok but body is not JSON
    } catch (error) {
      console.error('File ingestion error in ingestFileToKBs:', error);
      // Make sure the error being thrown is informative
      if (error instanceof Error) {
        throw error; // re-throw original error if it's already an Error instance
      } else {
        throw new Error(String(error)); // Convert to string if it's not an error instance
      }
    }
  }

  /**
   * Upload multiple files to knowledge bases
   * @param {File[]} files - Array of files to upload
   * @param {string[]} kbIds - Array of knowledge base IDs
   * @returns {Promise<Array>} Array of upload results
   */
  async ingestMultipleFiles(files, kbIds) {
    const results = []
    const errors = []

    for (const file of files) {
      try {
        console.log(`Preparing to upload ${file.name} to KBs:`, kbIds);
        const result = await this.ingestFileToKBs(file, kbIds)

        results.push({
          file,
          success: true,
          result
        })
        console.log(`Successfully processed ${file.name}`);
      } catch (error) {
        console.error(`Detailed error uploading ${file.name}:`, error.message, error.stack);
        errors.push({
          file,
          success: false,
          // Ensure error.message is a string
          error: error instanceof Error ? error.message : String(error)
        })
      }
    }

    return [...results, ...errors]
  }

  /**
   * Get supported file types for upload
   * @returns {string[]} Array of supported MIME types
   */
  getSupportedFileTypes() {
    return [
      'text/plain',
      'text/markdown',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv',
      'image/png',
      'image/jpeg',
      'image/gif'
    ]
  }

  /**
   * Validate file before upload
   * @param {File} file - File to validate
   * @param {number} maxSize - Maximum file size in bytes
   * @returns {Object} Validation result
   */
  validateFile(file, maxSize = 50 * 1024 * 1024) {
    const supportedTypes = this.getSupportedFileTypes()

    if (!supportedTypes.includes(file.type)) {
      return {
        valid: false,
        error: `Unsupported file type: ${file.type}`
      }
    }

    if (file.size > maxSize) {
      return {
        valid: false,
        error: `File too large: ${this.formatFileSize(file.size)} (max ${this.formatFileSize(maxSize)})`
      }
    }

    return { valid: true }
  }

  /**
   * Format file size for display
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }
}
export default new FileIngestionAPI()

