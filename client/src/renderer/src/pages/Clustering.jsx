import { useState, useEffect, useRef } from 'react'
import { useDupe } from '../hooks/useDupe'
import { clusteringAPI } from '../api'
import { FiPlay, FiSettings, FiLoader, FiInfo, FiX } from 'react-icons/fi'
import * as d3 from 'd3'

export default function Clustering() {
  const { dupe } = useDupe()
  const [isLoading, setIsLoading] = useState(false)
  const [results, setResults] = useState(null)
  const [selectedCluster, setSelectedCluster] = useState(null)
  const [selectedItem, setSelectedItem] = useState(null)
  const [config, setConfig] = useState({
    source: 'gmail',
    hdbscan: {
      min_cluster_size: 4, // Require at least 4 items per cluster (bigger clusters)
      min_samples: 2, // More conservative clustering
      cluster_selection_epsilon: 0.1, // Allow some cluster merging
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
      maxClustersToName: undefined // Remove limit entirely
    }
  })
  const [showConfig, setShowConfig] = useState(false)
  const [error, setError] = useState(null)
  const svgRef = useRef(null)
  const [activeView, setActiveView] = useState('clusters') // 'clusters', 'visualization', or 'relevance'
  const [expandedClusters, setExpandedClusters] = useState(new Set())
  const [expandedItems, setExpandedItems] = useState(new Set())

  // Toggle cluster expansion
  const toggleCluster = (clusterId) => {
    const newExpanded = new Set(expandedClusters)
    if (newExpanded.has(clusterId)) {
      newExpanded.delete(clusterId)
    } else {
      newExpanded.add(clusterId)
    }
    setExpandedClusters(newExpanded)
  }

  // Expand all clusters
  const expandAllClusters = () => {
    if (results?.clusters) {
      setExpandedClusters(new Set(results.clusters.map((c) => c.id)))
    }
  }

  // Collapse all clusters
  const collapseAllClusters = () => {
    setExpandedClusters(new Set())
  }

  // Toggle item content expansion
  const toggleItemContent = (itemId) => {
    const newExpanded = new Set(expandedItems)
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId)
    } else {
      newExpanded.add(itemId)
    }
    setExpandedItems(newExpanded)
  }

  // Run clustering analysis
  const runClustering = async () => {
    if (!dupe?.id) {
      setError('Please select a dupe first')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const request = {
        source: config.source,
        dupeId: dupe.id,
        config: config
      }

      const response = await clusteringAPI.runClustering(request)

      if (response.success) {
        const formattedResults = clusteringAPI.formatForVisualization(response.results)
        setResults(formattedResults)
        // Automatically create visualization once results are loaded
        setTimeout(() => createVisualization(formattedResults), 100)
      } else {
        setError(response.error || 'Clustering failed')
      }
    } catch (err) {
      setError(err.message || 'Failed to run clustering')
    } finally {
      setIsLoading(false)
    }
  }

  // Create D3 scatter plot visualization
  const createVisualization = (data) => {
    if (!data.items || data.items.length === 0) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const margin = { top: 20, right: 20, bottom: 50, left: 60 }
    const width = 800 - margin.left - margin.right
    const height = 600 - margin.top - margin.bottom

    const g = svg
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`)

    // Extract coordinates (using first 2 dimensions for 2D plot)
    const points = data.items.map((item) => ({
      ...item,
      x: item.coordinates[0],
      y: item.coordinates[1]
    }))

    // Create scales
    const xScale = d3
      .scaleLinear()
      .domain(d3.extent(points, (d) => d.x))
      .range([0, width])

    const yScale = d3
      .scaleLinear()
      .domain(d3.extent(points, (d) => d.y))
      .range([height, 0])

    // Create axes
    g.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale))
      .append('text')
      .attr('x', width / 2)
      .attr('y', 35)
      .attr('fill', 'black')
      .style('text-anchor', 'middle')
      .text('UMAP Dimension 1')

    g.append('g')
      .call(d3.axisLeft(yScale))
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -40)
      .attr('x', -height / 2)
      .attr('fill', 'black')
      .style('text-anchor', 'middle')
      .text('UMAP Dimension 2')

    // Create tooltip
    const tooltip = d3
      .select('body')
      .append('div')
      .attr('class', 'tooltip')
      .style('opacity', 0)
      .style('position', 'absolute')
      .style('background', 'rgba(0, 0, 0, 0.8)')
      .style('color', 'white')
      .style('padding', '10px')
      .style('border-radius', '5px')
      .style('font-size', '12px')
      .style('max-width', '200px')
      .style('z-index', '1000')

    // Create points
    g.selectAll('.point')
      .data(points)
      .enter()
      .append('circle')
      .attr('class', 'point')
      .attr('cx', (d) => xScale(d.x))
      .attr('cy', (d) => yScale(d.y))
      .attr('r', 5)
      .attr('fill', (d) => d.clusterColor)
      .attr('stroke', 'white')
      .attr('stroke-width', 1)
      .attr('opacity', 0.7)
      .style('cursor', 'pointer')
      .on('mouseover', function (event, d) {
        d3.select(this).attr('r', 8).attr('opacity', 1)
        tooltip.transition().duration(200).style('opacity', 0.9)
        tooltip
          .html(
            `
          <strong>${d.title}</strong><br/>
          <em>Cluster: ${d.clusterName}</em><br/>
          Confidence: ${(d.confidence * 100).toFixed(1)}%<br/>
          <em>${d.preview.substring(0, 100)}...</em>
        `
          )
          .style('left', event.pageX + 10 + 'px')
          .style('top', event.pageY - 28 + 'px')
      })
      .on('mouseout', function () {
        d3.select(this).attr('r', 5).attr('opacity', 0.7)
        tooltip.transition().duration(500).style('opacity', 0)
      })
      .on('click', function (event, d) {
        setSelectedItem(d)
      })

    // Clean up tooltip on unmount
    return () => {
      tooltip.remove()
    }
  }

  // Update visualization when results change
  useEffect(() => {
    if (results) {
      createVisualization(results)
    }

    // Cleanup function
    return () => {
      d3.select('body').selectAll('.tooltip').remove()
    }
  }, [results])

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm p-6 border border-stone-200">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-stone-800 mb-2">Email Clustering Analysis</h1>
            <p className="text-stone-600">
              Discover patterns and themes in your email data using AI-powered clustering
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="flex items-center space-x-2 px-4 py-2 bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200 transition-colors"
            >
              <FiSettings size={18} />
              <span>Configure</span>
            </button>

            <button
              onClick={runClustering}
              disabled={isLoading}
              className="flex items-center space-x-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? (
                <>
                  <FiLoader size={18} className="animate-spin" />
                  <span>Running...</span>
                </>
              ) : (
                <>
                  <FiPlay size={18} />
                  <span>Run Clustering</span>
                </>
              )}
            </button>

            <button
              onClick={() => {
                runClustering()
                if (results) {
                  console.log('Quantitative Results:', {
                    totalClusters: results.stats.totalClusters,
                    avgClusterSize:
                      results.clusters.reduce((sum, c) => sum + c.size, 0) /
                      results.stats.totalClusters,
                    noiseRatio: (results.stats.noisePoints / results.stats.totalItems) * 100,
                    accuracy: results.stats.accuracy,
                    processingTime: results.stats.processingTime / 1000
                  })
                }
              }}
              disabled={isLoading}
              className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              <span>Test & Log</span>
            </button>
          </div>
        </div>
      </div>

      {/* Configuration Panel */}
      {showConfig && (
        <div className="bg-white rounded-lg shadow-sm p-6 border border-stone-200">
          <h3 className="text-lg font-semibold text-stone-800 mb-4">Clustering Configuration</h3>

          {/* Data Source */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-2">Data Source</label>
              <select
                value={config.source}
                onChange={(e) => setConfig({ ...config, source: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="test-data">Test Data (Shackleton)</option>
                <option value="gmail">Gmail Data</option>
              </select>
            </div>

            {/* HDBSCAN Parameters */}
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-2">
                Min Cluster Size
              </label>
              <input
                type="number"
                min="2"
                value={config.hdbscan.min_cluster_size}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    hdbscan: { ...config.hdbscan, min_cluster_size: parseInt(e.target.value) }
                  })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-2">
                Min Samples  // Controls noise sensitivity - higher = more conservative clustering
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={config.hdbscan.min_samples ?? 1}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    hdbscan: { ...config.hdbscan, min_samples: parseInt(e.target.value) }
                  })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-2">
                Cluster Epsilon  // Higher = less merging, more small clusters
              </label>
              <input
                type="number"
                min="0.0"
                max="1.0"
                step="0.05"
                value={config.hdbscan.cluster_selection_epsilon ?? 0.0}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    hdbscan: { ...config.hdbscan, cluster_selection_epsilon: parseFloat(e.target.value) }
                  })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-2">
                UMAP Neighbors
              </label>
              <input
                type="number"
                min="5"
                max="50"
                value={config.umap.nNeighbors}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    umap: { ...config.umap, nNeighbors: parseInt(e.target.value) }
                  })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-2">
                UMAP Min Distance
              </label>
              <input
                type="number"
                min="0.01"
                max="1"
                step="0.01"
                value={config.umap.minDist}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    umap: { ...config.umap, minDist: parseFloat(e.target.value) }
                  })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>



          {/* Analysis Options */}
          <div className="mt-4 space-y-3">
            <h4 className="text-sm font-medium text-stone-700">AI Analysis</h4>
            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={config.analysis.enableAINaming}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    analysis: { ...config.analysis, enableAINaming: e.target.checked }
                  })
                }
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-stone-300 rounded"
              />
              <span className="text-sm text-stone-700">Enable AI cluster naming</span>
            </label>

            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={config.analysis.enableNoisreclassification}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    analysis: { ...config.analysis, enableNoisreclassification: e.target.checked }
                  })
                }
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-stone-300 rounded"
              />
              <span className="text-sm text-stone-700">Enable noise reclassification</span>
            </label>

            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={config.analysis.enableClusterMerging}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    analysis: { ...config.analysis, enableClusterMerging: e.target.checked }
                  })
                }
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-stone-300 rounded"
              />
              <span className="text-sm text-stone-700">Enable cluster merging</span>
            </label>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <FiInfo className="text-red-500" size={18} />
            <span className="text-red-800">{error}</span>
          </div>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="space-y-6">
          {/* Analysis Summary */}
          <div className="bg-white rounded-lg shadow-sm p-6 border border-stone-200">
            <h3 className="text-lg font-semibold text-stone-800 mb-4">Analysis Summary</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{results.stats.totalItems}</div>
                <div className="text-sm text-stone-500">Total Items</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {results.stats.totalClusters}
                </div>
                <div className="text-sm text-stone-500">Clusters</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">
                  {results.stats.noisePoints}
                </div>
                <div className="text-sm text-stone-500">Noise Points</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {results.stats.accuracy?.toFixed(1)}%
                </div>
                <div className="text-sm text-stone-500">Accuracy</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-600">
                  {(results.stats.processingTime / 1000)?.toFixed(1)}s
                </div>
                <div className="text-sm text-stone-500">Processing Time</div>
              </div>
            </div>
          </div>



          {/* View Toggle */}
          <div className="bg-white rounded-lg shadow-sm border border-stone-200">
            <div className="border-b border-stone-200">
              <nav className="flex space-x-8 px-6">
                <button
                  onClick={() => setActiveView('clusters')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm ${
                    activeView === 'clusters'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-stone-500 hover:text-stone-700 hover:border-stone-300'
                  }`}
                >
                  Cluster Details
                </button>
                <button
                  onClick={() => setActiveView('visualization')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm ${
                    activeView === 'visualization'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-stone-500 hover:text-stone-700 hover:border-stone-300'
                  }`}
                >
                  Visualization
                </button>
              </nav>
            </div>

            {/* Cluster Details View */}
            {activeView === 'clusters' && (
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold text-stone-800">Cluster Content Analysis</h3>
                  <div className="flex space-x-2">
                    <button
                      onClick={expandAllClusters}
                      className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200"
                    >
                      Expand All
                    </button>
                    <button
                      onClick={collapseAllClusters}
                      className="px-3 py-1 text-sm bg-stone-100 text-stone-700 rounded-md hover:bg-stone-200"
                    >
                      Collapse All
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {results.clusters
                    .filter((cluster) => cluster.id !== -1) // Hide noise cluster for now
                    .sort((a, b) => b.size - a.size) // Sort by size
                    .map((cluster) => {
                      const isExpanded = expandedClusters.has(cluster.id)
                      return (
                        <div key={cluster.id} className="border border-stone-200 rounded-lg">
                          {/* Cluster Header */}
                          <div
                            className="p-4 cursor-pointer hover:bg-stone-50"
                            onClick={() => toggleCluster(cluster.id)}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-3">
                                <div
                                  className="w-4 h-4 rounded-full"
                                  style={{ backgroundColor: cluster.color }}
                                ></div>
                                <div>
                                  <h4 className="font-semibold text-stone-800">
                                    {cluster.name || `Cluster ${cluster.id}`}
                                  </h4>
                                  <p className="text-sm text-stone-600">
                                    {cluster.size} items •{' '}
                                    {cluster.summary || 'No summary available'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center space-x-2">
                                <span className="text-sm font-medium text-stone-500">
                                  {cluster.size} items
                                </span>
                                <span
                                  className={`transform transition-transform ${isExpanded ? 'rotate-180' : 'rotate-0'}`}
                                >
                                  ▼
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Cluster Content */}
                          {isExpanded && (
                            <div className="border-t border-stone-200 p-4 bg-stone-50">
                              <div className="space-y-3">
                                {cluster.items.map((item, index) => {
                                  const isItemExpanded = expandedItems.has(item.id)
                                  const shouldTruncate = item.preview.length > 300
                                  const displayContent =
                                    isItemExpanded || !shouldTruncate
                                      ? item.preview
                                      : `${item.preview.substring(0, 300)}...`

                                  return (
                                    <div
                                      key={item.id}
                                      className="bg-white p-3 rounded-md border border-stone-200"
                                    >
                                      <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                          <h5 className="font-medium text-stone-800 mb-1">
                                            {item.title}
                                          </h5>
                                          <p className="text-sm text-stone-600 leading-relaxed whitespace-pre-wrap">
                                            {displayContent}
                                          </p>
                                          {shouldTruncate && (
                                            <button
                                              onClick={() => toggleItemContent(item.id)}
                                              className="text-xs text-blue-600 hover:text-blue-800 mt-1"
                                            >
                                              {isItemExpanded ? 'Show less' : 'Show full content'}
                                            </button>
                                          )}
                                          <div className="flex items-center space-x-4 mt-2 text-xs text-stone-500">
                                            <span>Source: {item.source}</span>
                                            {item.confidence && (
                                              <span>
                                                Confidence: {(item.confidence * 100).toFixed(1)}%
                                              </span>
                                            )}
                                            <span>Length: {item.preview.length} chars</span>
                                          </div>
                                        </div>
                                        <div className="ml-4 text-xs text-stone-400">
                                          #{index + 1}
                                        </div>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>

                {/* Noise Points Section */}
                {results.clusters.find((c) => c.id === -1) && (
                  <div className="mt-8 border border-red-200 rounded-lg">
                    <div
                      className="p-4 cursor-pointer hover:bg-red-50"
                      onClick={() => toggleCluster(-1)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-4 h-4 rounded-full bg-red-400"></div>
                          <div>
                            <h4 className="font-semibold text-red-800">
                              Noise Points (Unclustered)
                            </h4>
                            <p className="text-sm text-red-600">
                              Items that didn&apos;t fit into any cluster
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium text-red-500">
                            {results.clusters.find((c) => c.id === -1)?.size || 0} items
                          </span>
                          <span
                            className={`transform transition-transform ${expandedClusters.has(-1) ? 'rotate-180' : 'rotate-0'}`}
                          >
                            ▼
                          </span>
                        </div>
                      </div>
                    </div>

                    {expandedClusters.has(-1) && (
                      <div className="border-t border-red-200 p-4 bg-red-50">
                        <div className="space-y-3">
                          {results.clusters
                            .find((c) => c.id === -1)
                            ?.items.map((item, index) => {
                              const isItemExpanded = expandedItems.has(item.id)
                              const shouldTruncate = item.preview.length > 300
                              const displayContent =
                                isItemExpanded || !shouldTruncate
                                  ? item.preview
                                  : `${item.preview.substring(0, 300)}...`

                              return (
                                <div
                                  key={item.id}
                                  className="bg-white p-3 rounded-md border border-red-200"
                                >
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                      <h5 className="font-medium text-stone-800 mb-1">
                                        {item.title}
                                      </h5>
                                      <p className="text-sm text-stone-600 leading-relaxed whitespace-pre-wrap">
                                        {displayContent}
                                      </p>
                                      {shouldTruncate && (
                                        <button
                                          onClick={() => toggleItemContent(item.id)}
                                          className="text-xs text-blue-600 hover:text-blue-800 mt-1"
                                        >
                                          {isItemExpanded ? 'Show less' : 'Show full content'}
                                        </button>
                                      )}
                                      <div className="flex items-center space-x-4 mt-2 text-xs text-stone-500">
                                        <span>Source: {item.source}</span>
                                        <span>Length: {item.preview.length} chars</span>
                                      </div>
                                    </div>
                                    <div className="ml-4 text-xs text-stone-400">#{index + 1}</div>
                                  </div>
                                </div>
                              )
                            }) || []}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Visualization View */}
            {activeView === 'visualization' && (
              <div className="p-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <h3 className="text-lg font-semibold text-stone-800 mb-4">
                      Cluster Visualization
                    </h3>
                    <div className="overflow-x-auto">
                      <svg ref={svgRef} className="w-full"></svg>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-stone-800 mb-4">Quick Overview</h3>
                    <div className="space-y-3">
                      {results.clusters.map((cluster) => (
                        <div
                          key={cluster.id}
                          className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                            selectedCluster?.id === cluster.id
                              ? 'bg-blue-50 border-blue-200'
                              : 'bg-stone-50 border-stone-200 hover:bg-stone-100'
                          }`}
                          onClick={() => setSelectedCluster(cluster)}
                        >
                          <div className="flex items-start space-x-3">
                            <div
                              className="w-6 h-6 rounded-full flex-shrink-0 mt-0.5 border-2 border-white shadow-sm"
                              style={{ backgroundColor: cluster.color }}
                            ></div>
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-stone-800 text-sm leading-tight">
                                {cluster.name || `Cluster ${cluster.id}`}
                              </div>
                              <div className="text-xs text-stone-500 mt-1">
                                {cluster.size} items • {cluster.summary || 'No summary available'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}


          </div>
        </div>
      )}

      {/* Item Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-lg w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-stone-800">{selectedItem.title}</h3>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="text-stone-400 hover:text-stone-600"
                >
                  <FiX size={20} />
                </button>
              </div>

              <div className="text-stone-600 text-sm leading-relaxed">
                {(() => {
                  const sentences = selectedItem.preview
                    .split(/[.!?]+/)
                    .filter((s) => s.trim().length > 0)
                  const twoSentences = sentences.slice(0, 2).join('. ')
                  return twoSentences + (sentences.length > 2 ? '...' : '')
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
