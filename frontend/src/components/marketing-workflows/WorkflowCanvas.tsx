import { useMemo, useCallback } from 'react'
import { ReactFlow, Background, Controls, type Node, type Edge, ConnectionMode, MarkerType } from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import { StartNode, EndNode, ActionNode, ConditionNode, ABSplitNode } from './workflow-nodes'
import type { MarketingWorkflow, WorkflowNode, WorkflowEdge, NodeExecutionResult } from '@/types/marketing-hub'

// Node types registry
const nodeTypes = {
  start: StartNode,
  trigger: StartNode,
  end: EndNode,
  action: ActionNode,
  email: ActionNode,
  sms: ActionNode,
  whatsapp: ActionNode,
  ai_generate: ActionNode,
  crm_action: ActionNode,
  wait: ActionNode,
  webhook: ActionNode,
  loop: ActionNode,
  condition: ConditionNode,
  ab_split: ABSplitNode,
  merge: ActionNode,
}

// Layout constants
const VERTICAL_SPACING = 180
const HORIZONTAL_SPACING = 320
const START_X = 400
const START_Y = 80

interface WorkflowCanvasProps {
  workflow: MarketingWorkflow | null
  executionResults?: NodeExecutionResult[]
  editable?: boolean
  onNodeClick?: (type: 'trigger' | 'node' | 'add-node', data: WorkflowNode | null) => void
}

// Format action type for display
const formatActionType = (actionType: string) => {
  return actionType
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function WorkflowCanvas({
  workflow,
  executionResults = [],
  editable = false,
  onNodeClick,
}: WorkflowCanvasProps) {
  // Build React Flow nodes and edges
  const { nodes, edges } = useMemo(() => {
    if (!workflow || !workflow.nodes?.length) {
      return { nodes: [], edges: [] }
    }

    const flowNodes: Node[] = []
    const flowEdges: Edge[] = []
    const graphNodes = workflow.nodes as WorkflowNode[]
    const graphEdges = workflow.edges as WorkflowEdge[]

    // Calculate positions using layout algorithm
    const nodePositions = calculateNodePositions(graphNodes, graphEdges)

    // Convert graph nodes to React Flow nodes
    graphNodes.forEach((node, index) => {
      const position = nodePositions[node.id] || { x: START_X, y: START_Y + index * VERTICAL_SPACING }

      // Find execution status for this node
      const execution = executionResults.find((e) => e.nodeId === node.id)

      // Determine React Flow node type
      let nodeType = 'action'
      if (node.type === 'trigger') nodeType = 'start'
      else if (node.type === 'end') nodeType = 'end'
      else if (node.type === 'condition') nodeType = 'condition'
      else if (node.type === 'ab_split') nodeType = 'ab_split'
      else if (
        ['email', 'sms', 'whatsapp', 'ai_generate', 'crm_action', 'wait', 'webhook', 'loop', 'merge'].includes(
          node.type
        )
      ) {
        nodeType = node.type
      }

      flowNodes.push({
        id: node.id,
        type: nodeType,
        position,
        data: {
          label: node.label || formatActionType(node.type),
          actionType: node.type,
          nodeType: node.type,
          config: node.config,
          status: execution?.status,
          conditionMet: execution?.conditionMet,
          selectedVariant: execution?.selectedVariant,
          triggerType: node.type === 'trigger' ? workflow.triggerType : undefined,
          triggerConfig: node.type === 'trigger' ? workflow.triggerConfig : undefined,
          variants: node.type === 'ab_split' ? (node.config as { variants?: unknown })?.variants : undefined,
          editable,
          onClick: () => onNodeClick?.(node.type === 'trigger' ? 'trigger' : 'node', node),
        },
      })
    })

    // Convert graph edges to React Flow edges
    graphEdges.forEach((edge) => {
      const sourceHandle = edge.sourceHandle || 'default'
      const isConditionTrue = sourceHandle === 'true'
      const isConditionFalse = sourceHandle === 'false'

      // Check if source node is currently running
      const sourceExecution = executionResults.find((e) => e.nodeId === edge.source)
      const isAnimated = sourceExecution?.status === 'running'

      flowEdges.push({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: sourceHandle,
        targetHandle: 'default',
        type: 'smoothstep',
        animated: isAnimated,
        style: {
          stroke: isConditionTrue ? '#22c55e' : isConditionFalse ? '#ef4444' : '#94a3b8',
          strokeWidth: 2,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isConditionTrue ? '#22c55e' : isConditionFalse ? '#ef4444' : '#94a3b8',
          width: 20,
          height: 20,
        },
      })
    })

    return { nodes: flowNodes, edges: flowEdges }
  }, [workflow, executionResults, editable, onNodeClick])

  // Handle node click
  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      if (!editable || !onNodeClick) return

      const nodeData = node.data as { nodeType?: string }
      if (nodeData.nodeType === 'trigger') {
        onNodeClick('trigger', nodeData as unknown as WorkflowNode)
      } else if (nodeData.nodeType !== 'end') {
        onNodeClick('node', { ...nodeData, id: node.id } as unknown as WorkflowNode)
      }
    },
    [editable, onNodeClick]
  )

  if (!workflow) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        <p>No workflow configured yet</p>
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={handleNodeClick}
        connectionMode={ConnectionMode.Loose}
        fitView
        fitViewOptions={{ padding: 0.3, maxZoom: 1 }}
        minZoom={0.3}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{
          type: 'smoothstep',
        }}
      >
        <Background color="#e5e5e5" gap={20} size={1} />
        <Controls className="rounded-lg border border-border bg-white shadow-sm dark:bg-gray-800" />
      </ReactFlow>

      {editable && (
        <button
          onClick={() => onNodeClick?.('add-node', null)}
          className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 py-2 text-white shadow-lg transition-all hover:bg-primary/90"
        >
          <span className="text-lg">+</span>
          <span className="font-medium">Add Node</span>
        </button>
      )}
    </div>
  )
}

