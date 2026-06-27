/**
 * Research Agents Index
 * Export all available research agents
 */

export * from './base.agent.js'
export * from './inventory-intelligence.agent.js'
export * from './customer-lifecycle.agent.js'
export * from './market-intelligence.agent.js'

import { inventoryIntelligenceAgent } from './inventory-intelligence.agent.js'
import { customerLifecycleAgent } from './customer-lifecycle.agent.js'
import { marketIntelligenceAgent } from './market-intelligence.agent.js'
import type { BaseResearchAgent } from './base.agent.js'

/**
 * Registry of all available research agents
 */
export const RESEARCH_AGENTS: Record<string, BaseResearchAgent> = {
  'inventory-intelligence': inventoryIntelligenceAgent,
  'customer-lifecycle': customerLifecycleAgent,
  'market-intelligence': marketIntelligenceAgent,
}

/**
 * Get agent by ID
 */
export function getAgent(agentId: string): BaseResearchAgent | null {
  return RESEARCH_AGENTS[agentId] || null
}

/**
 * Get all agents
 */
export function getAllAgents(): BaseResearchAgent[] {
  return Object.values(RESEARCH_AGENTS)
}

/**
 * Get agent metadata for all agents
 */
export function getAllAgentMetadata() {
  return getAllAgents().map((agent) => agent.getMetadata())
}
