import type { LifecycleStage } from '@/types/api'

/**
 * Contact segment filter definition
 *
 * These filters are applied client-side by mapping to the existing
 * useContacts hook parameters. In Phase 3, these will be replaced
 * by server-side system segments with relation-based filters.
 */
export interface ContactSegmentFilter {
  // Lifecycle filtering
  lifecycleStage?: LifecycleStage | LifecycleStage[]

  // Lead score range
  leadScoreMin?: number
  leadScoreMax?: number

  // Financial thresholds
  totalRevenueMin?: number
  totalRevenueMax?: number
  outstandingBalanceMin?: number

  // Time-based filters (days)
  createdWithinDays?: number
  lastActivityDaysAgo?: number

  // Tags
  hasTags?: string[]
}

export interface ContactSegment {
  value: string
  label: string
  description?: string
  icon?: string // Lucide icon name
  color?: string // Hex color for accent
  filter: ContactSegmentFilter
}

/**
 * Pre-defined contact segments
 *
 * These are the default segments shown as tabs on the Contacts page.
 * Users can't modify these (system segments), but Phase 3 will add
 * support for custom segments.
 *
 * Note: Some filters (like "has test drive") require backend support
 * and will be added in Phase 3. For now, we use contact-level filters only.
 */
export const CONTACT_SEGMENTS: ContactSegment[] = [
  {
    value: 'all',
    label: 'All',
    description: 'All contacts in your database',
    icon: 'Users',
    filter: {},
  },
  {
    value: 'hot-leads',
    label: 'Hot Leads',
    description: 'High-scoring leads ready for follow-up',
    icon: 'Flame',
    color: '#ef4444',
    filter: {
      lifecycleStage: ['lead', 'mql', 'sql'],
      leadScoreMin: 70,
    },
  },
  {
    value: 'first-time',
    label: 'First-time',
    description: 'New contacts added in the last 30 days',
    icon: 'UserPlus',
    color: '#3b82f6',
    filter: {
      createdWithinDays: 30,
    },
  },
  {
    value: 'customers',
    label: 'Customers',
    description: 'Contacts who have made a purchase',
    icon: 'BadgeCheck',
    color: '#10b981',
    filter: {
      lifecycleStage: 'customer',
    },
  },
  {
    value: 'recent',
    label: 'Recent activity',
    description: 'Contacts with activity in the last 7 days',
    icon: 'Activity',
    color: '#8b5cf6',
    filter: {
      // This will filter contacts with lastActivityAt within 7 days
      // For now, we'll handle this in the component
    },
  },
  {
    value: 'vip',
    label: 'VIP',
    description: 'High-value customers with significant revenue',
    icon: 'Crown',
    color: '#eab308',
    filter: {
      totalRevenueMin: 50000,
    },
  },
  {
    value: 'at-risk',
    label: 'At Risk',
    description: 'Customers with no activity in 60+ days',
    icon: 'AlertTriangle',
    color: '#f97316',
    filter: {
      lifecycleStage: 'customer',
      lastActivityDaysAgo: 60,
    },
  },
  {
    value: 'outstanding',
    label: 'Outstanding',
    description: 'Contacts with unpaid balances',
    icon: 'DollarSign',
    color: '#dc2626',
    filter: {
      outstandingBalanceMin: 1, // Any positive balance
    },
  },
]

/**
 * Get a segment by value
 */
export function getSegment(value: string): ContactSegment | undefined {
  return CONTACT_SEGMENTS.find((s) => s.value === value)
}

/**
 * Get the default segment (used on initial page load)
 */
export function getDefaultSegment(): ContactSegment {
  return CONTACT_SEGMENTS[0] // 'all'
}

/**
 * Convert segment filter to useContacts params
 *
 * This maps our segment filter definition to the actual API parameters.
 * Some filters require client-side filtering until Phase 3 backend work.
 */
export function segmentFilterToParams(filter: ContactSegmentFilter): Record<string, unknown> {
  const params: Record<string, unknown> = {}

  // Lifecycle stage - API supports this directly
  if (filter.lifecycleStage) {
    params.lifecycleStage = Array.isArray(filter.lifecycleStage)
      ? filter.lifecycleStage[0] // API currently only supports single value
      : filter.lifecycleStage
  }

  // Note: The following filters will need backend support or client-side filtering:
  // - leadScoreMin/Max
  // - totalRevenueMin/Max
  // - outstandingBalanceMin
  // - createdWithinDays
  // - lastActivityDaysAgo
  //
  // For Phase 1, we'll filter client-side after fetching.
  // Phase 3 will add proper backend support.

  return params
}

/**
 * Client-side filter function for segment criteria
 *
 * Used to filter contacts that don't match backend-supported filters.
 * This is a temporary solution until Phase 3 backend work.
 */
export function matchesSegmentFilter(
  contact: {
    lifecycleStage?: string | null
    leadScore?: number | null
    totalRevenue?: number | string | null
    outstandingBalance?: number | string | null
    createdAt?: string | Date | null
    lastActivityAt?: string | Date | null
    tags?: string[] | null
  },
  filter: ContactSegmentFilter
): boolean {
  // Lead score range
  if (filter.leadScoreMin !== undefined) {
    const score = contact.leadScore ?? 0
    if (score < filter.leadScoreMin) return false
  }
  if (filter.leadScoreMax !== undefined) {
    const score = contact.leadScore ?? 0
    if (score > filter.leadScoreMax) return false
  }

  // Total revenue
  if (filter.totalRevenueMin !== undefined) {
    const revenue = Number(contact.totalRevenue) || 0
    if (revenue < filter.totalRevenueMin) return false
  }
  if (filter.totalRevenueMax !== undefined) {
    const revenue = Number(contact.totalRevenue) || 0
    if (revenue > filter.totalRevenueMax) return false
  }

  // Outstanding balance
  if (filter.outstandingBalanceMin !== undefined) {
    const balance = Number(contact.outstandingBalance) || 0
    if (balance < filter.outstandingBalanceMin) return false
  }

  // Created within days
  if (filter.createdWithinDays !== undefined && contact.createdAt) {
    const createdAt = new Date(contact.createdAt)
    const daysAgo = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24)
    if (daysAgo > filter.createdWithinDays) return false
  }

  // Last activity days ago (inactive for X days)
  if (filter.lastActivityDaysAgo !== undefined) {
    if (!contact.lastActivityAt) return true // No activity = at risk
    const lastActivity = new Date(contact.lastActivityAt)
    const daysAgo = (Date.now() - lastActivity.getTime()) / (1000 * 60 * 60 * 24)
    if (daysAgo < filter.lastActivityDaysAgo) return false
  }

  // Tags
  if (filter.hasTags && filter.hasTags.length > 0) {
    const contactTags = contact.tags ?? []
    const hasAnyTag = filter.hasTags.some((tag) => contactTags.includes(tag))
    if (!hasAnyTag) return false
  }

  return true
}