/**
 * Calculate node positions using a layered graph layout algorithm.
 */
function calculateNodePositions(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {}

  if (nodes.length === 0) return positions

  // Build adjacency maps
  const outgoing: Record<string, WorkflowEdge[]> = {}
  const incoming: Record<string, WorkflowEdge[]> = {}

  edges.forEach((edge) => {
    if (!outgoing[edge.source]) outgoing[edge.source] = []
    outgoing[edge.source].push(edge)
    if (!incoming[edge.target]) incoming[edge.target] = []
    incoming[edge.target].push(edge)
  })

  // Find trigger node (entry point)
  const triggerNode = nodes.find((n) => n.type === 'trigger')

  if (!triggerNode) {
    // Fallback: position nodes in a vertical line
    nodes.forEach((node, idx) => {
      positions[node.id] = { x: START_X, y: START_Y + idx * VERTICAL_SPACING }
    })
    return positions
  }

  // Assign layers using BFS
  const layers: Record<string, number> = {}
  const queue: string[] = [triggerNode.id]
  layers[triggerNode.id] = 0

  while (queue.length > 0) {
    const nodeId = queue.shift()!
    const currentLayer = layers[nodeId]

    const nodeEdges = outgoing[nodeId] || []
    nodeEdges.forEach((edge) => {
      if (layers[edge.target] === undefined) {
        layers[edge.target] = currentLayer + 1
        queue.push(edge.target)
      }
    })
  }

  // Group nodes by layer
  const layerNodes: Record<number, string[]> = {}
  Object.entries(layers).forEach(([nodeId, layer]) => {
    if (!layerNodes[layer]) layerNodes[layer] = []
    layerNodes[layer].push(nodeId)
  })

  // Sort nodes within each layer for consistent ordering
  Object.keys(layerNodes).forEach((layerStr) => {
    const layer = parseInt(layerStr)
    const nodesInLayer = layerNodes[layer]

    if (nodesInLayer.length > 1) {
      nodesInLayer.sort((a, b) => {
        const aIncoming = incoming[a]?.[0]
        const bIncoming = incoming[b]?.[0]

        if (aIncoming?.sourceHandle === 'true' && bIncoming?.sourceHandle !== 'true') return -1
        if (bIncoming?.sourceHandle === 'true' && aIncoming?.sourceHandle !== 'true') return 1
        if (aIncoming?.sourceHandle === 'false' && bIncoming?.sourceHandle !== 'false') return 1
        if (bIncoming?.sourceHandle === 'false' && aIncoming?.sourceHandle !== 'false') return -1

        return 0
      })
    }
  })

  // Assign positions
  const maxLayer = Math.max(...Object.values(layers), 0)

  for (let layer = 0; layer <= maxLayer; layer++) {
    const nodesInLayer = layerNodes[layer] || []
    const count = nodesInLayer.length
    const totalWidth = (count - 1) * HORIZONTAL_SPACING
    const startX = START_X - totalWidth / 2

    nodesInLayer.forEach((nodeId, idx) => {
      positions[nodeId] = {
        x: count === 1 ? START_X : startX + idx * HORIZONTAL_SPACING,
        y: START_Y + layer * VERTICAL_SPACING,
      }
    })
  }

  // Handle any orphaned nodes
  let orphanY = START_Y + (maxLayer + 1) * VERTICAL_SPACING
  nodes.forEach((node) => {
    if (!positions[node.id]) {
      positions[node.id] = { x: START_X + 300, y: orphanY }
      orphanY += VERTICAL_SPACING
    }
  })

  return positions
}

export default WorkflowCanvas
