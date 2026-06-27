// Components
export { SimpleFilterBuilder } from './SimpleFilterBuilder'
export { FilterRow } from './FilterRow'
export { FilterValueEditor } from './FilterValueEditor'
export { RelationSelector } from './RelationSelector'

// Hooks
export { useFilterRuleDisplay } from './useFilterRuleDisplay'

// Legacy FilterBuilder (will be removed once all usages are migrated)
export { FilterBuilder } from './FilterBuilder'

// Registry and types
export {
  filterFieldRegistry,
  getFieldsForEntity,
  getFieldByName,
  getOperatorsForField,
  getCategoriesForEntity,
  getFieldsByCategory,
  operatorLabels,
  operatorRequiresValue,
  operatorRequiresMultipleValues,
  type FilterFieldDefinition,
  type EntityType,
  type FieldType,
  type OperatorType,
} from './filter-field-registry'

// Re-export RuleGroupType for convenience
export type { RuleGroupType } from './SimpleFilterBuilder'

// Field configs (for direct access if needed)
export { conversationFilterFields } from './field-configs/conversation-fields'
export { contactFilterFields } from './field-configs/contact-fields'
export { companyFilterFields } from './field-configs/company-fields'
export { dealFilterFields } from './field-configs/deal-fields'
export { productFilterFields } from './field-configs/product-fields'
export { quoteFilterFields } from './field-configs/quote-fields'
export { invoiceFilterFields } from './field-configs/invoice-fields'
export { bookingFilterFields } from './field-configs/booking-fields'
export { teamMemberFilterFields } from './field-configs/team-member-fields'
