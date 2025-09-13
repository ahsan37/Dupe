/**
 * Gmail API Functions
 * Handles all Gmail-related API calls to the backend
 */

import { supabase } from '../supabaseClient'

const API_BASE_URL = 'http://localhost:3000/api'

/**
 * Get authentication token from Supabase session
 */
const getAuthToken = async () => {
  const {
    data: { session },
    error: sessionError
  } = await supabase.auth.getSession()

  if (sessionError || !session?.access_token) {
    throw new Error('Authentication required. Please log in again.')
  }

  return session.access_token
}

/**
 * Get Gmail connection status for the current user
 */
export const getGmailConnection = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/connection`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to fetch Gmail connection')
  }

  return response.json()
}

/**
 * Initiate Gmail OAuth flow - returns OAuth URL
 */
export const initiateGmailAuth = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/auth`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to initiate Gmail auth')
  }

  return response.json()
}

/**
 * Complete Gmail OAuth flow with authorization code
 */
export const completeGmailAuth = async (code) => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/callback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    },
    body: JSON.stringify({ code })
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to complete Gmail auth')
  }

  return response.json()
}

/**
 * Disconnect Gmail connection
 */
export const disconnectGmail = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/connection`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to disconnect Gmail')
  }

  return response.json()
}

/**
 * Get Gmail watch status
 */
export const getGmailWatchStatus = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/watch`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to get watch status')
  }

  return response.json()
}

/**
 * Start Gmail watch for push notifications
 */
export const startGmailWatch = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/watch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to start Gmail watch')
  }

  return response.json()
}

/**
 * Stop Gmail watch
 */
export const stopGmailWatch = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/watch`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to stop Gmail watch')
  }

  return response.json()
}

/**
 * Test Gmail history processing
 */
export const testGmailHistoryProcessing = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/test-processing`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to test processing')
  }

  return response.json()
}

/**
 * Get tracked Gmail threads
 */
export const getGmailTrackedThreads = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/tracked-threads`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to get tracked threads')
  }

  return response.json()
}

/**
 * Get Gmail thread analysis results
 */
export const getGmailThreadAnalyses = async (relevantOnly = false) => {
  const authToken = await getAuthToken()
  
  const url = new URL(`${API_BASE_URL}/gmail/thread-analysis`)
  if (relevantOnly) {
    url.searchParams.set('relevant_only', 'true')
  }
  
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to get thread analyses')
  }

  return response.json()
}

/**
 * Get Gmail thread analysis by ID
 */
export const getGmailThreadAnalysisById = async (analysisId) => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/thread-analysis/${analysisId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to get thread analysis')
  }

  return response.json()
}

/**
 * Get Gmail emails (deprecated, but kept for compatibility)
 */
export const getGmailEmails = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/emails`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to get Gmail emails')
  }

  return response.json()
}

/**
 * Get Gmail threads
 */
export const getGmailThreads = async () => {
  const authToken = await getAuthToken()
  
  const response = await fetch(`${API_BASE_URL}/gmail/threads`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    }
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || 'Failed to get Gmail threads')
  }

  return response.json()
}
