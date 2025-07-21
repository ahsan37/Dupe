import { supabase } from '../supabaseClient'

const API_BASE_URL = 'http://localhost:3000/api'

/**
 * API service for clustering operations
 */
class ClusteringAPI {
  /**
   * Get authentication token from Supabase session
   * @returns {Promise<string>} Auth token
   * @throws {Error} If not authenticated
   */
  async getAuthToken() {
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
   * Run clustering analysis on Gmail or test data
   * @param {Object} request - Clustering request
   * @param {string} request.source - Data source ('gmail' or 'test-data')
   * @param {string} request.dupeId - User's dupe ID
   * @param {Object} [request.config] - Optional clustering configuration
   * @returns {Promise<Object>} Clustering results
   */
  async runClustering(request) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/clustering/run`

      console.log(`Running clustering for source: ${request.source}`)
      console.log('Request config:', request.config)

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(request)
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(
        `Successfully completed clustering with ${result.results?.totalClusters || 0} clusters`
      )
      console.log(result)

      return result
    } catch (error) {
      console.error('Clustering error:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }

  /**
   * Get clustering service status
   * @returns {Promise<Object>} Service status
   */
  async getServiceStatus() {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/clustering/run`

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      })

      if (!response.ok) {
        throw new Error(`Service unavailable: ${response.status}`)
      }

      const result = await response.json()
      return result
    } catch (error) {
      console.error('Service status error:', error)
      throw error
    }
  }

  /**
   * Run clustering with real-time status updates via Server-Sent Events
   * @param {Object} request - Clustering request
   * @param {string} request.source - Data source ('gmail' or 'test-data')
   * @param {string} request.dupeId - User's dupe ID
   * @param {Object} [request.config] - Optional clustering configuration
   * @param {Function} onStatus - Callback for status updates (stage, progress, description, etc.)
   * @param {Function} onComplete - Callback when clustering completes
   * @param {Function} onError - Callback for errors
   * @returns {Promise<void>} Promise that resolves when stream starts
   */
  async runClusteringWithSSE(request, onStatus, onComplete, onError) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/clustering/stream`

      console.log(`Starting SSE clustering for source: ${request.source}`)
      console.log('Request config:', request.config)

      // Create EventSource for SSE
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(request)
      })

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      if (!response.body) {
        throw new Error('No response body received')
      }

      // Parse SSE stream
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      const processBuffer = () => {
        const lines = buffer.split('\n')
        buffer = lines.pop() || '' // Keep incomplete line in buffer

        let currentEvent = null
        let currentData = ''

        for (const line of lines) {
          if (line.startsWith('event:')) {
            currentEvent = line.substring(6).trim()
          } else if (line.startsWith('data:')) {
            currentData = line.substring(5).trim()
          } else if (line === '' && currentEvent && currentData) {
            // Process complete event
            try {
              const data = JSON.parse(currentData)
              
              switch (currentEvent) {
                case 'status':
                  onStatus?.(data)
                  break
                case 'complete':
                  onComplete?.(data)
                  return true // Stop reading
                case 'error':
                  onError?.(new Error(data.error || 'Clustering failed'))
                  return true // Stop reading
                default:
                  console.warn('Unknown SSE event type:', currentEvent)
              }
            } catch (error) {
              console.error('Failed to parse SSE event data:', error)
            }
            
            // Reset for next event
            currentEvent = null
            currentData = ''
          }
        }
        return false
      }

      // Read stream
      while (true) {
        const { done, value } = await reader.read()
        
        if (done) {
          console.log('SSE stream ended')
          break
        }

        buffer += decoder.decode(value, { stream: true })
        
        if (processBuffer()) {
          break
        }
      }

      reader.releaseLock()

    } catch (error) {
      console.error('SSE clustering error:', error)
      if (error instanceof Error) {
        onError?.(error)
      } else {
        onError?.(new Error(String(error)))
      }
    }
  }

  /**
   * Format clustering results for visualization
   * @param {Object} results - Raw clustering results
   * @returns {Object} Formatted data for visualization
   */
  formatForVisualization(results) {
    if (!results || !results.clusters) {
      return { clusters: [], items: [], stats: {} }
    }

    // Extract all items with their cluster assignments
    const items = []
    const clusterColors = [
      '#3B82F6',
      '#10B981',
      '#F59E0B',
      '#EF4444',
      '#8B5CF6',
      '#06B6D4',
      '#84CC16',
      '#F97316'
    ]

    results.clusters.forEach((cluster, index) => {
      const color = clusterColors[index % clusterColors.length]

      cluster.items.forEach((item) => {
        items.push({
          id: item.id,
          title: item.title,
          preview: item.preview,
          source: item.source,
          coordinates: item.coordinates,
          clusterId: cluster.id,
          clusterName: cluster.name,
          clusterColor: color,
          confidence: item.confidence
        })
      })
    })

    return {
      clusters: results.clusters.map((cluster, index) => ({
        ...cluster,
        color: clusterColors[index % clusterColors.length]
      })),
      items,
      stats: {
        totalItems: results.totalItems,
        totalClusters: results.totalClusters,
        noisePoints: results.noisePoints,
        accuracy: results.accuracy,
        processingTime: results.processingTime
      }
    }
  }

  /**
   * Accept selected clusters and convert them to knowledge bases
   * @param {Array} clusters - Array of cluster objects to accept
   * @param {string} dupeId - User's dupe ID
   * @returns {Promise<Object>} Results of KB creation
   */
  async acceptClusters(clusters, dupeId) {
    try {
      const authToken = await this.getAuthToken()
      const apiUrl = `${API_BASE_URL}/clustering/accept-clusters`

      console.log(`Accepting ${clusters.length} clusters for conversion to knowledge bases`)
      console.log('Clusters to accept:', clusters.map(c => ({ id: c.id, name: c.name, itemCount: c.items?.length })))

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          clusters,
          dupeId
        })
      })

      console.log(`Response status from ${apiUrl}: ${response.status}`)

      if (!response.ok) {
        let errorData = {
          error: `Request failed with status: ${response.status} ${response.statusText}`
        }
        try {
          const text = await response.text()
          console.log(`Error response text from ${apiUrl}: ${text}`)
          if (text) {
            errorData = JSON.parse(text)
          }
        } catch (e) {
          console.error('Failed to parse error response as JSON:', e)
        }
        throw new Error(errorData.error || `Request failed with status: ${response.status}`)
      }

      const result = await response.json()
      console.log(
        `Successfully accepted clusters: ${result.summary?.successfulKBs || 0}/${result.summary?.totalClusters || 0} KBs created`
      )
      console.log('Accept clusters result:', result)

      return result
    } catch (error) {
      console.error('Accept clusters error:', error)
      if (error instanceof Error) {
        throw error
      } else {
        throw new Error(String(error))
      }
    }
  }
}

export default new ClusteringAPI()
