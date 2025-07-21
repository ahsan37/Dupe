import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useKnowledgeBases } from '../hooks/useKnowledgeBases'
import { useKnowledgeItems } from '../hooks/useKnowledgeItems'
import { useConnections } from '../hooks/useConnections'
import { knowledgeBasesAPI } from '../api'
import {
  FiArrowLeft,
  FiTrash2,
  FiShare2,
  FiDownload,
  FiFileText,
  FiUsers,
  FiGlobe,
  FiLock,
  FiCalendar,
  FiUser,
  FiX,
  FiMaximize2,
  FiTrendingUp,
  FiZap,
  FiTarget,
  FiEye,
  FiRefreshCw,
  FiFilter,
  FiClock
} from 'react-icons/fi'

export default function ViewKB() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { knowledgeBases, deleteKnowledgeBase, loading: kbLoading } = useKnowledgeBases()
  const { knowledgeItems, loading: itemsLoading } = useKnowledgeItems(id)
  const { shareableConnections, shareKnowledgeBase, isSharing } = useConnections()
  const [activeTab, setActiveTab] = useState('intelligence')
  const [selectedItem, setSelectedItem] = useState(null)
  const [showContentModal, setShowContentModal] = useState(false)

  // Share modal state
  const [showShareModal, setShowShareModal] = useState(false)
  const [selectedConnection, setSelectedConnection] = useState('')
  const [sharePermission, setSharePermission] = useState('read')

  // Sharing info state
  const [sharingInfo, setSharingInfo] = useState(null)
  const [loadingSharingInfo, setLoadingSharingInfo] = useState(false)

  // Find the current KB from the list
  const kb = knowledgeBases.find((kb) => kb.id === id)
  const loading = kbLoading || itemsLoading

  // Intelligent content analysis
  const contentIntelligence = {
    // Extract key topics from content
    topTopics: getTopTopics(knowledgeItems),

    // Content health metrics
    health: {
      freshness: getContentFreshness(knowledgeItems),
      duplicates: findPotentialDuplicates(knowledgeItems),
      completeness: calculateCompleteness(knowledgeItems),
      quality: assessContentQuality(knowledgeItems)
    },

    // Content distribution
    distribution: {
      bySource: getSourceDistribution(knowledgeItems),
      byDate: getDateDistribution(knowledgeItems),
      byLength: getLengthDistribution(knowledgeItems)
    },

    // Insights and recommendations
    insights: generateInsights(knowledgeItems),

    // Most valuable content
    topContent: getMostValuableContent(knowledgeItems)
  }

  // Helper functions for content analysis
  function getTopTopics(items) {
    const topicMap = new Map()

    items.forEach((item) => {
      const text = (item.raw_text || '').toLowerCase()
      const title = (item.title || '').toLowerCase()
      const allText = `${title} ${text}`

      // Extract key terms (simplified NLP)
      const words = allText.match(/\b[a-z]{4,}\b/g) || []
      words.forEach((word) => {
        if (isSignificantWord(word)) {
          topicMap.set(word, (topicMap.get(word) || 0) + 1)
        }
      })
    })

    return Array.from(topicMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([topic, count]) => ({ topic, count, percentage: (count / items.length) * 100 }))
  }

  function isSignificantWord(word) {
    const stopWords = [
      'this',
      'that',
      'with',
      'have',
      'will',
      'been',
      'from',
      'they',
      'know',
      'want',
      'were',
      'said',
      'each',
      'which',
      'their',
      'time',
      'would',
      'there',
      'what',
      'about',
      'when',
      'them',
      'some',
      'could',
      'other',
      'after',
      'first',
      'well',
      'water',
      'very',
      'these',
      'call',
      'where',
      'much',
      'find',
      'right',
      'still',
      'move',
      'every',
      'came',
      'work',
      'just',
      'should',
      'those',
      'before',
      'going',
      'think',
      'even',
      'through',
      'being',
      'here',
      'only',
      'see',
      'also',
      'back',
      'after',
      'use',
      'two',
      'how',
      'our',
      'work',
      'out',
      'day',
      'get',
      'has',
      'him',
      'his',
      'had',
      'let',
      'put',
      'too',
      'old',
      'any',
      'may',
      'say',
      'she',
      'its',
      'our',
      'out',
      'day',
      'get',
      'use',
      'man',
      'new',
      'now',
      'way',
      'may',
      'say'
    ]
    return !stopWords.includes(word) && word.length > 3
  }

  function getContentFreshness(items) {
    const now = new Date()
    const fresh = items.filter((item) => {
      const age = now - new Date(item.created_at || item.ingested_at)
      return age < 30 * 24 * 60 * 60 * 1000 // 30 days
    }).length

    const stale = items.filter((item) => {
      const age = now - new Date(item.created_at || item.ingested_at)
      return age > 180 * 24 * 60 * 60 * 1000 // 180 days
    }).length

    return {
      fresh: fresh,
      recent: items.length - fresh - stale,
      stale: stale,
      freshScore: items.length > 0 ? Math.round((fresh / items.length) * 100) : 0
    }
  }

  function findPotentialDuplicates(items) {
    const duplicates = []

    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const similarity = calculateSimilarity(items[i], items[j])
        if (similarity > 0.7) {
          duplicates.push({
            items: [items[i], items[j]],
            similarity: Math.round(similarity * 100)
          })
        }
      }
    }

    return duplicates.slice(0, 5) // Top 5 potential duplicates
  }

  function calculateSimilarity(item1, item2) {
    const title1 = (item1.title || '').toLowerCase()
    const title2 = (item2.title || '').toLowerCase()

    // Simple similarity based on title overlap
    if (title1 === title2) return 1.0
    if (title1.includes(title2) || title2.includes(title1)) return 0.8

    const words1 = new Set(title1.split(/\s+/))
    const words2 = new Set(title2.split(/\s+/))
    const intersection = new Set([...words1].filter((x) => words2.has(x)))
    const union = new Set([...words1, ...words2])

    return intersection.size / union.size
  }

  function calculateCompleteness(items) {
    // Assess how complete the knowledge base is
    const topics = getTopTopics(items)
    const coverage = topics.length > 8 ? 'comprehensive' : topics.length > 4 ? 'moderate' : 'basic'
    const score = Math.min(100, (topics.length / 10) * 100)

    return { coverage, score: Math.round(score), topicCount: topics.length }
  }

  function assessContentQuality(items) {
    let qualityScore = 0
    let factors = []

    // Factor 1: Content with titles vs without
    const titledContent = items.filter((item) => item.title && item.title.trim()).length
    const titleScore = items.length > 0 ? (titledContent / items.length) * 30 : 0
    qualityScore += titleScore
    factors.push({ name: 'Titled Content', score: Math.round(titleScore), max: 30 })

    // Factor 2: Content length distribution
    const avgLength =
      items.reduce((sum, item) => sum + (item.raw_text?.length || 0), 0) / Math.max(items.length, 1)
    const lengthScore = Math.min(30, (avgLength / 1000) * 30)
    qualityScore += lengthScore
    factors.push({ name: 'Content Depth', score: Math.round(lengthScore), max: 30 })

    // Factor 3: Source diversity
    const sourceTypes = new Set(items.map((item) => item.source_type)).size
    const diversityScore = Math.min(40, sourceTypes * 10)
    qualityScore += diversityScore
    factors.push({ name: 'Source Diversity', score: Math.round(diversityScore), max: 40 })

    return {
      overall: Math.round(qualityScore),
      factors,
      grade: qualityScore >= 80 ? 'A' : qualityScore >= 60 ? 'B' : qualityScore >= 40 ? 'C' : 'D'
    }
  }

  function getSourceDistribution(items) {
    const distribution = {}
    items.forEach((item) => {
      const source = item.source_type || 'unknown'
      distribution[source] = (distribution[source] || 0) + 1
    })
    return Object.entries(distribution).map(([source, count]) => ({ source, count }))
  }

  function getDateDistribution(items) {
    const now = new Date()
    const thisWeek = items.filter((item) => {
      const age = now - new Date(item.created_at || item.ingested_at)
      return age < 7 * 24 * 60 * 60 * 1000
    }).length

    const thisMonth = items.filter((item) => {
      const age = now - new Date(item.created_at || item.ingested_at)
      return age < 30 * 24 * 60 * 60 * 1000
    }).length

    return {
      thisWeek,
      thisMonth: thisMonth - thisWeek,
      older: items.length - thisMonth
    }
  }

  function getLengthDistribution(items) {
    const short = items.filter((item) => (item.raw_text?.length || 0) < 500).length
    const medium = items.filter((item) => {
      const len = item.raw_text?.length || 0
      return len >= 500 && len < 2000
    }).length
    const long = items.filter((item) => (item.raw_text?.length || 0) >= 2000).length

    return { short, medium, long }
  }

  function generateInsights(items) {
    const insights = []

    if (items.length === 0) {
      insights.push({
        type: 'opportunity',
        icon: FiTarget,
        title: 'Empty Knowledge Base',
        description: 'Start building your knowledge by adding your first content.',
        action: 'Add Content',
        actionUrl: `/kb/${id}/add-content`
      })
      return insights
    }

    // Freshness insight
    const freshness = getContentFreshness(items)
    if (freshness.stale > freshness.fresh) {
      insights.push({
        type: 'warning',
        icon: FiClock,
        title: 'Content Getting Stale',
        description: `${freshness.stale} items are over 6 months old. Consider updating or archiving.`,
        action: 'Review Content'
      })
    }

    // Duplicates insight
    const duplicates = findPotentialDuplicates(items)
    if (duplicates.length > 0) {
      insights.push({
        type: 'improvement',
        icon: FiRefreshCw,
        title: 'Potential Duplicates Found',
        description: `Found ${duplicates.length} potential duplicate pairs. Merging could improve organization.`,
        action: 'Review Duplicates'
      })
    }

    // Growth opportunity
    const topics = getTopTopics(items)
    if (topics.length > 0) {
      insights.push({
        type: 'opportunity',
        icon: FiTrendingUp,
        title: 'Expand Your Knowledge',
        description: `Strong coverage of "${topics[0].topic}". Consider adding related topics.`,
        action: 'Explore Topics'
      })
    }

    return insights.slice(0, 3)
  }

  function getMostValuableContent(items) {
    // Simulate content value based on various factors
    return items
      .map((item) => ({
        ...item,
        value: calculateContentValue(item)
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
  }

  function calculateContentValue(item) {
    let value = 0

    // Length suggests depth
    value += Math.min(50, (item.raw_text?.length || 0) / 100)

    // Having a title suggests organization
    if (item.title) value += 20

    // Recency adds value
    const age = Date.now() - new Date(item.created_at || item.ingested_at)
    const daysSinceCreation = age / (1000 * 60 * 60 * 24)
    value += Math.max(0, 30 - daysSinceCreation / 10)

    return Math.round(value)
  }

  const handleDeleteKB = async () => {
    if (
      !confirm('Are you sure you want to delete this knowledge base? This action cannot be undone.')
    ) {
      return
    }

    try {
      await deleteKnowledgeBase(id)
      navigate('/kbmanager')
    } catch (err) {
      console.error('Error deleting KB:', err)
    }
  }

  const handleShareKB = () => {
    if (shareableConnections.length === 0) {
      alert('You need to have accepted connections to share knowledge bases.')
      return
    }

    setSelectedConnection('')
    setSharePermission('read')
    setShowShareModal(true)
  }

  const handleShareSubmit = async (e) => {
    e.preventDefault()

    if (!selectedConnection) {
      return
    }

    try {
      await shareKnowledgeBase({
        kbId: id,
        shareData: {
          grantee_user_id: selectedConnection,
          permission: sharePermission
        }
      })

      setShowShareModal(false)
      alert('Knowledge base shared successfully!')
    } catch (err) {
      console.error('Error sharing KB:', err)
      alert('Failed to share knowledge base: ' + err.message)
    }
  }

  const closeShareModal = () => {
    setShowShareModal(false)
  }

  const fetchSharingInfo = async () => {
    if (!kb || !kb.is_own) return

    setLoadingSharingInfo(true)
    try {
      const info = await knowledgeBasesAPI.getKnowledgeBaseSharing(kb.id)
      setSharingInfo(info)
    } catch (err) {
      console.error('Error fetching sharing info:', err)
      setSharingInfo({ error: err.message })
    } finally {
      setLoadingSharingInfo(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'settings' && kb && kb.is_own && !sharingInfo) {
      fetchSharingInfo()
    }
  }, [activeTab, kb])

  const handleViewContent = (item) => {
    setSelectedItem(item)
    setShowContentModal(true)
  }

  const closeContentModal = () => {
    setShowContentModal(false)
    setSelectedItem(null)
  }

  const getVisibilityIcon = (visibility) => {
    switch (visibility) {
      case 'private':
        return <FiLock className="w-4 h-4 text-stone-500" />
      case 'org':
        return <FiUsers className="w-4 h-4" style={{ color: '#62add1' }} />
      case 'public':
        return <FiGlobe className="w-4 h-4 text-stone-500" />
      default:
        return <FiLock className="w-4 h-4 text-stone-500" />
    }
  }

  const getSourceTypeIcon = (sourceType) => {
    switch (sourceType) {
      case 'email':
        return '📧'
      case 'slack':
        return '💬'
      case 'notes':
        return '📝'
      case 'files':
        return '📁'
      case 'text_note':
        return '📄'
      default:
        return '📋'
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 flex items-center justify-center">
        <div
          className="animate-spin rounded-full h-6 w-6 border-b-2"
          style={{ borderBottomColor: '#62add1' }}
        ></div>
      </div>
    )
  }

  if (!kb) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="bg-stone-50/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
            <h2 className="text-base font-medium text-stone-900 mb-2">Knowledge base not found</h2>
            <p className="text-stone-700 text-sm mb-4">
              The knowledge base you are looking for does not exist or you do not have access to it.
            </p>
            <button
              onClick={() => navigate('/kbmanager')}
              className="flex items-center space-x-2 text-stone-700 hover:text-stone-900 text-sm font-medium"
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>Back to Knowledge Bases</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate('/kbmanager')}
            className="flex items-center space-x-2 text-stone-600 hover:text-stone-900 transition-colors"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to Knowledge Bases</span>
          </button>

          {kb && (
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate(`/kb/${id}/add-content`)}
                className="flex items-center space-x-2 px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium"
                style={{ backgroundColor: '#62add1' }}
                onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
              >
                <FiDownload className="w-4 h-4" />
                <span>Add Content</span>
              </button>
              <button
                onClick={handleShareKB}
                className="flex items-center space-x-2 px-3 py-2 text-stone-700 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
              >
                <FiShare2 className="w-4 h-4" />
                <span>Share</span>
              </button>
              <button
                onClick={handleDeleteKB}
                className="flex items-center space-x-2 px-3 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors text-sm font-medium"
              >
                <FiTrash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Knowledge Base Header */}
        <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6 mb-6">
          <div className="flex items-start">
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-2xl font-medium text-stone-900">{kb.name}</h1>
              </div>

              {kb.description && <p className="text-stone-600 mb-4">{kb.description}</p>}

              <div className="flex items-center space-x-6 text-sm text-stone-500">
                <div className="flex items-center space-x-2">
                  <FiFileText className="w-4 h-4" />
                  <span>{knowledgeItems.length} items</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiZap className="w-4 h-4" />
                  <span>Quality: {contentIntelligence.health.quality.grade}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiTrendingUp className="w-4 h-4" />
                  <span>{contentIntelligence.health.freshness.freshScore}% fresh</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FiCalendar className="w-4 h-4" />
                  <span>
                    Updated {new Date(kb.updated_at || kb.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-stone-200/50 mb-6">
          <nav className="-mb-px flex space-x-6">
            {[
              { id: 'intelligence', label: 'Intelligence', icon: FiZap },
              { id: 'content', label: `Content (${knowledgeItems.length})`, icon: FiFileText },
              { id: 'settings', label: 'Settings', icon: FiUser }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'text-white'
                    : 'text-stone-600 border-transparent hover:text-stone-900'
                }`}
                style={
                  activeTab === tab.id
                    ? {
                        borderColor: '#62add1',
                        color: '#62add1'
                      }
                    : {}
                }
              >
                <tab.icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {activeTab === 'intelligence' && (
          <div className="space-y-6">
            {/* Insights Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {contentIntelligence.insights.map((insight, index) => (
                <div
                  key={index}
                  className={`bg-white/80 backdrop-blur border rounded-xl p-5 ${
                    insight.type === 'warning'
                      ? 'border-stone-300'
                      : insight.type === 'improvement'
                        ? 'border-blue-200'
                        : 'border-stone-300'
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    <insight.icon
                      className={`w-5 h-5 mt-0.5 ${
                        insight.type === 'warning'
                          ? 'text-stone-500'
                          : insight.type === 'improvement'
                            ? 'text-blue-500'
                            : 'text-stone-500'
                      }`}
                    />
                    <div className="flex-1">
                      <h3 className="font-medium text-stone-900 mb-1">{insight.title}</h3>
                      <p className="text-sm text-stone-600 mb-3">{insight.description}</p>
                      {insight.action && (
                        <button
                          onClick={() => insight.actionUrl && navigate(insight.actionUrl)}
                          className="text-sm font-medium transition-colors"
                          style={{ color: '#62add1' }}
                          onMouseEnter={(e) => (e.target.style.color = '#4a8fb8')}
                          onMouseLeave={(e) => (e.target.style.color = '#62add1')}
                        >
                          {insight.action} →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Knowledge Intelligence Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Content Health Dashboard */}
              <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
                <div className="flex items-center space-x-2 mb-4">
                  <FiZap className="w-5 h-5" style={{ color: '#62add1' }} />
                  <h3 className="font-medium text-stone-900">Content Health</h3>
                </div>

                <div className="space-y-4">
                  {/* Overall Quality Score */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-stone-700">Overall Quality</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-16 bg-stone-200 rounded-full h-2">
                        <div
                          className="h-2 rounded-full transition-all duration-300"
                          style={{
                            backgroundColor: '#62add1',
                            width: `${contentIntelligence.health.quality.overall}%`
                          }}
                        ></div>
                      </div>
                      <span className="text-lg font-medium" style={{ color: '#62add1' }}>
                        {contentIntelligence.health.quality.grade}
                      </span>
                    </div>
                  </div>

                  {/* Quality Factors */}
                  <div className="space-y-2">
                    {contentIntelligence.health.quality.factors.map((factor, index) => (
                      <div key={index} className="flex items-center justify-between text-sm">
                        <span className="text-stone-600">{factor.name}</span>
                        <div className="flex items-center space-x-2">
                          <div className="w-12 bg-stone-200 rounded-full h-1.5">
                            <div
                              className="h-1.5 rounded-full"
                              style={{
                                backgroundColor: '#62add1',
                                width: `${(factor.score / factor.max) * 100}%`
                              }}
                            ></div>
                          </div>
                          <span className="text-xs text-stone-500 w-8 text-right">
                            {Math.round((factor.score / factor.max) * 100)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Freshness Indicator */}
                  <div className="border-t border-stone-200 pt-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-stone-700">Content Freshness</span>
                      <span className="text-sm" style={{ color: '#62add1' }}>
                        {contentIntelligence.health.freshness.freshScore}%
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="text-center">
                        <div className="text-stone-700 font-medium">
                          {contentIntelligence.health.freshness.fresh}
                        </div>
                        <div className="text-stone-500">Fresh</div>
                      </div>
                      <div className="text-center">
                        <div className="text-stone-700 font-medium">
                          {contentIntelligence.health.freshness.recent}
                        </div>
                        <div className="text-stone-500">Recent</div>
                      </div>
                      <div className="text-center">
                        <div className="text-stone-700 font-medium">
                          {contentIntelligence.health.freshness.stale}
                        </div>
                        <div className="text-stone-500">Stale</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Topic Intelligence */}
              <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
                <div className="flex items-center space-x-2 mb-4">
                  <FiTarget className="w-5 h-5" style={{ color: '#62add1' }} />
                  <h3 className="font-medium text-stone-900">Knowledge Topics</h3>
                </div>

                {contentIntelligence.topTopics.length > 0 ? (
                  <div className="space-y-3">
                    {contentIntelligence.topTopics.slice(0, 8).map((topic, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <span
                            className="px-2 py-1 rounded text-xs font-medium capitalize"
                            style={{
                              backgroundColor: 'rgba(98, 173, 209, 0.1)',
                              color: '#4a8fb8'
                            }}
                          >
                            {topic.topic}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-16 bg-stone-200 rounded-full h-1.5">
                            <div
                              className="h-1.5 rounded-full"
                              style={{
                                backgroundColor: '#62add1',
                                width: `${Math.min(100, topic.percentage * 2)}%`
                              }}
                            ></div>
                          </div>
                          <span className="text-xs text-stone-500 w-6 text-right">
                            {topic.count}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FiTarget className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                    <p className="text-stone-500 text-sm">No topics identified yet</p>
                  </div>
                )}
              </div>
            </div>

            {/* Most Valuable Content */}
            <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <FiTrendingUp className="w-5 h-5" style={{ color: '#62add1' }} />
                  <h3 className="font-medium text-stone-900">High-Value Content</h3>
                </div>
                <button
                  onClick={() => setActiveTab('content')}
                  className="text-sm text-stone-500 hover:text-stone-700"
                >
                  View All →
                </button>
              </div>

              {contentIntelligence.topContent.length > 0 ? (
                <div className="space-y-3">
                  {contentIntelligence.topContent.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 border border-stone-200/60 rounded-lg hover:bg-stone-50/40 transition-colors cursor-pointer"
                      onClick={() => handleViewContent(item)}
                    >
                      <div className="flex items-center space-x-3">
                        <FiFileText className="w-4 h-4 text-stone-400" />
                        <div>
                          <p className="font-medium text-stone-900 text-sm">
                            {item.title || `${item.source_type} Content`}
                          </p>
                          <p className="text-xs text-stone-500">
                            {item.source_type} •{' '}
                            {new Date(item.created_at || item.ingested_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="text-right">
                          <div className="text-xs font-medium" style={{ color: '#62add1' }}>
                            Value: {item.value}
                          </div>
                        </div>
                        <FiEye className="w-4 h-4 text-stone-400" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FiFileText className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="text-stone-500 text-sm">No content to analyze</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'content' && (
          <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl">
            <div className="p-6 border-b border-stone-200/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <h3 className="font-medium text-stone-900 text-base">Content Library</h3>
                  <div className="flex items-center space-x-2 text-sm text-stone-500">
                    <span>{knowledgeItems.length} items</span>
                    <span>•</span>
                    <span>
                      {Math.round(
                        knowledgeItems.reduce(
                          (sum, item) => sum + (item.raw_text?.length || 0),
                          0
                        ) / 1000
                      )}
                      k characters
                    </span>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <button className="flex items-center space-x-2 px-3 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm">
                    <FiFilter className="w-4 h-4" />
                    <span>Filter</span>
                  </button>
                  <button
                    onClick={() => navigate(`/kb/${id}/add-content`)}
                    className="flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors text-sm font-medium text-white"
                    style={{ backgroundColor: '#62add1' }}
                    onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                    onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
                  >
                    <FiDownload className="w-4 h-4" />
                    <span>Add Content</span>
                  </button>
                </div>
              </div>
            </div>
            <div className="p-6">
              {knowledgeItems.length > 0 ? (
                <div className="space-y-3">
                  {knowledgeItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 border border-stone-200/60 rounded-lg hover:bg-stone-50/40 transition-colors cursor-pointer"
                      onClick={() => handleViewContent(item)}
                    >
                      <div className="flex items-center space-x-3">
                        <span className="text-lg">{getSourceTypeIcon(item.source_type)}</span>
                        <div>
                          <p className="font-medium text-stone-900 text-sm">
                            {item.title || `${item.source_type} Content`}
                          </p>
                          <p className="text-xs text-stone-500">
                            {item.source_type} • Added{' '}
                            {new Date(item.created_at || item.ingested_at).toLocaleDateString()}
                            {item.raw_text &&
                              ` • ${Math.round(item.raw_text.length / 100) * 100} chars`}
                          </p>
                          {item.raw_text && (
                            <p className="text-xs text-stone-400 mt-1 truncate max-w-md">
                              {item.raw_text.substring(0, 120)}...
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span
                          className="px-2 py-0.5 rounded text-xs"
                          style={{
                            backgroundColor: 'rgba(98, 173, 209, 0.15)',
                            color: '#4a8fb8'
                          }}
                        >
                          {item.source_type}
                        </span>
                        <button
                          className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleViewContent(item)
                          }}
                        >
                          <FiMaximize2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-stone-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                    <FiFileText className="w-8 h-8 text-stone-400" />
                  </div>
                  <p className="text-stone-500 mb-4">No content in this knowledge base yet.</p>
                  <button
                    onClick={() => navigate(`/kb/${id}/add-content`)}
                    className="px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors"
                    style={{ backgroundColor: '#62add1' }}
                    onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                    onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
                  >
                    Add Your First Content
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="bg-white/80 backdrop-blur border border-stone-200/60 rounded-xl p-6">
            <h3 className="font-medium text-stone-900 mb-4 text-base">Knowledge Base Settings</h3>
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-2">Visibility</label>
                <p className="text-xs text-stone-600 mb-3">
                  Control who can access this knowledge base
                </p>
                <div className="flex items-center space-x-2">
                  {getVisibilityIcon(kb.visibility)}
                  <span className="capitalize text-sm text-stone-700">{kb.visibility}</span>
                </div>
              </div>

              {/* Sharing Information */}
              {kb.is_own && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-medium text-stone-700">
                      Shared Access
                    </label>
                    <button
                      onClick={fetchSharingInfo}
                      disabled={loadingSharingInfo}
                      className="text-xs text-stone-500 hover:text-stone-700 disabled:opacity-50"
                    >
                      {loadingSharingInfo ? 'Loading...' : 'Refresh'}
                    </button>
                  </div>
                  <p className="text-xs text-stone-600 mb-3">
                    Users who have been granted access to this knowledge base
                  </p>

                  {loadingSharingInfo ? (
                    <div className="flex items-center justify-center py-6">
                      <div
                        className="animate-spin rounded-full h-4 w-4 border-b-2"
                        style={{ borderBottomColor: '#62add1' }}
                      ></div>
                    </div>
                  ) : sharingInfo && sharingInfo.error ? (
                    <div className="p-3 bg-stone-50 rounded-lg">
                      <p className="text-xs text-stone-700">{sharingInfo.error}</p>
                    </div>
                  ) : sharingInfo &&
                    sharingInfo.shared_with &&
                    sharingInfo.shared_with.length > 0 ? (
                    <div className="space-y-2">
                      {sharingInfo.shared_with.map((user, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-stone-50 rounded-lg"
                        >
                          <div className="flex-1">
                            <p className="font-medium text-stone-900 text-xs">
                              {user.display_name || user.email}
                            </p>
                            {user.display_name && user.email && (
                              <p className="text-xs text-stone-500">{user.email}</p>
                            )}
                            <p className="text-xs text-stone-500 mt-1">
                              Shared{' '}
                              {new Date(user.shared_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                user.permission === 'write'
                                  ? 'bg-stone-100 text-stone-700'
                                  : 'bg-blue-100 text-blue-700'
                              }`}
                            >
                              {user.permission === 'write' ? 'Read & Write' : 'Read Only'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : sharingInfo ? (
                    <div className="text-center py-6">
                      <div className="w-8 h-8 bg-stone-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                        <FiUsers className="w-4 h-4 text-stone-400" />
                      </div>
                      <p className="text-xs text-stone-500">
                        This knowledge base hasn&apos;t been shared with anyone yet.
                      </p>
                      <button
                        onClick={handleShareKB}
                        className="mt-2 text-xs font-medium hover:underline"
                        style={{ color: '#62add1' }}
                      >
                        Share Knowledge Base
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-xs text-stone-400">
                        Click refresh to load sharing information
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-2">
                  Knowledge Base ID
                </label>
                <p className="text-xs text-stone-500 font-mono">{kb.id}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Content Modal - keeping the existing modal */}
      {showContentModal && selectedItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-stone-200">
              <div className="flex items-center space-x-3">
                <span className="text-xl">{getSourceTypeIcon(selectedItem.source_type)}</span>
                <div>
                  <h2 className="text-lg font-medium text-stone-900">
                    {selectedItem.title || `${selectedItem.source_type} Content`}
                  </h2>
                  <p className="text-sm text-stone-500">
                    {selectedItem.source_type} • Added{' '}
                    {new Date(
                      selectedItem.created_at || selectedItem.ingested_at
                    ).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <button
                onClick={closeContentModal}
                className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 scrollbar-hide">
              <div>
                <h3 className="text-sm font-medium text-stone-700 mb-3">Content</h3>
                <div className="bg-stone-50 rounded-lg p-4 max-h-96 overflow-y-auto scrollbar-hide">
                  {selectedItem.raw_text ? (
                    <pre className="text-sm text-stone-800 whitespace-pre-wrap font-sans leading-relaxed">
                      {selectedItem.raw_text}
                    </pre>
                  ) : (
                    <p className="text-sm text-stone-500 italic">No content available</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 p-6 border-t border-stone-200">
              <button
                onClick={closeContentModal}
                className="px-4 py-2 text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors text-sm font-medium"
              >
                Close
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(selectedItem.raw_text || '')
                }}
                className="px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium"
                style={{ backgroundColor: '#62add1' }}
                onMouseEnter={(e) => (e.target.style.backgroundColor = '#4a8fb8')}
                onMouseLeave={(e) => (e.target.style.backgroundColor = '#62add1')}
              >
                Copy Content
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal - keeping existing */}
      {showShareModal && kb && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-stone-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-medium text-stone-900">Share Knowledge Base</h2>
              <button
                onClick={closeShareModal}
                className="p-2 text-stone-400 hover:text-stone-600 rounded-lg transition-colors"
              >
                <FiX size={20} />
              </button>
            </div>

            <div className="mb-4 p-3 bg-stone-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="font-medium text-stone-900">{kb.name}</h3>
                  <p className="text-sm text-stone-600">
                    {kb.visibility} • {knowledgeItems.length} items
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleShareSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-2">Share with</label>
                <select
                  value={selectedConnection}
                  onChange={(e) => setSelectedConnection(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                  required
                >
                  <option value="">Select a connection</option>
                  {shareableConnections.map((connection) => (
                    <option key={connection.id} value={connection.id}>
                      {connection.display_name || connection.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-2">
                  Permission Level
                </label>
                <select
                  value={sharePermission}
                  onChange={(e) => setSharePermission(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                >
                  <option value="read">Read Only</option>
                  <option value="write">Read & Write</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeShareModal}
                  className="flex-1 px-4 py-3 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-xl transition-colors text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSharing || !selectedConnection}
                  className="flex-1 px-4 py-3 bg-stone-800 hover:bg-stone-900 text-white rounded-xl transition-colors text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSharing ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Sharing...
                    </>
                  ) : (
                    <>
                      <FiShare2 size={16} />
                      Share
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
