'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { SiGmail, SiNotion, SiSlack, SiGoogledrive } from 'react-icons/si'
import { HiDocumentText } from 'react-icons/hi2'

interface DataSource {
  type: 'gmail' | 'notion' | 'slack' | 'drive' | 'documents'
  count: number
  icon: React.ComponentType<{ className?: string }>
}

interface KnowledgeNode {
  id: string
  title: string
  description: string
  x: number
  y: number
  vx: number
  vy: number
  connections: string[]
  size: number
  color: string
  sources: DataSource[]
  updatedHoursAgo: number
}

interface Connection {
  source: string
  target: string
  strength: number
}

const initialNodes: KnowledgeNode[] = [
  {
    id: 'ml-systems',
    title: 'Project System Architecture',
    description: 'Model deployment patterns, infrastructure design, MLOps workflows',
    x: 200,
    y: 150,
    vx: 0,
    vy: 0,
    connections: ['user-research', 'fintech-compliance', 'data-pipelines'],
    size: 85,
    color: '#292524', // stone-800
    updatedHoursAgo: 3,
    sources: [
      { type: 'notion', count: 67, icon: SiNotion },
      { type: 'documents', count: 45, icon: HiDocumentText },
      { type: 'slack', count: 34, icon: SiSlack }
    ]
  },
  {
    id: 'user-research',
    title: 'Alpha Behavioral Research',
    description: 'User psychology, interview techniques, usability testing methods',
    x: 400,
    y: 300,
    vx: 0,
    vy: 0,
    connections: ['ml-systems', 'fintech-compliance', 'design-systems', 'data-pipelines'],
    size: 95,
    color: '#62ADD1', // accent blue
    updatedHoursAgo: 1,
    sources: [
      { type: 'documents', count: 198, icon: HiDocumentText },
      { type: 'gmail', count: 134, icon: SiGmail },
      { type: 'notion', count: 89, icon: SiNotion }
    ]
  },
  {
    id: 'fintech-compliance',
    title: 'Acme Payments Compliance',
    description: 'PCI compliance, KYC processes, regulatory frameworks, audit trails',
    x: 600,
    y: 150,
    vx: 0,
    vy: 0,
    connections: ['ml-systems', 'user-research', 'ios-performance'],
    size: 75,
    color: '#57534e', // stone-600
    updatedHoursAgo: 6,
    sources: [
      { type: 'documents', count: 145, icon: HiDocumentText },
      { type: 'gmail', count: 87, icon: SiGmail },
      { type: 'drive', count: 56, icon: SiGoogledrive }
    ]
  },
  {
    id: 'design-systems',
    title: 'Design Systems + Tokens',
    description: 'Component libraries, design tokens, accessibility frameworks',
    x: 500,
    y: 450,
    vx: 0,
    vy: 0,
    connections: ['user-research', 'ios-performance'],
    size: 80,
    color: '#292524', // stone-800
    updatedHoursAgo: 12,
    sources: [
      { type: 'notion', count: 167, icon: SiNotion },
      { type: 'drive', count: 123, icon: SiGoogledrive },
      { type: 'slack', count: 89, icon: SiSlack }
    ]
  },
  {
    id: 'data-pipelines',
    title: 'Data Ingestios and & QA',
    description: 'ETL optimization, streaming architectures, data quality frameworks',
    x: 150,
    y: 400,
    vx: 0,
    vy: 0,
    connections: ['user-research', 'ml-systems'],
    size: 70,
    color: '#57534e', // stone-600
    updatedHoursAgo: 4,
    sources: [
      { type: 'slack', count: 234, icon: SiSlack },
      { type: 'documents', count: 156, icon: HiDocumentText },
      { type: 'notion', count: 98, icon: SiNotion }
    ]
  },
  {
    id: 'ios-performance',
    title: 'iOS Performance',
    description: 'Memory optimization, rendering techniques, profiling methodologies',
    x: 700,
    y: 350,
    vx: 0,
    vy: 0,
    connections: ['fintech-compliance', 'design-systems'],
    size: 78,
    color: '#292524', // stone-800
    updatedHoursAgo: 2,
    sources: [
      { type: 'documents', count: 189, icon: HiDocumentText },
      { type: 'slack', count: 134, icon: SiSlack },
      { type: 'notion', count: 67, icon: SiNotion }
    ]
  },

]

