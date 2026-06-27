/**
 * Deals component types and utilities
 */

import type { Deal, KanbanColumn } from '@/types/api'

// Re-export centralized formatting utilities
export { formatCurrency, formatDate } from '@/utils/format'

export type { Deal, KanbanColumn }

export const STAGE_COLORS: Record<string, string> = {
  Qualification: 'bg-slate-500',
  Discovery: 'bg-blue-500',
  Proposal: 'bg-violet-500',
  Negotiation: 'bg-purple-500',
  'Closed Won': 'bg-green-500',
  'Closed Lost': 'bg-red-500',
}

export function getStageColor(stageName: string): string {
  return STAGE_COLORS[stageName] || 'bg-primary'
}
