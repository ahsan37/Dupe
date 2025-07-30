import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiCheck, FiFileText } from 'react-icons/fi'
import ClusterFormationCanvas from '../components/clustering/ClusterFormationCanvas'
import { useDupe } from '../hooks/useDupe'
import { clusteringAPI } from '../api'

// --- Real Data Generation ---

const generateParticles = (count) => {
  return Array.from({ length: count }, (_, i) => ({
    id: `particle-${i}`,
    startX: Math.random() * window.innerWidth,
    startY: Math.random() * window.innerHeight,
    endX: window.innerWidth / 2 + (Math.random() - 0.5) * 500,
    endY: window.innerHeight / 2 + (Math.random() - 0.5) * 500,
    size: Math.random() * 4 + 2
  }))
}

// Convert real clustering results to canvas format
const formatClustersForCanvas = (clusteringResults) => {
  if (!clusteringResults?.clusters) return []

  return clusteringResults.clusters
    .filter((cluster) => cluster.id !== -1) // Filter out noise cluster
    .map((cluster, index) => {
      // Position clusters in a nice layout across the screen
      const cols = Math.ceil(Math.sqrt(clusteringResults.clusters.length))
      const row = Math.floor(index / cols)
      const col = index % cols
      const baseX = 150 + col * 250
      const baseY = 150 + row * 200

      // Add some randomness to avoid grid appearance
      const x = baseX + (Math.random() - 0.5) * 100
      const y = baseY + (Math.random() - 0.5) * 100

      return {
        id: cluster.id,
        name: cluster.name || `Cluster ${cluster.id}`,
        itemCount: cluster.size || cluster.items?.length || 0,
        keyPhrases: cluster.summary
          ? cluster.summary.split(' ').slice(0, 3)
          : ['theme', 'content', 'group'],
        confidence: Math.random() * 0.3 + 0.7, // 0.7-1.0 range for visual appeal
        x: Math.max(50, Math.min(window.innerWidth - 200, x)),
        y: Math.max(50, Math.min(window.innerHeight - 150, y)),
        stage: 'stable'
      }
    })
}

