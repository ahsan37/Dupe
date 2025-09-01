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
      name: 'Project Apollo - Revenue Analysis & Forecasting',
      summary:
        'MRR/ARR trends, pipeline-to-revenue conversion, cohort behavior, and forecast adjustments for Project Apollo.',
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
      name: 'Budget vs Actuals & Variance Drivers',
      summary:
        'Budget adherence, variance explanations by function, and run-rate analysis for Project Helios.',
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
      name: 'Project Apollo - Cash Flow & Working Capital',
      summary:
        'Cash runway, burn rate, collections, AP aging, DSO/DPO trends, and 13-week cash forecasts.',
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
      name: 'Unit Economics & Pricing',
      summary:
        'Gross margin by SKU, CAC/LTV, payback periods, and pricing experiment impacts by segment.',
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
      name: 'Executive & Board Reporting',
      summary:
        'Monthly KPI packs, board deck metrics, narrative, and scenario analysis for leadership.',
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
      name: 'Compliance, Audit & Rev Rec',
      summary:
        'SOX controls, audit PBC requests, policy updates, and revenue recognition (ASC 606).',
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
  const autoCreateKBsFromClusters = useCallback(
    async (clusteringResults) => {
      try {
        setIsCreatingKBs(true)
        setCreationProgress('Preparing knowledge base structure for review...')

        // Get all valid clusters (exclude noise cluster)
        const validClusters = clusteringResults.clusters
          .filter((cluster) => cluster.id !== -1)
          .map((cluster) => ({
            id: cluster.id,
            name: cluster.name,
            summary: cluster.summary,
            items: cluster.items
          }))

        console.log('Auto-creating KBs from clusters:', validClusters)

        // Create KB structure for review (don't create real KBs yet)
        console.log('Creating KB structure for review')
        await new Promise((resolve) => setTimeout(resolve, isTestMode ? 2000 : 1000))

        const desiredTestCounts = [64, 34, 42, 15, 10, 14]
        // Enrich first two items in each KB with more realistic email metadata/content (test mode only)
        const createMockEmail = (kbName, item, idx) => {
          const dateBase = idx === 0 ? '2025-06-01' : '2025-06-02'
          const time = idx === 0 ? '09:34' : '14:12'
          const commonSig = '\n\n—\nBest,\n'
          if (/Revenue Analysis|Forecasting/i.test(kbName)) {
            const sender = idx === 0 ? 'Nina (FP&A) <nina@company.com>' : 'Luis (RevOps) <luis@company.com>'
            const sign = idx === 0 ? 'Nina' : 'Luis'
            return {
              from: sender,
              to: 'Finance <finance@company.com>',
              cc: 'Leadership <leaders@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Revenue update'}\n\nHi team,\n\nKey movements this cycle:` +
                `\n• Win rate improved 2.1 pts; mix shift to enterprise` +
                `\n• Churn concentrated in legacy SMB cohort` +
                `\n• Forecast pulled forward by $420k after late-stage commit` +
                `\n\nActions:\n• Validate stage-3 weighting\n• Track cohort churn mitigations` +
                commonSig + sign
            }
          }
          if (/Budget|Actuals|Variance/i.test(kbName)) {
            const sender = idx === 0 ? 'Omar (FP&A) <omar@company.com>' : 'Priya (Finance) <priya@company.com>'
            const sign = idx === 0 ? 'Omar' : 'Priya'
            return {
              from: sender,
              to: 'Budget Owners <budget-owners@company.com>',
              cc: 'CFO <cfo@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'BvA review'}\n\nHighlights:` +
                `\n• Opex +4.3% vs plan; HC timing explains 2.7%` +
                `\n• Cloud variance linked to unreserved burst; SP commit in progress` +
                `\n• Exit run-rate aligns with Q3 guidance` +
                commonSig + sign
            }
          }
          if (/Cash Flow|Working Capital/i.test(kbName)) {
            const sender = idx === 0 ? 'Grace (Treasury) <grace@company.com>' : 'Arjun (AR) <arjun@company.com>'
            const sign = idx === 0 ? 'Grace' : 'Arjun'
            return {
              from: sender,
              to: 'Finance <finance@company.com>',
              cc: 'Ops <ops@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Cash update'}\n\nSummary:` +
                `\n• Collections on track; 3 at-risk accounts flagged` +
                `\n• DSO up 2 days due to enterprise billing terms` +
                `\n• AP prioritization to protect discounts` +
                `\n\nNext steps:\n• Outreach cadence on top-20\n• Review PO-based invoicing` +
                commonSig + sign
            }
          }
          if (/Unit Economics|Pricing/i.test(kbName)) {
            const sender = idx === 0 ? 'Maya (FP&A) <maya@company.com>' : 'Leo (Analytics) <leo@company.com>'
            const sign = idx === 0 ? 'Maya' : 'Leo'
            return {
              from: sender,
              to: 'Leadership <leaders@company.com>',
              cc: 'GTM <gtm@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Unit economics'}\n\nNotes:` +
                `\n• GM +180 bps after support reclass` +
                `\n• LTV:CAC improved to 3.1x in mid-market` +
                `\n• Pricing test B shows +6% ARPU with stable win rate` +
                commonSig + sign
            }
          }
          if (/Executive|Board/i.test(kbName)) {
            const sender = idx === 0 ? 'CFO <cfo@company.com>' : 'FP&A <fpa@company.com>'
            const sign = idx === 0 ? 'CFO' : 'FP&A'
            return {
              from: sender,
              to: 'Board <board@company.com>',
              cc: 'CEO <ceo@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'KPI pack'}\n\nOverview:` +
                `\n• Growth steady; quality improving` +
                `\n• Runway 18 months on Base; 16 on Bear` +
                `\n• Key asks in appendix` +
                commonSig + sign
            }
          }
          if (/Compliance|Audit|Rev Rec/i.test(kbName)) {
            return {
              from:
                idx === 0
                  ? 'Compliance <compliance@company.com>'
                  : 'Controller <controller@company.com>',
              to: 'Finance <finance@company.com>',
              cc: 'Auditors <audit@firm.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Controls update'}\n\nStatus:` +
                `\n• SOX testing on track; no key exceptions` +
                `\n• Rev rec memo drafted for multi-element deals` +
                `\n• Access certification window opens next week` +
                commonSig + (idx === 0 ? 'Compliance' : 'Controller')
            }
          }
          // Fallback
          return {
            from: 'System <noreply@company.com>',
            to: 'User <you@company.com>',
            date: `${dateBase} ${time}`,
            content: `${item.title || 'Message'}\n\nAutomated notice.`
          }
        }

        const kbStructure = validClusters.map((cluster, index) => {
          const baseItems = cluster.items || []
          const enrichedItems = baseItems.map((item, idx) => {
            if (isTestMode && idx < 2) {
              return {
                ...item,
                ...createMockEmail(cluster.name || '', item, idx)
              }
            }
            return item
          })

          const itemCount =
            isTestMode && desiredTestCounts[index] != null
              ? desiredTestCounts[index]
              : baseItems.length || cluster.size || 0

          return {
            id: `review-kb-${cluster.id}`,
            name: cluster.name,
            summary: cluster.summary,
            originalClusterId: cluster.id,
            itemCount,
            items: enrichedItems,
            canEdit: true
          }
        })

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

  // KB Structure Management Functions yo yo yo
  // test 
  //okay 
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
        summary: kb.summary,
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
        <div
          className="absolute top-4 left-4 z-30 px-3 py-2 rounded-lg text-sm font-medium border"
          style={{ borderColor: '#62add1', color: '#62add1' }}
        >
          TEST MODE
        </div>
      )}

      {/* Clustering timing notice */}
      {/* {isLoading && (
        <div className="absolute top-4 right-4 z-30 bg-stone-900/80 text-stone-200 px-4 py-3 rounded-lg text-sm border border-stone-600/50 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"></div>
            <span className="font-medium">Analyzing your content</span>
          </div>
          <div className="text-xs text-stone-300 mt-1">This usually takes 2-5 minutes</div>
        </div>
      )} */}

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
