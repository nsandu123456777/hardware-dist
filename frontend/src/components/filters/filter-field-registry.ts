/**
 * Filter Field Registry
 *
 * Centralized registry of all filterable fields across the CRM.
 * Provides type-safe field definitions with metadata for rendering
 * appropriate UI components and generating backend-compatible queries.
 */

// ============================================================================
// Types
// ============================================================================

export type FieldType =
  | 'string'
  | 'number'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'enum'
  | 'relation' // Single relation (belongsTo)
  | 'multiRelation' // Many-to-many relation
  | 'currency'

export type OperatorType =
  | '='
  | '!='
  | '<'
  | '>'
  | '<='
  | '>='
  | 'contains'
  | 'beginsWith'
  | 'endsWith'
  | 'null'
  | 'notNull'
  | 'in'
  | 'notIn'
  | 'between'
  | 'notBetween'

export type EntityType =
  | 'conversation'
  | 'contact'
  | 'company'
  | 'deal'
  | 'product'
  | 'quote'
  | 'invoice'
  | 'booking'
  | 'activity'
  | 'teamMember'

export interface FilterFieldDefinition {
  // Identity
  name: string // Field path (e.g., 'status', 'contact.lifecycleStage')
  label: string // Display label
  description?: string // Help text

  // Type & Validation
  type: FieldType
  operators: OperatorType[]

  // For enum fields
  options?: { value: string; label: string }[]

  // For relation fields with dynamic options
  optionsSource?: {
    type: 'api' | 'static'
    endpoint?: string // API endpoint to fetch options
    hookName?: string // Hook to use (e.g., 'useTeamMembers')
    labelField?: string // Field to use as label
    valueField?: string // Field to use as value
    colorField?: string // Optional color indicator
  }

  // For relation fields
  relationEntity?: EntityType | 'user' | 'contactGroup' | 'inboxTag' | 'pipeline' | 'pipelineStage' | 'branch'

  // UI hints
  placeholder?: string
  inputType?: 'text' | 'number' | 'date' | 'datetime-local'

  // Grouping for UI
  category: string // e.g., 'Basic', 'Contact', 'Activity', 'Custom'

  // Dependent fields (e.g., stage depends on pipeline)
  dependsOn?: string
}

// ============================================================================
// Operator Labels
// ============================================================================

export const operatorLabels: Record<OperatorType, string> = {
  '=': 'is',
  '!=': 'is not',
  '<': 'is less than',
  '>': 'is greater than',
  '<=': 'is less than or equal to',
  '>=': 'is greater than or equal to',
  contains: 'contains',
  beginsWith: 'begins with',
  endsWith: 'ends with',
  null: 'is empty',
  notNull: 'is not empty',
  in: 'is one of',
  notIn: 'is not one of',
  between: 'is between',
  notBetween: 'is not between',
}

// ============================================================================
// Field Registry (organized by entity)
// ============================================================================

// Import field configs
import { conversationFilterFields } from './field-configs/conversation-fields'
import { contactFilterFields } from './field-configs/contact-fields'
import { companyFilterFields } from './field-configs/company-fields'
import { dealFilterFields } from './field-configs/deal-fields'
import { productFilterFields } from './field-configs/product-fields'
import { quoteFilterFields } from './field-configs/quote-fields'
import { invoiceFilterFields } from './field-configs/invoice-fields'
import { bookingFilterFields } from './field-configs/booking-fields'
import { teamMemberFilterFields } from './field-configs/team-member-fields'

export const filterFieldRegistry: Record<EntityType, FilterFieldDefinition[]> = {
  conversation: conversationFilterFields,
  contact: contactFilterFields,
  company: companyFilterFields,
  deal: dealFilterFields,
  product: productFilterFields,
  quote: quoteFilterFields,
  invoice: invoiceFilterFields,
  booking: bookingFilterFields,
  activity: [], // Reserved for future use
  teamMember: teamMemberFilterFields,
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get all filterable fields for an entity
 */
export function getFieldsForEntity(entityType: EntityType): FilterFieldDefinition[] {
  return filterFieldRegistry[entityType] || []
}

/**
 * Get a specific field definition by name
 */
export function getFieldByName(entityType: EntityType, fieldName: string): FilterFieldDefinition | undefined {
  return filterFieldRegistry[entityType]?.find((f) => f.name === fieldName)
}

/**
 * Get valid operators for a specific field
 */
export function getOperatorsForField(field: FilterFieldDefinition): OperatorType[] {
  return field.operators
}

/**
 * Get all unique categories for an entity (for grouping in UI)
 */
export function getCategoriesForEntity(entityType: EntityType): string[] {
  const fields = getFieldsForEntity(entityType)
  const categories = new Set(fields.map((f) => f.category))
  return Array.from(categories)
}

/**
 * Get fields grouped by category for an entity
 */
export function getFieldsByCategory(entityType: EntityType): Record<string, FilterFieldDefinition[]> {
  const fields = getFieldsForEntity(entityType)
  const grouped: Record<string, FilterFieldDefinition[]> = {}

  fields.forEach((field) => {
    if (!grouped[field.category]) {
      grouped[field.category] = []
    }
    grouped[field.category].push(field)
  })

  return grouped
}

/**
 * Check if an operator requires a value input
 */
export function operatorRequiresValue(operator: OperatorType): boolean {
  return operator !== 'null' && operator !== 'notNull'
}

/**
 * Check if an operator requires multiple values (for multi-select)
 */
export function operatorRequiresMultipleValues(operator: OperatorType): boolean {
  return operator === 'in' || operator === 'notIn' || operator === 'between' || operator === 'notBetween'
}
