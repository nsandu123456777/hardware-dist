/**
 * Shared constants for the application
 */

import type { LifecycleStage } from '@/types/api'

// Lifecycle stage configuration
export const LIFECYCLE_STAGES: Array<{
  value: LifecycleStage
  label: string
  color: string
  bgClass: string
}> = [
  {
    value: 'lead',
    label: 'Lead',
    color: 'gray',
    bgClass: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400',
  },
  {
    value: 'mql',
    label: 'MQL',
    color: 'blue',
    bgClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  },
  {
    value: 'sql',
    label: 'SQL',
    color: 'indigo',
    bgClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  },
  {
    value: 'opportunity',
    label: 'Opportunity',
    color: 'purple',
    bgClass: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  },
  {
    value: 'customer',
    label: 'Customer',
    color: 'green',
    bgClass: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  },
  {
    value: 'evangelist',
    label: 'Evangelist',
    color: 'amber',
    bgClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  },
  {
    value: 'churned',
    label: 'Churned',
    color: 'red',
    bgClass: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  },
]

// Helper to get stage config by value
export function getLifecycleStageConfig(stage: LifecycleStage) {
  return LIFECYCLE_STAGES.find((s) => s.value === stage) || LIFECYCLE_STAGES[0]
}

// Lead score thresholds and labels (automated scoring algorithm)
// Score ranges:
// - 80-100: Hot (ready to buy, immediate follow-up)
// - 60-79: Qualified (active nurturing, schedule demo)
// - 40-59: Warm (continue engagement, educate)
// - 20-39: Cold (automated nurturing sequences)
// - 0-19: Inactive (re-engagement campaigns or archive)
export const LEAD_SCORE_THRESHOLDS = [
  {
    min: 80,
    label: 'Hot',
    color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    priority: 'immediate' as const,
  },
  {
    min: 60,
    label: 'Qualified',
    color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    priority: 'high' as const,
  },
  {
    min: 40,
    label: 'Warm',
    color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    priority: 'medium' as const,
  },
  {
    min: 20,
    label: 'Cold',
    color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
    priority: 'low' as const,
  },
  {
    min: 0,
    label: 'Inactive',
    color: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
    priority: 'minimal' as const,
  },
]

export function getLeadScoreConfig(score: number) {
  return LEAD_SCORE_THRESHOLDS.find((t) => score >= t.min) || LEAD_SCORE_THRESHOLDS[LEAD_SCORE_THRESHOLDS.length - 1]
}

// Lead score category labels for breakdown display
export const LEAD_SCORE_CATEGORIES = {
  intent: { label: 'Intent', description: 'Test drives, trade-ins, quotes, finance apps' },
  engagement: { label: 'Engagement', description: 'Activities, meetings, campaigns' },
  fit: { label: 'Fit', description: 'Lifecycle stage, company, contact info' },
  value: { label: 'Value', description: 'Revenue, pipeline, payment history' },
  recency: { label: 'Recency', description: 'Recent activity bonus' },
  negative: { label: 'Negative', description: 'No-shows, bounces, lost deals' },
}

// Custom field type configuration
export const CUSTOM_FIELD_TYPES = [
  { value: 'text', label: 'Text', description: 'Short text input' },
  { value: 'long_text', label: 'Long Text', description: 'Multi-line text area' },
  { value: 'number', label: 'Number', description: 'Numeric value' },
  { value: 'currency', label: 'Currency', description: 'Monetary value' },
  { value: 'date', label: 'Date', description: 'Date picker' },
  { value: 'datetime', label: 'Date & Time', description: 'Date and time picker' },
  { value: 'single_select', label: 'Single Select', description: 'Choose one option' },
  { value: 'multi_select', label: 'Multi Select', description: 'Choose multiple options' },
  { value: 'checkbox', label: 'Checkbox', description: 'True/false toggle' },
  { value: 'url', label: 'URL', description: 'Web address' },
  { value: 'email', label: 'Email', description: 'Email address' },
  { value: 'phone', label: 'Phone', description: 'Phone number' },
] as const

// Entity types that support custom fields
export const CUSTOM_FIELD_ENTITY_TYPES = [
  { value: 'contact', label: 'Contacts' },
  { value: 'deal', label: 'Deals' },
  { value: 'company', label: 'Companies' },
] as const

// Navigation configuration - single source of truth for sidebar and header
// Icons are imported where needed to avoid circular dependencies

// Hardware Distribution demo: nav reflects the distributor workflow.
// Names here are the relabels shown in the sidebar (Enquiries = inbox,
// Accounts = contacts, Catalog = parts).
// Consolidated IA (Refinement v2): 9 items, no Billing/Invoicing nav.
// Quotes & invoices are facets of an Order, not separate modules.
export const NAVIGATION_ITEMS = [
  { name: 'Today', href: '/today' },
  { name: 'Enquiries', href: '/inbox' },
  { name: 'Accounts', href: '/accounts' },
  { name: 'Orders', href: '/orders' },
  { name: 'Catalog', href: '/parts' },
  { name: 'Inventory', href: '/inventory' },
  { name: 'Procurement', href: '/procurement' },
  { name: 'Service', href: '/service' },
  { name: 'Copilot', href: '/copilot' },
] as const

export const BOTTOM_NAVIGATION_ITEMS = [{ name: 'Settings', href: '/settings' }] as const

// Hardware Distribution demo: Overview, Sales, Supply, AI.
export type NavGroupId = 'overview' | 'sales' | 'supply' | 'ai-workspace'

export interface NavGroup {
  id: NavGroupId
  label: string
  items: readonly string[] // hrefs
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: ['/today', '/inbox'],
  },
  {
    id: 'sales',
    label: 'Sales',
    items: ['/accounts', '/orders', '/parts'],
  },
  {
    id: 'supply',
    label: 'Supply',
    items: ['/inventory', '/procurement', '/service'],
  },
  {
    id: 'ai-workspace',
    label: 'AI Workspace',
    items: ['/copilot'],
  },
] as const

// Helper to get page title from pathname
export function getPageTitle(pathname: string): string {
  // Check for exact match first
  const exactMatch = NAVIGATION_ITEMS.find((item) => item.href === pathname)
  if (exactMatch) return exactMatch.name

  const bottomMatch = BOTTOM_NAVIGATION_ITEMS.find((item) => item.href === pathname)
  if (bottomMatch) return bottomMatch.name

  // Check for prefix match (e.g., /contacts/123 should match /contacts).
  // No need to exclude '/' anymore — the NSA fork's Dashboard nav points at
  // /security/dashboard, not root, so root never appears in NAVIGATION_ITEMS.
  const prefixMatch = NAVIGATION_ITEMS.find((item) => pathname.startsWith(item.href))
  if (prefixMatch) return prefixMatch.name

  const bottomPrefixMatch = BOTTOM_NAVIGATION_ITEMS.find((item) => pathname.startsWith(item.href))
  if (bottomPrefixMatch) return bottomPrefixMatch.name

  // Fallback - derive from pathname
  const segment = pathname.split('/')[1]
  if (segment) {
    return segment
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  return 'Dashboard'
}
