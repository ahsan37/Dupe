import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ClusterFormationCanvas from '../components/clustering/ClusterFormationCanvas'
import KBStructureReview from '../components/clustering/KBStructureReview'
import KBContentReview from '../components/clustering/KBContentReview'
import { useDupe } from '../hooks/useDupe'
import { clusteringAPI } from '../api'

// --- Test/Mock Data ---

const MOCK_CLUSTERING_RESULTS = {
  clusters: [
    {
      id: 1,
      name: 'Project Management & Planning',
      summary:
        'Emails about project timelines, deliverables, milestone tracking, and team coordination for various client projects.',
      size: 12,
      items: [
        {
          id: 'item1',
          title: 'Q4 Project Timeline Update',
          preview: "Here's the updated timeline for our Q4 deliverables..."
        },
        {
          id: 'item2',
          title: 'Client Milestone Review',
          preview: 'Meeting notes from milestone review with ABC Corp...'
        },
        {
          id: 'item3',
          title: 'Sprint Planning Session',
          preview: "Action items from this week's sprint planning..."
        }
      ]
    },
    {
      id: 2,
      name: 'Client Communications',
      summary:
        'Direct client correspondence, feedback sessions, requirement clarifications, and relationship management.',
      size: 8,
      items: [
        {
          id: 'item4',
          title: 'ABC Corp Feedback Session',
          preview: 'Summary of feedback received on the latest prototype...'
        },
        {
          id: 'item5',
          title: 'Client Requirements Update',
          preview: 'Updated requirements document from XYZ Inc...'
        },
        {
          id: 'item6',
          title: 'Quarterly Business Review',
          preview: 'Notes from QBR with major client stakeholders...'
        }
      ]
    },
    {
      id: 3,
      name: 'Technical Architecture & Development',
      summary:
        'Technical discussions, architecture decisions, code reviews, and development process improvements.',
      size: 15,
      items: [
        {
          id: 'item7',
          title: 'API Architecture Discussion',
          preview: 'Technical proposal for the new microservices architecture...'
        },
        {
          id: 'item8',
          title: 'Code Review Guidelines',
          preview: 'Updated guidelines for code review process...'
        },
        {
          id: 'item9',
          title: 'Database Migration Plan',
          preview: 'Step-by-step plan for migrating to the new database...'
        }
      ]
    },
    {
      id: 4,
      name: 'Team Coordination & Meetings',
      summary:
        'Internal team meetings, standups, retrospectives, and cross-team collaboration discussions.',
      size: 6,
      items: [
        {
          id: 'item10',
          title: 'Weekly Team Standup',
          preview: "Notes from this week's team standup meeting..."
        },
        {
          id: 'item11',
          title: 'Sprint Retrospective',
          preview: 'Key takeaways and action items from last sprint...'
        },
        {
          id: 'item12',
          title: 'Cross-team Collaboration',
          preview: 'Discussion about shared resources with Design team...'
        }
      ]
    }
  ],
  stats: {
    totalItems: 41,
    totalClusters: 4,
    noisePoints: 0,
    accuracy: 0.89,
    processingTime: 2340
  }
}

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

  // New states for KB structure review flow
  const [flowStage, setFlowStage] = useState('clustering') // 'clustering' | 'structure-review' | 'creating-kbs' | 'content-review'
  const [createdKBs, setCreatedKBs] = useState([])
  const [isCreatingKBs, setIsCreatingKBs] = useState(false)
  const [creationProgress, setCreationProgress] = useState('')
  const [kbStructureChanges, setKbStructureChanges] = useState([])

  const { dupe } = useDupe()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const isTestMode = searchParams.get('test') === 'true'

  useEffect(() => {
    const integrationsComplete = sessionStorage.getItem('onboarding-integrations-complete')
    if (!integrationsComplete) {
      navigate('/onboarding-integrations', { replace: true })
    }
  }, [navigate])

  // Create KB structure for review from clustering results for
  const autoCreateKBsFromClusters = useCallback(async (clusteringResults) => {
    try {
      setIsCreatingKBs(true)
      setCreationProgress('Preparing knowledge base structure for review...')

      // Get all valid clusters (exclude noise cluster)
      const validClusters = clusteringResults.clusters
        .filter((cluster) => cluster.id !== -1)
        .map((cluster) => ({
          id: cluster.id,
          name: cluster.name,
          items: cluster.items
        }))

      console.log('Auto-creating KBs from clusters:', validClusters)

      // Create KB structure for review (don't create real KBs yet)
      console.log('Creating KB structure for review')
      await new Promise((resolve) => setTimeout(resolve, 1000))

      const kbStructure = validClusters.map((cluster) => ({
        id: `review-kb-${cluster.id}`,
        name: cluster.name,
        originalClusterId: cluster.id,
        itemCount: cluster.items?.length || cluster.size || 0,
        items: cluster.items || [],
        canEdit: true
      }))

      setCreatedKBs(kbStructure)
      setFlowStage('structure-review')
      setCreationProgress('')
      console.log('KB structure created for review:', kbStructure)
    } catch (error) {
      console.error('Failed to auto-create KBs:', error)
      setError(`Failed to create knowledge bases: ${error.message}`)
    } finally {
      setIsCreatingKBs(false)
    }
  }, [])

  // Mock clustering for testing
  const runMockClustering = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      console.log('Running mock clustering for testing...')
      await new Promise((resolve) => setTimeout(resolve, 1500))

      const formattedResults = clusteringAPI.formatForVisualization(MOCK_CLUSTERING_RESULTS)
      setClusteringResults(formattedResults)
      await autoCreateKBsFromClusters(formattedResults)
    } catch (err) {
      console.error('Mock clustering error:', err)
      setError(err.message || 'Failed to run mock clustering')
    } finally {
      setIsLoading(false)
    }
  }, [autoCreateKBsFromClusters])

  const runRealClustering = useCallback(async () => {
    if (!dupe?.id) {
      setError('Please login first')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const clusteringConfig = {
        source: 'test-data',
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
        source: clusteringConfig.source
      }

      console.log('Running clustering for onboarding with config:', request)
      const response = await clusteringAPI.runClustering(request)

      if (response.success) {
        const formattedResults = clusteringAPI.formatForVisualization(response.results)
        setClusteringResults(formattedResults)

        await autoCreateKBsFromClusters(response.results)
      } else {
        setError(response.error || 'Clustering failed')
      }
    } catch (err) {
      console.error('Clustering error in onboarding:', err)
      setError(err.message || 'Failed to run clustering')
    } finally {
      setIsLoading(false)
    }
  }, [dupe?.id, autoCreateKBsFromClusters])

  // Use ref to track clustering initiation without triggering re-renders
  const clusteringInitiated = useRef(false)
  const currentTestMode = useRef(isTestMode)

  useEffect(() => {
    if (currentTestMode.current !== isTestMode) {
      currentTestMode.current = isTestMode
      clusteringInitiated.current = false
    }
    if (clusteringInitiated.current) return

    const timer = setTimeout(
      () => {
        setParticles(generateParticles(200))
        clusteringInitiated.current = true
        if (isTestMode) {
          runMockClustering()
        } else {
          runRealClustering()
        }
      },
      isTestMode ? 2000 : 6000
    )

    return () => clearTimeout(timer)
  }, [isTestMode, runMockClustering, runRealClustering])

  // Show clusters when clustering results arrive (only for visualization during clustering)
  useEffect(() => {
    if (clusteringResults && flowStage === 'clustering') {
      const formattedClusters = formatClustersForCanvas(clusteringResults)
      setClusters([])
      formattedClusters.forEach((cluster, index) => {
        setTimeout(
          () => {
            setClusters((prev) => [...prev, cluster])
          },
          index * 800 + Math.random() * 300
        )
      })
    }
  }, [clusteringResults, flowStage])

  const handleSelectCluster = (id) => {
    console.log('Selected cluster:', id)
    if (clusteringResults) {
      const cluster = clusteringResults.clusters.find((c) => c.id === id)
      if (cluster) {
        console.log('Cluster details:', cluster)
      }
    }
  }

  // KB Structure Management Functions
  const handleMergeKBs = (sourceKbId, targetKbId) => {
    const sourceKB = createdKBs.find((kb) => kb.id === sourceKbId)
    const targetKB = createdKBs.find((kb) => kb.id === targetKbId)

    if (!sourceKB || !targetKB) return

    // Merge items and update target KB
    const mergedItems = [...targetKB.items, ...sourceKB.items]
    const mergedName = `${targetKB.name} & ${sourceKB.name}`

    setCreatedKBs((prev) =>
      prev
        .filter((kb) => kb.id !== sourceKbId)
        .map((kb) =>
          kb.id === targetKbId
            ? { ...kb, name: mergedName, items: mergedItems, itemCount: mergedItems.length }
            : kb
        )
    )

    // Track the change
    setKbStructureChanges((prev) => [
      ...prev,
      { type: 'merge', sourceKbId, targetKbId, mergedName }
    ])
  }

  const handleSplitKB = async () => {
    // For now, just show an alert - we'll implement AI-suggested splits later
    alert('Split functionality coming soon!')
  }

  const handleDeleteKB = (kbId) => {
    setCreatedKBs((prev) => prev.filter((kb) => kb.id !== kbId))
    setKbStructureChanges((prev) => [...prev, { type: 'delete', kbId }])
  }

  const handleFinalizeStructure = () => {
    console.log('Structure changes to apply later:', kbStructureChanges)
    setFlowStage('content-review')
  }

  // Content Management Functions
  const handleRejectItem = (kbId, itemId) => {
    console.log('Rejecting item:', { kbId, itemId })

    setCreatedKBs((prev) =>
      prev.map((kb) => {
        if (kb.id === kbId) {
          const updatedItems = kb.items.filter((item) => item.id !== itemId)
          return {
            ...kb,
            items: updatedItems,
            itemCount: updatedItems.length
          }
        }
        return kb
      })
    )
  }

  const handleMoveItem = (sourceKbId, itemId, targetKbId) => {
    console.log('Moving item:', { sourceKbId, itemId, targetKbId })

    const sourceKB = createdKBs.find((kb) => kb.id === sourceKbId)
    const itemToMove = sourceKB?.items.find((item) => item.id === itemId)

    if (!itemToMove) return

    setCreatedKBs((prev) =>
      prev.map((kb) => {
        if (kb.id === sourceKbId) {
          return { ...kb, items: kb.items.filter((item) => item.id !== itemId) }
        } else if (kb.id === targetKbId) {
          return { ...kb, items: [...kb.items, itemToMove] }
        }
        return kb
      })
    )
  }

  const handleCreateKBFromItems = (items, sourceKbId, customName) => {
    const newKB = {
      id: `new-kb-${Date.now()}`,
      name: customName || 'New Knowledge Area',
      originalClusterId: null,
      itemCount: items.length,
      items: items,
      canEdit: true
    }

    // Remove items from source KB and add new KB
    setCreatedKBs((prev) => [
      ...prev.map((kb) =>
        kb.id === sourceKbId
          ? {
              ...kb,
              items: kb.items.filter((item) => !items.some((newItem) => newItem.id === item.id))
            }
          : kb
      ),
      newKB
    ])
  }

  const handleFinalizeContent = async () => {
    console.log('Finalizing content review')

    if (isTestMode) {
      console.log('Test mode: Skipping real KB creation')
      navigate('/kbmanager')
      return
    }

    try {
      setIsCreatingKBs(true)
      setCreationProgress('Creating your final knowledge bases...')

      // Prepare final clusters for API
      const finalClusters = createdKBs.map((kb) => ({
        id: kb.originalClusterId || kb.id,
        name: kb.name,
        items: kb.items
      }))

      console.log('Creating real KBs:', finalClusters)
      const response = await clusteringAPI.acceptClusters(finalClusters)

      if (!response.success) {
        throw new Error(response.error || 'Failed to create knowledge bases')
      }

      console.log('Successfully created knowledge bases:', response)
      navigate('/kbmanager')
    } catch (error) {
      console.error('Failed to create final knowledge bases:', error)
      setError(`Failed to create knowledge bases: ${error.message}`)
    } finally {
      setIsCreatingKBs(false)
    }
  }

  const handleGoBackToStructureReview = () => {
    setFlowStage('structure-review')
  }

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

  // Show KB structure review UI
  if (flowStage === 'structure-review') {
    return (
      <KBStructureReview
        kbs={createdKBs}
        onMerge={handleMergeKBs}
        onSplit={handleSplitKB}
        onDelete={handleDeleteKB}
        onFinalize={handleFinalizeStructure}
      />
    )
  }

  // Show KB content review UI
  if (flowStage === 'content-review') {
    return (
      <KBContentReview
        kbs={createdKBs}
        onRejectItem={handleRejectItem}
        onMoveItem={handleMoveItem}
        onCreateKBFromItems={handleCreateKBFromItems}
        onFinalize={handleFinalizeContent}
        onGoBack={handleGoBackToStructureReview}
      />
    )
  }

  return (
    <div className="relative">
      <ClusterFormationCanvas
        stage={
          flowStage === 'clustering'
            ? isLoading
              ? 'ingesting'
              : clusteringResults
                ? 'review'
                : 'arrival'
            : 'complete'
        }
        particles={particles}
        clusters={clusters}
        onSelectCluster={handleSelectCluster}
        stats={{ processed: 0, deduplicated: 0, themes: clusters.length }}
      />

      {/* Test mode indicator */}
      {isTestMode && (
        <div className="absolute top-4 left-4 z-30 bg-yellow-900/80 text-yellow-300 px-3 py-2 rounded-lg text-sm font-medium border border-yellow-600/50">
          TEST MODE
        </div>
      )}

      {/* Clustering timing notice */}
      {isLoading && (
        <div className="absolute top-4 right-4 z-30 bg-stone-900/80 text-stone-200 px-4 py-3 rounded-lg text-sm border border-stone-600/50 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"></div>
            <span className="font-medium">Analyzing your content</span>
          </div>
          <div className="text-xs text-stone-300 mt-1">This usually takes 2-5 minutes</div>
        </div>
      )}

      {/* {(clusteringResults || isLoading) && (
        <div className="absolute bottom-4 left-4 z-30 bg-black/30 text-stone-300 p-3 rounded-lg text-xs backdrop-blur-sm border border-stone-600/30">
          {clusteringResults && (
            <>
              <div>Clusters: {clusteringResults.stats?.totalClusters || 0}</div>
              <div>Items: {clusteringResults.stats?.totalItems || 0}</div>
            </>
          )}
          <div className="flex items-center gap-2">
            <span>Status:</span>
            {isLoading ? (
              <span className="text-stone-300 flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-stone-400 rounded-full animate-pulse"></div>
                Processing...
              </span>
            ) : (
              <span className="text-green-300">Complete</span>
            )}
          </div>
          {isLoading && (
            <div className="text-stone-400 text-xs mt-1">
              Please wait, this may take a few minutes
            </div>
          )}
        </div>
      )} */}
    </div>
  )
}
