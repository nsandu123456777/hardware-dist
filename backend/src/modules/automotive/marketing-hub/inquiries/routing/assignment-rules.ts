/**
 * Assignment Rules Engine
 * Configurable rules for inquiry routing
 */

import type { InquiryIntent, Urgency } from '../inquiry.schema.js'

/**
 * Assignment rule types
 */
export type RuleConditionType =
  | 'intent'
  | 'urgency'
  | 'source'
  | 'vehicle_make'
  | 'vehicle_model'
  | 'vehicle_type'
  | 'time_of_day'
  | 'day_of_week'

export type RuleOperator = 'equals' | 'not_equals' | 'in' | 'not_in' | 'contains' | 'greater_than' | 'less_than'

export interface RuleCondition {
  type: RuleConditionType
  operator: RuleOperator
  value: string | string[] | number
}

export interface AssignmentRule {
  id: string
  name: string
  description?: string
  priority: number // Lower = higher priority
  enabled: boolean
  conditions: RuleCondition[]
  conditionLogic: 'and' | 'or'
  action: {
    type: 'assign_to_user' | 'assign_to_team' | 'assign_to_role' | 'round_robin' | 'workload_balanced'
    targetId?: string // User/team/role ID
    teamIds?: string[] // For round robin among team
    fallbackAction?: 'unassigned' | 'manager'
  }
}

export interface InquiryContext {
  intent: InquiryIntent
  urgency: Urgency
  source: string
  vehicleMake?: string
  vehicleModel?: string
  vehicleType?: string
  receivedAt: Date
}

/**
 * Evaluate a single condition
 */
export function evaluateCondition(condition: RuleCondition, context: InquiryContext): boolean {
  const contextValue = getContextValue(condition.type, context)

  switch (condition.operator) {
    case 'equals':
      return contextValue === condition.value

    case 'not_equals':
      return contextValue !== condition.value

    case 'in':
      if (Array.isArray(condition.value)) {
        return condition.value.includes(String(contextValue))
      }
      return false

    case 'not_in':
      if (Array.isArray(condition.value)) {
        return !condition.value.includes(String(contextValue))
      }
      return true

    case 'contains':
      return String(contextValue).toLowerCase().includes(String(condition.value).toLowerCase())

    case 'greater_than':
      return Number(contextValue) > Number(condition.value)

    case 'less_than':
      return Number(contextValue) < Number(condition.value)

    default:
      return false
  }
}

/**
 * Get value from context based on condition type
 */
function getContextValue(type: RuleConditionType, context: InquiryContext): string | number {
  switch (type) {
    case 'intent':
      return context.intent
    case 'urgency':
      return context.urgency
    case 'source':
      return context.source
    case 'vehicle_make':
      return context.vehicleMake || ''
    case 'vehicle_model':
      return context.vehicleModel || ''
    case 'vehicle_type':
      return context.vehicleType || ''
    case 'time_of_day':
      return context.receivedAt.getHours()
    case 'day_of_week':
      return context.receivedAt.getDay()
    default:
      return ''
  }
}

/**
 * Evaluate all conditions in a rule
 */
export function evaluateRule(rule: AssignmentRule, context: InquiryContext): boolean {
  if (!rule.enabled) return false

  const results = rule.conditions.map((condition) => evaluateCondition(condition, context))

  if (rule.conditionLogic === 'and') {
    return results.every((r) => r)
  } else {
    return results.some((r) => r)
  }
}

/**
 * Find matching rule from ordered list
 */
export function findMatchingRule(rules: AssignmentRule[], context: InquiryContext): AssignmentRule | null {
  // Sort by priority (lower = higher priority)
  const sortedRules = [...rules].sort((a, b) => a.priority - b.priority)

  for (const rule of sortedRules) {
    if (evaluateRule(rule, context)) {
      return rule
    }
  }

  return null
}

/**
 * Default rules for common scenarios
 */
export const DEFAULT_ASSIGNMENT_RULES: AssignmentRule[] = [
  {
    id: 'critical_to_manager',
    name: 'Critical Urgency to Manager',
    description: 'Route critical inquiries to sales manager',
    priority: 1,
    enabled: true,
    conditions: [{ type: 'urgency', operator: 'equals', value: 'critical' }],
    conditionLogic: 'and',
    action: {
      type: 'assign_to_role',
      targetId: 'sales_manager',
      fallbackAction: 'manager',
    },
  },
  {
    id: 'complaints_to_manager',
    name: 'Complaints to Manager',
    description: 'Route complaints directly to management',
    priority: 2,
    enabled: true,
    conditions: [{ type: 'intent', operator: 'equals', value: 'complaint' }],
    conditionLogic: 'and',
    action: {
      type: 'assign_to_role',
      targetId: 'sales_manager',
      fallbackAction: 'manager',
    },
  },
  {
    id: 'service_to_service_team',
    name: 'Service Inquiries to Service Team',
    description: 'Route service inquiries to service department',
    priority: 3,
    enabled: true,
    conditions: [{ type: 'intent', operator: 'in', value: ['service_inquiry', 'parts_inquiry'] }],
    conditionLogic: 'and',
    action: {
      type: 'assign_to_team',
      targetId: 'service_team',
    },
  },
  {
    id: 'high_urgency_round_robin',
    name: 'High Urgency Round Robin',
    description: 'Distribute high urgency inquiries via round robin',
    priority: 4,
    enabled: true,
    conditions: [{ type: 'urgency', operator: 'equals', value: 'high' }],
    conditionLogic: 'and',
    action: {
      type: 'round_robin',
      fallbackAction: 'unassigned',
    },
  },
  {
    id: 'default_workload_balanced',
    name: 'Default Workload Balanced',
    description: 'Balance remaining inquiries by workload',
    priority: 100,
    enabled: true,
    conditions: [], // Always matches as fallback
    conditionLogic: 'and',
    action: {
      type: 'workload_balanced',
      fallbackAction: 'unassigned',
    },
  },
]