export function KnowledgeWebSection() {
  const [nodes, setNodes] = useState<KnowledgeNode[]>(initialNodes)
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  // Simple force simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setNodes(prevNodes => {
        return prevNodes.map(node => {
          let fx = 0, fy = 0

          // Repulsion from other nodes (stronger for better spacing)
          prevNodes.forEach(other => {
            if (other.id !== node.id) {
              const dx = node.x - other.x
              const dy = node.y - other.y
              const distance = Math.sqrt(dx * dx + dy * dy)
              const minDistance = 160 // increased minimum distance between nodes
              if (distance < minDistance) {
                const force = 2500 / (distance * distance)
                fx += (dx / distance) * force
                fy += (dy / distance) * force
              } else {
                const force = 1000 / (distance * distance)
                fx += (dx / distance) * force
                fy += (dy / distance) * force
              }
            }
          })

          // Attraction to connected nodes (moderate strength)
          node.connections.forEach(connectedId => {
            const connected = prevNodes.find(n => n.id === connectedId)
            if (connected) {
              const dx = connected.x - node.x
              const dy = connected.y - node.y
              const distance = Math.sqrt(dx * dx + dy * dy)
              const idealDistance = 220 // increased ideal distance for connected nodes
              const force = (distance - idealDistance) * 0.02
              fx += (dx / distance) * force
              fy += (dy / distance) * force
            }
          })

          // Center attraction (weaker to allow natural spreading)
          const centerX = 400
          const centerY = 300
          const dx = centerX - node.x
          const dy = centerY - node.y
          fx += dx * 0.0005
          fy += dy * 0.0005

          // Update velocity with higher damping for stability
          const damping = 0.85
          const newVx = (node.vx + fx) * damping
          const newVy = (node.vy + fy) * damping

          // Update position with more generous boundaries
          const newX = Math.max(60, Math.min(740, node.x + newVx))
          const newY = Math.max(60, Math.min(540, node.y + newVy))

          return {
            ...node,
            x: newX,
            y: newY,
            vx: newVx,
            vy: newVy
          }
        })
      })
    }, 50)

    return () => clearInterval(interval)
  }, [])

  const connections: Connection[] = []
  nodes.forEach(node => {
    node.connections.forEach(targetId => {
      if (!connections.find(c => 
        (c.source === node.id && c.target === targetId) ||
        (c.source === targetId && c.target === node.id)
      )) {
        connections.push({
          source: node.id,
          target: targetId,
          strength: 1
        })
      }
    })
  })

  return (
    <div className="relative z-10 text-stone-800 py-24 md:py-32 px-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-light text-stone-800 mb-6">
            Expertise mapped
          </h2>
          <p className="text-lg text-stone-600 font-light leading-relaxed max-w-3xl mx-auto">
          Dupe automatically organizes your expertise into knowledge bases and keeps everything current as you work. You control who accesses what knowledge, so you can share your onboarding tips with your new hires while keeping financial insights restricted to leadership.</p>
        </div>

                <div className="grid md:grid-cols-7 gap-4 items-start">
          {/* Left column - KB Cards */}
          <div className="md:col-span-2 space-y-4">
            {nodes.slice(0, 3).map((node, idx) => (
              <motion.div
                key={node.id}
                className={`border-2 rounded-xl p-4 shadow-md cursor-pointer transition-all duration-300 ${
                  selectedNode === node.id 
                    ? 'border-stone-800' 
                    : 'border-stone-300 hover:border-stone-600'
                }`}
                onHoverStart={() => setSelectedNode(node.id)}
                onHoverEnd={() => setSelectedNode(null)}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
              >
                <h3 className="text-base font-semibold text-stone-800 mb-2">
                  {node.title}
                </h3>
                <p className="text-stone-600 text-sm mb-3 font-light">
                  {node.description}
                </p>
                <div className="flex flex-wrap gap-1">
                  {node.sources.map((source, sourceIdx) => {
                    const IconComponent = source.icon
                    return (
                      <div
                        key={sourceIdx}
                        className="flex items-center gap-1 border border-stone-300 rounded px-2 py-1"
                      >
                        <IconComponent className="w-3 h-3 text-stone-600" />
                        <span className="text-xs text-stone-600 font-light">
                          {source.count}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <p className="text-xs text-stone-500 mt-2 font-light">Updated {node.updatedHoursAgo} {node.updatedHoursAgo === 1 ? 'hr' : 'hrs'} ago</p>
              </motion.div>
            ))}
          </div>

          {/* Center column - Network Graph (spans 3 columns) */}
          <div className="relative md:col-span-3">
            <svg
              ref={svgRef}
              viewBox="0 0 800 600"
              className="w-full h-80 md:h-96"
            >
              {/* Connection lines */}
              {connections.map(connection => {
                const sourceNode = nodes.find(n => n.id === connection.source)
                const targetNode = nodes.find(n => n.id === connection.target)
                if (!sourceNode || !targetNode) return null

                // Calculate edge-to-edge connection points
                const dx = targetNode.x - sourceNode.x
                const dy = targetNode.y - sourceNode.y
                const distance = Math.sqrt(dx * dx + dy * dy)
                
                // Normalize direction vectors
                const nx = dx / distance
                const ny = dy / distance
                
                // Calculate radii
                const sourceRadius = sourceNode.size / 1.5
                const targetRadius = targetNode.size / 1.5
                
                // Calculate edge points
                const x1 = sourceNode.x + nx * sourceRadius
                const y1 = sourceNode.y + ny * sourceRadius
                const x2 = targetNode.x - nx * targetRadius
                const y2 = targetNode.y - ny * targetRadius

                const isHighlighted = selectedNode === connection.source || selectedNode === connection.target

                return (
                  <motion.line
                    key={`${connection.source}-${connection.target}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isHighlighted ? "#62ADD1" : "#78716c"}
                    strokeWidth={isHighlighted ? "3" : "2"}
                    opacity={isHighlighted ? 0.8 : 0.5}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 2, delay: 0.5 }}
                  />
                )
              })}

              {/* Knowledge nodes */}
              {nodes.map(node => (
                <motion.circle
                  key={node.id}
                  cx={node.x}
                  cy={node.y}
                  r={node.size / 1.5}
                  fill={selectedNode === node.id 
                    ? (node.id === 'user-research' ? "#292524" : "#62ADD1")
                    : "none"
                  }
                  opacity={selectedNode === node.id ? 1 : 0.85}
                  stroke={node.id === 'user-research' ? "#62ADD1" : "#292524"}
                  strokeWidth={selectedNode === node.id ? "6" : "4"}
                  className="cursor-pointer drop-shadow-lg"
                  whileHover={{ scale: 1.1 }}
                  onHoverStart={() => setSelectedNode(node.id)}
                  onHoverEnd={() => setSelectedNode(null)}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.8, delay: Math.random() * 1 }}
                />
              ))}
            </svg>
          </div>

          {/* Right column - Remaining KB Cards */}
          <div className="md:col-span-2 space-y-4">
            {nodes.slice(3, 6).map((node, idx) => (
              <motion.div
                key={node.id}
                className={`border-2 rounded-xl p-4 shadow-md cursor-pointer transition-all duration-300 ${
                  selectedNode === node.id 
                    ? 'border-stone-800' 
                    : 'border-stone-300 hover:border-stone-600'
                }`}
                onHoverStart={() => setSelectedNode(node.id)}
                onHoverEnd={() => setSelectedNode(null)}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 + 0.3 }}
              >
                <h3 className="text-base font-semibold text-stone-800 mb-2">
                  {node.title}
                </h3>
                <p className="text-stone-600 text-sm mb-3 font-light">
                  {node.description}
                </p>
                <div className="flex flex-wrap gap-1">
                  {node.sources.map((source, sourceIdx) => {
                    const IconComponent = source.icon
                    return (
                      <div
                        key={sourceIdx}
                        className="flex items-center gap-1 border border-stone-300 rounded px-2 py-1"
                      >
                        <IconComponent className="w-3 h-3 text-stone-600" />
                        <span className="text-xs text-stone-600 font-light">
                          {source.count}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <p className="text-xs text-stone-500 mt-2 font-light">Updated {node.updatedHoursAgo} {node.updatedHoursAgo === 1 ? 'hr' : 'hrs'} ago</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
} 