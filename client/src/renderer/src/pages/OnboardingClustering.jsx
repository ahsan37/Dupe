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
        'Timelines, deliverables, dependencies, and stakeholder coordination across ongoing projects.',
      items: [
        {
          id: 'item1',
          title: 'Q4 timeline update',
          preview: 'Updated dates for mobile release and web GA…'
        },
        {
          id: 'item2',
          title: 'Risk register – October',
          preview: 'Identified risks and mitigation owners…'
        },
        {
          id: 'item3',
          title: 'Sprint planning notes',
          preview: 'Capacity, carryovers, and top priorities for next sprint…'
        },
        {
          id: 'item4',
          title: 'Client milestone review',
          preview: 'Feedback from ABC on the design deliverables…'
        },
        {
          id: 'item5',
          title: 'Launch checklist draft',
          preview: 'Go/no-go criteria and comms plan outline…'
        },
        {
          id: 'item6',
          title: 'Dependencies with data team',
          preview: 'Sequencing work with analytics for handoff…'
        }
      ]
    },
    {
      id: 2,
      name: 'Client Communications',
      summary:
        'Client feedback, requirement clarifications, SOW changes, support escalations, and relationship updates.',
      items: [
        {
          id: 'item7',
          title: 'ABC Corp feedback',
          preview: 'Prototype usability notes and follow-ups…'
        },
        {
          id: 'item8',
          title: 'SOW change request',
          preview: 'Scope adjustment for integration timeline…'
        },
        {
          id: 'item9',
          title: 'Quarterly business review',
          preview: 'Account health, usage, and expansion opportunities…'
        },
        {
          id: 'item10',
          title: 'Support escalation thread',
          preview: 'Priority bug affecting export for VIP client…'
        },
        {
          id: 'item11',
          title: 'Renewal discussion',
          preview: 'Pricing questions and contract terms…'
        }
      ]
    },
    {
      id: 3,
      name: 'Technical Architecture & Development',
      summary:
        'Architecture decisions, PR reviews, migration plans, and code-level implementation details.',
      items: [
        {
          id: 'item12',
          title: 'Microservices proposal',
          preview: 'Event-driven design and service boundaries…'
        },
        {
          id: 'item13',
          title: 'Database migration plan',
          preview: 'Zero-downtime cutover strategy and rollback…'
        },
        {
          id: 'item14',
          title: 'API versioning approach',
          preview: 'Deprecation policy and compatibility notes…'
        },
        {
          id: 'item15',
          title: 'Code review guidelines',
          preview: 'Standards for tests, security, and performance…'
        },
        {
          id: 'item16',
          title: 'Auth token refresh bug',
          preview: 'Root cause and patch PR link…'
        },
        {
          id: 'item17',
          title: 'Caching strategy update',
          preview: 'CDN rules and edge invalidation policy…'
        }
      ]
    },
    {
      id: 4,
      name: 'Team Coordination & Meetings',
      summary:
        'Weekly standups, retrospectives, cross-team syncs, and planning workshops.',
      items: [
        {
          id: 'item18',
          title: 'Weekly team standup',
          preview: 'Blockers, progress, and priorities…'
        },
        {
          id: 'item19',
          title: 'Sprint retrospective',
          preview: 'What went well and action items…'
        },
        {
          id: 'item20',
          title: 'Design <> Eng sync',
          preview: 'Handoff readiness and open questions…'
        },
        {
          id: 'item21',
          title: 'Incident postmortem',
          preview: 'Timeline, impact, and prevention measures…'
        }
      ]
    },
    {
      id: 5,
      name: 'Sales & Pipeline',
      summary:
        'Prospect outreach, discovery notes, deal stages, objections, and next steps.',
      items: [
        {
          id: 'item22',
          title: 'Discovery call notes – Acme',
          preview: 'Pain points around onboarding and analytics…'
        },
        {
          id: 'item23',
          title: 'Follow-up template v2',
          preview: 'Refined messaging for security-conscious prospects…'
        },
        {
          id: 'item24',
          title: 'Pipeline review – Week 42',
          preview: 'Stage changes, forecast, and risks…'
        },
        {
          id: 'item25',
          title: 'Pricing objection handling',
          preview: 'Bundling strategy and ROI calculator…'
        },
        {
          id: 'item26',
          title: 'Legal redlines – MSA',
          preview: 'Data residency and liability clauses…'
        }
      ]
    },
    {
      id: 6,
      name: 'Product Strategy & Roadmap',
      summary:
        'Vision docs, prioritization debates, user research insights, and roadmap planning.',
      items: [
        {
          id: 'item27',
          title: '2025 product bets',
          preview: 'Platform unification and AI-powered workflows…'
        },
        {
          id: 'item28',
          title: 'Roadmap prioritization',
          preview: 'RICE scores and dependency notes…'
        },
        {
          id: 'item29',
          title: 'User interviews – highlights',
          preview: 'Top friction points and requested outcomes…'
        },
        {
          id: 'item30',
          title: 'Competitive analysis',
          preview: 'Feature gaps versus top 3 alternatives…'
        },
        {
          id: 'item31',
          title: 'Launch comms plan',
          preview: 'Channels, audiences, and success metrics…'
        },
        {
          id: 'item32',
          title: 'OKR draft – H1',
          preview: 'Themes, key results, and owners…'
        }
      ]
    }
  ],
  stats: {
    totalItems: 32,
    totalClusters: 6,
    noisePoints: 2,
    accuracy: 0.91,
    processingTime: 3540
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
          if (/Project Management/i.test(kbName)) {
            return {
              from: idx === 0 ? 'Priya Shah <priya@company.com>' : 'Jon Ortega <jon@company.com>',
              to: 'Product Team <product@company.com>',
              cc: 'Stakeholders <stakeholders@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Update'}\n\nHi team,\n\nHere are the latest updates on timelines and deliverables:` +
                `\n• Adjusted mobile release to 11/14 to align QA availability` +
                `\n• Web GA remains on track for 12/01 pending final approvals` +
                `\n• Dependencies with Analytics confirmed for week 45` +
                `\n\nAction Items:\n• Priya to confirm comms plan draft\n• Jon to finalize dependency matrix` +
                commonSig + (idx === 0 ? 'Priya' : 'Jon')
            }
          }
          if (/Client Communications/i.test(kbName)) {
            return {
              from: idx === 0 ? 'Alex Rivera <alex@company.com>' : 'Support Escalations <support@company.com>',
              to: idx === 0 ? 'Dana (ABC Corp) <dana@abccorp.com>' : 'VIP Watchlist <vip@company.com>',
              cc: idx === 0 ? 'CSM Team <csm@company.com>' : 'SE Team <solutions@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Client thread'}\n\nHi ${idx === 0 ? 'Dana' : 'team'},\n\n` +
                (idx === 0
                  ? 'Thanks for the prototype feedback. We addressed the navigation issue and improved initial load times. Next steps:'
                  : 'High-priority export bug affecting VIP client has been mitigated. Summary and follow-ups:') +
                `\n• Patch deployed to staging for validation\n• Tracking performance over the next 48 hours\n• Preparing hotfix for production if needed` +
                commonSig + (idx === 0 ? 'Alex' : 'Support')
            }
          }
          if (/Technical Architecture/i.test(kbName)) {
            return {
              from: idx === 0 ? 'Mei Lin <mei@company.com>' : 'Arjun Patel <arjun@company.com>',
              to: 'Engineering <eng@company.com>',
              cc: 'Architecture Review Board <arb@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Design note'}\n\nOverview:\nWe propose adopting an event-driven approach with clearly defined boundaries.` +
                `\n\nKey Decisions:\n• Use Kafka topics per bounded context\n• Version API via Accept headers\n• Introduce read replicas for analytics` +
                `\n\nRisks:\n• Cross-context coupling\n• Migration complexity` +
                commonSig + (idx === 0 ? 'Mei' : 'Arjun')
            }
          }
          if (/Team Coordination/i.test(kbName)) {
            return {
              from: idx === 0 ? 'Team Bot <noreply@company.com>' : 'Scrum Master <scrum@company.com>',
              to: 'Engineering <eng@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Standup' }\n\nYesterday:\n• Finished auth token refresh\n• Reviewed caching PR` +
                `\n\nToday:\n• Ship export hotfix\n• Pair on data ingestion` +
                `\n\nBlockers:\n• Awaiting credentials for partner sandbox` +
                commonSig + (idx === 0 ? 'Team Bot' : 'Rae')
            }
          }
          if (/Sales & Pipeline/i.test(kbName)) {
            return {
              from: idx === 0 ? 'Jordan (AE) <jordan@company.com>' : 'Jordan (AE) <jordan@company.com>',
              to: idx === 0 ? 'Acme Buying Team <team@acme.com>' : 'Sales Leadership <sales@company.com>',
              cc: idx === 0 ? 'SE Team <solutions@company.com>' : 'RevOps <revops@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Discovery notes'}\n\nHighlights from the discovery:` +
                `\n• Onboarding friction around SSO setup\n• Need export audit logs\n• Security review in two weeks` +
                `\n\nNext Steps:\n• Share revised proposal\n• Schedule technical validation` +
                commonSig + 'Jordan'
            }
          }
          if (/Product Strategy/i.test(kbName)) {
            return {
              from: idx === 0 ? 'Maya (PM) <maya@company.com>' : 'Rahul (PMM) <rahul@company.com>',
              to: 'Leadership <leaders@company.com>',
              cc: 'Product <product@company.com>',
              date: `${dateBase} ${time}`,
              content:
                `${item.title || 'Roadmap discussion'}\n\nContext:\nWe synthesized research and competitive analysis.` +
                `\n\nTop Themes:\n• Platform unification\n• AI-assisted workflows\n• Admin productivity` +
                `\n\nProposed Bets:\n• Consolidate editors\n• Embed summarization and routing\n• Improve permissions UX` +
                commonSig + (idx === 0 ? 'Maya' : 'Rahul')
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
      await new Promise((resolve) => setTimeout(resolve, 20000))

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