export default function OnboardingClustering() {
  const [particles, setParticles] = useState([])
  const [clusters, setClusters] = useState([])
  const [clusteringResults, setClusteringResults] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  
  // New states for cluster acceptance
  const [showAcceptanceUI, setShowAcceptanceUI] = useState(false)
  const [selectedClusters, setSelectedClusters] = useState(new Set())
  const [isCreatingKBs, setIsCreatingKBs] = useState(false)
  const [creationProgress, setCreationProgress] = useState('')
  
  const { dupe } = useDupe()
  const navigate = useNavigate()

  useEffect(() => {
    const integrationsComplete = sessionStorage.getItem('onboarding-integrations-complete')
    if (!integrationsComplete) {
      navigate('/onboarding-integrations', { replace: true })
    }
  }, [navigate])

  const runRealClustering = useCallback(async () => {
    if (!dupe?.id) {
      setError('Please select a dupe first')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      // Clustering configuration for Shackleton test data
      const clusteringConfig = {
        source: 'test-data', // Use Shackleton/Enron test data
        hdbscan: {
          min_cluster_size: 4,
          min_samples: 2,
          cluster_selection_epsilon: 0.15,
          metric: 'euclidean'
        },
        umap: {
          nNeighbors: 15,
          minDist: 0.1,
          nComponents: 2,
          metric: 'euclidean'
        },
        analysis: {
          enableAINaming: true,
          enableNoisreclassification: true,
          enableClusterMerging: true,
          maxClustersToName: undefined
        }
      }

      const request = {
        source: clusteringConfig.source,
        dupeId: dupe.id,
        config: clusteringConfig
      }

      console.log('Running clustering for onboarding with config:', request)
      const response = await clusteringAPI.runClustering(request)

      if (response.success) {
        const formattedResults = clusteringAPI.formatForVisualization(response.results)
        setClusteringResults(formattedResults)
        console.log('Clustering results for onboarding:', formattedResults)
        
        // Initialize all valid clusters as selected by default
        const validClusterIds = formattedResults.clusters
          .filter(cluster => cluster.id !== -1)
          .map(cluster => cluster.id)
        setSelectedClusters(new Set(validClusterIds))
      } else {
        setError(response.error || 'Clustering failed')
      }
    } catch (err) {
      console.error('Clustering error in onboarding:', err)
      setError(err.message || 'Failed to run clustering')
    } finally {
      setIsLoading(false)
    }
  }, [dupe?.id])

  // Start clustering and particles on mount  
  useEffect(() => {
    // Give arrival text time to appear before starting clustering and particles
    const timer = setTimeout(() => {
      setParticles(generateParticles(200)) // Start particles with clustering
      runRealClustering()
    }, 6000) // 6 second delay to see "Bringing your Dupe to life..."
    
    return () => clearTimeout(timer)
  }, [runRealClustering])

  // Show clusters when clustering results arrive
  useEffect(() => {
    if (clusteringResults) {
      const formattedClusters = formatClustersForCanvas(clusteringResults)
      
      // Gradually introduce clusters with smoother timing
      setClusters([])
      formattedClusters.forEach((cluster, index) => {
        setTimeout(
          () => {
            setClusters((prev) => [...prev, cluster])
          },
          index * 800 + Math.random() * 300 // Slower, more graceful timing
        )
      })

      // Show acceptance UI after all clusters are displayed
      const totalDelay = formattedClusters.length * 800 + 2000 // Extra 2 seconds
      setTimeout(() => {
        setShowAcceptanceUI(true)
      }, totalDelay)
    }
  }, [clusteringResults])

  const handleSelectCluster = (id) => {
    console.log('Selected cluster:', id)
    if (clusteringResults) {
      const cluster = clusteringResults.clusters.find((c) => c.id === id)
      if (cluster) {
        console.log('Cluster details:', cluster)
      }
    }
  }

  const handleToggleCluster = (clusterId) => {
    setSelectedClusters(prev => {
      const newSet = new Set(prev)
      if (newSet.has(clusterId)) {
        newSet.delete(clusterId)
      } else {
        newSet.add(clusterId)
      }
      return newSet
    })
  }

  const handleAcceptAll = () => {
    const validClusterIds = clusteringResults.clusters
      .filter(cluster => cluster.id !== -1)
      .map(cluster => cluster.id)
    setSelectedClusters(new Set(validClusterIds))
  }

  const handleAcceptSelected = async () => {
    if (selectedClusters.size === 0) {
      alert('Please select at least one cluster to create knowledge bases.')
      return
    }

    setIsCreatingKBs(true)
    setCreationProgress('Preparing to create knowledge bases...')

    try {
      // Get selected clusters with their data
      const clustersToAccept = clusteringResults.clusters
        .filter(cluster => selectedClusters.has(cluster.id))
        .map(cluster => ({
          id: cluster.id,
          name: cluster.name,
          items: cluster.items
        }))

      setCreationProgress(`Creating ${clustersToAccept.length} knowledge bases...`)

      // Call the real API
      const response = await clusteringAPI.acceptClusters(clustersToAccept, dupe.id)
      
      if (!response.success) {
        throw new Error(response.error || 'Failed to create knowledge bases')
      }

      // Show progress based on API response
      const { summary } = response
      
      if (summary.failedKBs > 0) {
        setCreationProgress(`Created ${summary.successfulKBs} knowledge bases with ${summary.totalItemsProcessed} items. ${summary.failedKBs} clusters failed to process.`)
      } else {
        setCreationProgress(`Successfully created ${summary.successfulKBs} knowledge bases with ${summary.totalItemsProcessed} items`)
      }
      
      // Brief delay to show completion
      await new Promise(resolve => setTimeout(resolve, 2000))

      // Navigate to KB manager
      navigate('/kbmanager')

    } catch (error) {
      console.error('Failed to create knowledge bases:', error)
      setError(`Failed to create knowledge bases: ${error.message}`)
      setIsCreatingKBs(false)
    }
  }

  // const handleRestart = () => {
  //   setParticles([])
  //   setClusters([])
  //   setClusteringResults(null)
  //   setError(null)
  //   setShowAcceptanceUI(false)
  //   setSelectedClusters(new Set())
  //   setIsCreatingKBs(false)
  //   // Restart: particles start immediately, clustering starts after delay
  //   setParticles(generateParticles(200))
  // }

  // Show error state if clustering failed
  if (error) {
    return (
      <div className="relative min-h-screen bg-stone-800 text-stone-300 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-4">Clustering Error</h2>
          <p className="text-stone-400 mb-6">{error}</p>
          {/* <div className="flex gap-4 justify-center">
            <button
              onClick={handleRestart}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <FiRefreshCw size={16} />
              <span>Try Again</span>
            </button>
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 px-4 py-2 bg-stone-600 text-white rounded-lg hover:bg-stone-700 transition-colors"
            >
              <FiArrowLeft size={16} />
              <span>Back</span>
            </button>
          </div> */}
        </div>
      </div>
    )
  }

  // Show creation loading state
  if (isCreatingKBs) {
    return (
      <div className="min-h-screen bg-stone-800 text-stone-300 flex items-center justify-center">
        <div className="text-center">
          <div 
            className="w-16 h-16 border-4 border-stone-600 rounded-full animate-spin mx-auto mb-6"
            style={{ borderTopColor: '#62add1', borderRightColor: '#62add1' }}
          ></div>
          <h2 className="text-2xl font-light mb-4">Creating Your Knowledge Bases</h2>
          <p className="text-stone-400">{creationProgress}</p>
        </div>
      </div>
    )
  }

  // Show cluster acceptance UI
  if (showAcceptanceUI && clusteringResults) {
    const validClusters = clusteringResults.clusters.filter(cluster => cluster.id !== -1)
    
    return (
      <div className="min-h-screen bg-stone-800 text-stone-300 p-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-light mb-4">Your Knowledge</h1>
            <p className="text-stone-400 text-lg">
              We found {validClusters.length} themes in your data. 
              Choose which ones to convert to knowledge spaces.
            </p>
          </div>

          {/* Cluster Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {validClusters.map((cluster) => {
              const isSelected = selectedClusters.has(cluster.id)
              
              return (
                <div
                  key={cluster.id}
                  className={`relative p-6 rounded-lg border-2 transition-all cursor-pointer ${
                    isSelected 
                      ? 'border-stone-600 bg-stone-700/30 hover:border-stone-500' 
                      : 'border-stone-600 bg-stone-700/30 hover:border-stone-500'
                  }`}
                  style={isSelected ? { 
                    borderColor: '#62add1', 
                    backgroundColor: 'rgba(98, 173, 209, 0.1)' 
                  } : {}}
                  onClick={() => handleToggleCluster(cluster.id)}
                >
                  {/* Selection indicator */}
                  <div 
                    className={`absolute top-3 right-3 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      isSelected ? '' : 'border-stone-500'
                    }`}
                    style={isSelected ? { 
                      borderColor: '#62add1', 
                      backgroundColor: '#62add1' 
                    } : {}}
                  >
                    {isSelected && <FiCheck size={14} className="text-white" />}
                  </div>

                  {/* Cluster info */}
                  <h3 className="text-lg font-medium mb-3 pr-8">{cluster.name}</h3>
                  
                  <div className="flex items-center gap-4 text-sm text-stone-400 mb-4">
                    <div className="flex items-center gap-1">
                      <FiFileText size={14} />
                      <span>{cluster.size} items</span>
                    </div>
                  </div>

                  {cluster.summary && (
                    <p className="text-stone-300 text-sm leading-relaxed line-clamp-3">
                      {cluster.summary}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between">
            <div className="flex gap-3">
              {/* <button
                onClick={() => navigate(-1)}
                className="flex items-center gap-2 px-4 py-2 bg-stone-600 hover:bg-stone-700 rounded-lg transition-colors"
              >
                <FiArrowLeft size={16} />
                Back
              </button>
              <button
                onClick={handleRestart}
                className="flex items-center gap-2 px-4 py-2 bg-stone-600 hover:bg-stone-700 rounded-lg transition-colors"
              >
                <FiRefreshCw size={16} />
                Regenerate
              </button> */}
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleAcceptAll}
                className="px-4 py-2 bg-stone-600 hover:bg-stone-700 rounded-lg transition-colors"
              >
                Select All
              </button>
              <button
                onClick={handleAcceptSelected}
                disabled={selectedClusters.size === 0}
                className="flex items-center gap-2 px-6 py-2 rounded-lg transition-colors font-medium text-white disabled:bg-stone-600 disabled:cursor-not-allowed"
                style={selectedClusters.size > 0 ? { 
                  backgroundColor: '#62add1' 
                } : {}}
                onMouseEnter={(e) => {
                  if (selectedClusters.size > 0) {
                    e.target.style.backgroundColor = '#4a8fb8'
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedClusters.size > 0) {
                    e.target.style.backgroundColor = '#62add1'
                  }
                }}
              >
                Create {selectedClusters.size} Knowledge Base{selectedClusters.size !== 1 ? 's' : ''}
                <FiCheck size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative">
      <ClusterFormationCanvas
        stage={isLoading ? 'ingesting' : clusteringResults ? 'review' : 'arrival'}
        particles={particles}
        clusters={clusters}
        onSelectCluster={handleSelectCluster}
        stats={{ processed: 0, deduplicated: 0, themes: clusters.length }}
      />
      {/* <div className="absolute top-4 right-4 z-30 flex gap-2">
        <button
          onClick={handleRestart}
          className="flex items-center gap-2 px-3 py-1.5 bg-black/20 text-stone-300 hover:bg-black/40 rounded-lg transition-colors"
        >
          <FiRefreshCw size={14} />
          <span>Restart</span>
        </button>
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 px-3 py-1.5 bg-black/20 text-stone-300 hover:bg-black/40 rounded-lg transition-colors"
        >
          <FiArrowLeft size={14} />
          <span>Back</span>
        </button>
      </div> */}

      {/* Debug info - remove in production */}
      {clusteringResults && (
        <div className="absolute bottom-4 left-4 z-30 bg-black/20 text-stone-300 p-2 rounded-lg text-xs">
          <div>Clusters: {clusteringResults.stats?.totalClusters || 0}</div>
          <div>Items: {clusteringResults.stats?.totalItems || 0}</div>
          <div>Processing: {isLoading ? 'Running...' : 'Complete'}</div>
        </div>
      )}
    </div>
  )
}
