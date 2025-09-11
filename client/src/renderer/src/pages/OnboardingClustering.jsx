import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ClusterFormationCanvas from '../components/clustering/ClusterFormationCanvas'
// import KBStructureReview from '../components/clustering/KBStructureReview'
// import KBContentReview from '../components/clustering/KBContentReview'
import { useDupe } from '../hooks/useDupe'
import { clusteringAPI } from '../api'

// --- Test/Mock Data ---

const MOCK_CLUSTERING_RESULTS = {
  clusters: [
    {
      id: 1,
      name: 'Energy Trading and Financial Transactions Management',
      summary:
        'Regulatory and financial issues in energy trading, including support for the Feinstein Amendment to address regulatory gaps in electronic trading of energy and metals futures. Key discussions involve managing in-the-money and terminated positions with counterparties, particularly in gas and power markets, and the need for data validation and prioritization of counterparties for settlement. Additional topics include outstanding trades with Deutsche Bank, futures positions, and membership transfers within exchanges.',
      items: [
        {
          id: 'item1',
          title: 'MRR bridge – May to June [Apollo]',
          preview: 'Net new, expansion, contraction, churn…'
        },
        {
          id: 'item2',
          title: 'Pipeline conversion by stage [Apollo]',
          preview: 'Win rates, cycle time, weighted forecast…'
        },
        {
          id: 'item3',
          title: 'Cohort retention – Q2 [Apollo]',
          preview: 'Logo and revenue retention by join month…'
        },
        {
          id: 'item4',
          title: 'ARR impact of churn [Apollo]',
          preview: 'Top drivers and mitigation actions…'
        },
        {
          id: 'item5',
          title: 'Bookings vs billings reconciliation [Apollo]',
          preview: 'Timing differences and adjustments…'
        }
      ]
    },
    {
      id: 2,
      name: 'Gas and Financial Contract Management Expertise',
      summary:
        'Financial contract management and termination discussions, confirmation reviews with capital markets associate Mark Quaglia, and internal contract review processes are key topics. Additional subjects include personal scheduling conflicts, such as a doctors appointment, and training sessions on bankruptcy for the gas and power commercial group. Networking and job interview skills, as well as commercial handling of company departures, are also addressed.',
      items: [
        {
          id: 'item6',
          title: 'May BvA summary',
          preview: 'Top variances across HC, COGS, and opex…'
        },
        {
          id: 'item7',
          title: 'Headcount variance – GTM',
          preview: 'Open req timing and ramp impact…'
        },
        {
          id: 'item8',
          title: 'Cloud spend variance notes',
          preview: 'Reserved vs on-demand and savings plans…'
        },
        {
          id: 'item9',
          title: 'Run-rate exit June',
          preview: 'Implied Q3 spend trajectory…'
        },
        {
          id: 'item10',
          title: 'Marketing CAC variance',
          preview: 'Channel mix and efficiency changes…'
        }
      ]
    },
    {
      id: 3,
      name: 'Corporate Contract Termination and ISDA Management',
      summary:
        'This focuses on the management of corporate contract terminations, including ISDA agreements, with attention to termination processes, status updates, and documentation accuracy. It covers entities like Citibank and explores issues such as termination timing and implications, particularly in the context of bankruptcy.',
      items: [
        {
          id: 'item11',
          title: '13‑week cash forecast',
          preview: 'Inflows, outflows, and sensitivities…'
        },
        {
          id: 'item12',
          title: 'Collections status – Top 20',
          preview: 'At-risk accounts and next actions…'
        },
        {
          id: 'item13',
          title: 'DSO trend analysis',
          preview: 'Segment-level movement and drivers…'
        },
        {
          id: 'item14',
          title: 'AP aging review',
          preview: 'Over-60 balances and vendor prioritization…'
        },
        {
          id: 'item15',
          title: 'Burn and runway calc',
          preview: 'Base vs conservative scenario…'
        }
      ]
    },
    {
      id: 4,
      name: 'Utility Company Demand Letter Management',
      summary:
        'Demand letters are being prepared and sent to address non-payment issues for various commodities and financial book counterparties, with a focus on collecting outstanding invoices or moving defaulting parties to terminated status. Coordination with key personnel, such as Brian Russo and Sara Shackleton, is ongoing to ensure all commodities are covered and default interest payments are pursued. Specific cases, like Nevada Power Company, are under review to verify payment status and address discrepancies.',
      items: [
        {
          id: 'item16',
          title: 'Gross margin by SKU',
          preview: 'Hosting, support, and partner fees…'
        },
        {
          id: 'item17',
          title: 'LTV:CAC by segment',
          preview: 'Enterprise vs mid-market dynamics…'
        },
        {
          id: 'item18',
          title: 'Payback period changes',
          preview: 'Impact of new discounting policy…'
        },
        {
          id: 'item19',
          title: 'Pricing A/B results',
          preview: 'Uplift and elasticity by region…'
        },
        {
          id: 'item20',
          title: 'COGS allocations update',
          preview: 'Shared services and reclassifications…'
        }
      ]
    },
    {
      id: 5,
      name: 'Restructuring and Financial Challenges',
      summary:
        'Undergoing significant management restructuring following Ken Lays resignation, with Stephen Cooper appointed as interim CEO to lead the companys reorganization efforts. The company is also transitioning its stock to Over-the-Counter trading under the symbol ENRNQ after being delisted from the NYSE. Additionally, Enron is addressing IRS qualification requirements for employee plans and is the subject of a Texas Bar CLE course examining legal issues related to its collapse.',
      items: [
        {
          id: 'item21',
          title: 'KPI dashboard – June',
          preview: 'North Star metrics and leading indicators…'
        },
        {
          id: 'item22',
          title: 'Board deck draft',
          preview: 'Highlights, risks, and asks…'
        },
        {
          id: 'item23',
          title: 'Scenario analysis',
          preview: 'Base/Bear/Bull with hiring sensitivity…'
        },
        {
          id: 'item24',
          title: 'Headcount plan v2',
          preview: 'Hiring cadence and productivity assumptions…'
        },
        {
          id: 'item25',
          title: 'Metric definitions refresh',
          preview: 'Align ARR, MRR, NRR, GRR…'
        }
      ]
    },
    {
      id: 6,
      name: 'Financial Trade Settlement and Methodology',
      summary:
        'Settlement processes for financial trades involving entities like U.S. Brick and Goldman Sachs are being addressed, with specific focus on calculating settlement amounts and confirming trade details. Key activities include drafting follow-up letters, verifying live financial deals, and coordinating intercompany trade settlements, with contact points established for involved parties.',
      items: [
        {
          id: 'item26',
          title: 'SOX control testing',
          preview: 'Key control exceptions and remediations…'
        },
        {
          id: 'item27',
          title: 'Audit PBC list status',
          preview: 'Open items and target delivery dates…'
        },
        {
          id: 'item28',
          title: 'Rev rec policy – ASC 606',
          preview: 'Performance obligations and allocation…'
        },
        {
          id: 'item29',
          title: 'Expense policy updates',
          preview: 'T&E, approvals, and documentation…'
        },
        {
          id: 'item30',
          title: 'Access reviews – finance tools',
          preview: 'Quarterly certification and evidence…'
        }
      ]
    }

  ],
  stats: {
    totalItems: 30,
    totalClusters: 6,
    noisePoints: 1,
    accuracy: 0.93,
    processingTime: 3120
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

  // Simplified flow - no KB review steps
  const [flowStage, setFlowStage] = useState('clustering') // 'clustering' | 'creating-kbs' | 'complete'
  const [createdKBs, setCreatedKBs] = useState([])
  const [isCreatingKBs, setIsCreatingKBs] = useState(false)
  const [creationProgress, setCreationProgress] = useState('')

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

  // Create and accept KBs directly from clustering results
  const autoCreateKBsFromClusters = useCallback(
    async (clusteringResults) => {
      try {
        setFlowStage('creating-kbs')
        setIsCreatingKBs(true)
        setCreationProgress('Creating your knowledge bases...')

        // Get all valid clusters (exclude noise cluster)
        const validClusters = clusteringResults.clusters
          .filter((cluster) => cluster.id !== -1)
          .map((cluster) => ({
            id: cluster.id,
            name: cluster.name,
            summary: cluster.summary,
            items: cluster.items
          }))

        console.log('Auto-creating and accepting KBs from clusters:', validClusters)

        if (isTestMode) {
          // In test mode, just simulate KB creation and move on
          setCreationProgress('Finalizing knowledge bases...')
          await new Promise((resolve) => setTimeout(resolve, 2000))
          
          console.log('Test mode: Skipping real KB creation')
          sessionStorage.setItem('onboarding-clustering-complete', 'true')
          navigate('/onboarding-dupe-preview?test=true')
          return
        }

        // In production mode, actually create the KBs by accepting clusters
        setCreationProgress('Finalizing your knowledge bases...')
        
        const finalClusters = validClusters.map((cluster) => ({
          id: cluster.id,
          name: cluster.name,
          summary: cluster.summary,
          items: cluster.items
        }))

        console.log('Accepting clusters as final KBs:', finalClusters)
        const response = await clusteringAPI.acceptClusters(finalClusters)

        if (!response.success) {
          throw new Error(response.error || 'Failed to create knowledge bases')
        }

        console.log('Successfully created knowledge bases:', response)
        sessionStorage.setItem('onboarding-clustering-complete', 'true')
        navigate('/onboarding-dupe-preview')
      } catch (error) {
        console.error('Failed to auto-create KBs:', error)
        setError(`Failed to create knowledge bases: ${error.message}`)
      } finally {
        setIsCreatingKBs(false)
      }
    },
    [isTestMode]
  )

  // Mock clustering for testing
  const runMockClustering = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      console.log('Running mock clustering for testing...')
      await new Promise((resolve) => setTimeout(resolve, 12000))

      const formattedResults = clusteringAPI.formatForVisualization(MOCK_CLUSTERING_RESULTS)
      setClusteringResults(formattedResults)
      
      // Store clustering results for OnboardingDupePreview
      sessionStorage.setItem('onboarding-clustering-results', JSON.stringify(formattedResults))
      console.log('Stored mock clustering results for OnboardingDupePreview')
      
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

        // Store generated questions for OnboardingDupePreview
        if (response.results?.suggestedQuestions?.length > 0) {
          sessionStorage.setItem('onboarding-suggested-questions', JSON.stringify(response.results.suggestedQuestions))
          console.log(`Stored ${response.results.suggestedQuestions.length} suggested questions for onboarding`)
        }

        // Store clustering results for areas of focus
        sessionStorage.setItem('onboarding-clustering-results', JSON.stringify(formattedResults))
        console.log('Stored clustering results for OnboardingDupePreview')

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
      isTestMode ? 4000 : 6000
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

  // Comment out loading state - keep particle canvas running instead
  // if (isCreatingKBs) {
  //   return (
  //     <div className="min-h-screen bg-stone-800 text-stone-300 flex items-center justify-center">
  //       <div className="text-center">
  //         <div
  //           className="w-16 h-16 border-4 border-stone-600 rounded-full animate-spin mx-auto mb-6"
  //           style={{ borderTopColor: '#62add1', borderRightColor: '#62add1' }}
  //         ></div>
  //         <h2 className="text-2xl font-light mb-4">Creating Your Knowledge Bases</h2>
  //         <p className="text-stone-400">{creationProgress}</p>
  //       </div>
  //     </div>
  //   )
  // }

  // Remove KB review UIs - going directly from clustering to accepting clusters
  // if (flowStage === 'structure-review') {
  //   return (
  //     <KBStructureReview
  //       kbs={createdKBs}
  //       onMerge={handleMergeKBs}
  //       onDelete={handleDeleteKB}
  //       onFinalize={handleFinalizeStructure}
  //     />
  //   )
  // }

  // if (flowStage === 'content-review') {
  //   return (
  //     <KBContentReview
  //       kbs={createdKBs}
  //       onRejectItem={handleRejectItem}
  //       onMoveItem={handleMoveItem}
  //       onCreateKBFromItems={handleCreateKBFromItems}
  //       onFinalize={handleFinalizeContent}
  //       onGoBack={handleGoBackToStructureReview}
  //     />
  //   )
  // }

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
            : flowStage === 'creating-kbs'
              ? 'review' // Keep showing clusters while creating KBs
              : 'complete'
        }
        particles={particles}
        clusters={clusters}
        onSelectCluster={handleSelectCluster}
        stats={{ processed: 0, deduplicated: 0, themes: clusters.length }}
      />

      {/* Test mode indicator */}
      {isTestMode && (
        <div
          className="absolute top-4 left-4 z-30 px-3 py-2 rounded-lg text-sm font-medium border"
          style={{ borderColor: '#62add1', color: '#62add1' }}
        >
          TEST MODE
        </div>
      )}

      {/* Progress indicator during KB creation */}
      {isCreatingKBs && (
        <div className="absolute bottom-4 left-4 z-30 bg-stone-900/80 text-stone-200 px-4 py-3 rounded-lg text-sm border border-stone-600/50 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"></div>
            <span className="font-medium">{creationProgress}</span>
          </div>
        </div>
      )}
    </div>
  )
}
