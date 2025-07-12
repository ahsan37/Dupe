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
    source: 'test-data',
    hdbscan: {
      minClusterSize: 3,
      minSamples: 2,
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
      maxClustersToName: 10
    }
  })
  const [showConfig, setShowConfig] = useState(false)
  const [error, setError] = useState(null)
  const svgRef = useRef(null)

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
                max="20"
                value={config.hdbscan.minClusterSize}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    hdbscan: { ...config.hdbscan, minClusterSize: parseInt(e.target.value) }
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Visualization */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm p-6 border border-stone-200">
              <h3 className="text-lg font-semibold text-stone-800 mb-4">Cluster Visualization</h3>
              <div className="overflow-x-auto">
                <svg ref={svgRef} className="w-full"></svg>
              </div>
            </div>
          </div>

          {/* Cluster Summary */}
          <div className="space-y-4">
            {/* Stats */}
            <div className="bg-white rounded-lg shadow-sm p-6 border border-stone-200">
              <h3 className="text-lg font-semibold text-stone-800 mb-4">Analysis Summary</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-stone-600">Total Items:</span>
                  <span className="font-semibold">{results.stats.totalItems}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Clusters:</span>
                  <span className="font-semibold">{results.stats.totalClusters}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Noise Points:</span>
                  <span className="font-semibold">{results.stats.noisePoints}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Accuracy:</span>
                  <span className="font-semibold">{results.stats.accuracy?.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Processing Time:</span>
                  <span className="font-semibold">{results.stats.processingTime?.toFixed(1)}s</span>
                </div>
              </div>
            </div>

            {/* Cluster List */}
            <div className="bg-white rounded-lg shadow-sm p-6 border border-stone-200">
              <h3 className="text-lg font-semibold text-stone-800 mb-4">Clusters by Name</h3>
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

              {/* Color Legend */}
              <div className="mt-6 pt-4 border-t border-stone-200">
                <h4 className="text-sm font-medium text-stone-700 mb-3">Color Legend</h4>
                <div className="grid grid-cols-2 gap-2">
                  {results.clusters.map((cluster) => (
                    <div key={cluster.id} className="flex items-center space-x-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: cluster.color }}
                      ></div>
                      <span className="text-xs text-stone-600 truncate">
                        {cluster.name || `Cluster ${cluster.id}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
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
