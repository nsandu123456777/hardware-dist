import { z } from 'zod'

/**
 * Filter rule operators supported by the smart filter system.
 * These map to Prisma query operators.
 */
export const FilterOperatorSchema = z.enum([
  '=', // equals
  '!=', // not equals
  '<', // less than
  '>', // greater than
  '<=', // less than or equal
  '>=', // greater than or equal
  'contains', // string contains (case-insensitive)
  'beginsWith', // string starts with
  'endsWith', // string ends with
  'null', // is null
  'notNull', // is not null
  'in', // in array
  'notIn', // not in array
  'between', // between two values (for dates/numbers)
  'notBetween', // not between two values
])

export type FilterOperator = z.infer<typeof FilterOperatorSchema>

/**
 * Single filter rule.
 * Matches react-querybuilder's RuleType structure.
 */
export const FilterRuleSchema = z.object({
  field: z.string().min(1, 'Field is required'),
  operator: FilterOperatorSchema,
  value: z.any(), // Value type depends on field and operator
  valueSource: z.literal('value').optional(), // Explicitly disallow 'field' - Prisma doesn't support field-to-field comparisons
})

export type FilterRule = z.infer<typeof FilterRuleSchema>

/**
 * Filter group - combines multiple rules with AND/OR logic.
 * Supports recursive nesting for complex queries.
 * Matches react-querybuilder's RuleGroupType structure.
 */
export const FilterGroupSchema: z.ZodType<FilterGroup> = z.lazy(() =>
  z.object({
    combinator: z.enum(['and', 'or']),
    rules: z.array(z.union([FilterRuleSchema, FilterGroupSchema])),
    not: z.boolean().optional(), // Invert the group logic
  })
)

export type FilterGroup = {
  combinator: 'and' | 'or'
  rules: (FilterRule | FilterGroup)[]
  not?: boolean
}

/**
 * Top-level smart folder filter schema.
 * This is what gets stored in InboxFolder.filterCriteria.
 */
export const SmartFolderFilterSchema = z.object({
  combinator: z.enum(['and', 'or']),
  rules: z.array(z.union([FilterRuleSchema, FilterGroupSchema])),
  not: z.boolean().optional(),
})

export type SmartFolderFilter = z.infer<typeof SmartFolderFilterSchema>

/**
 * Supported filter fields for conversation filtering.
 * Maps to Prisma Conversation model fields and relations.
 */
export const ConversationFilterFields = [
  // Direct conversation fields
  'status',
  'channel',
  'assignedTo',
  'lastMessageAt',
  'unreadCount',
  'createdAt',

  // Contact relation fields
  'contact.id',
  'contact.firstName',
  'contact.lastName',
  'contact.email',
  'contact.phone',
  'contact.lifecycleStage',
  'contact.leadScore',
  'contact.createdAt', // Filter by when contact was created
  'contact.groupMemberships.groupId', // Contact is in specific group(s)

  // Tag relation fields
  'tags.id', // Conversation has specific tag(s)
  'tags.name',
] as const

export type ConversationFilterField = (typeof ConversationFilterFields)[number]

/**
 * Validate that a filter uses only supported fields.
 */
export function validateFilterFields(filter: SmartFolderFilter): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  const allowedFields = new Set(ConversationFilterFields)

  function checkRule(rule: FilterRule | FilterGroup) {
    if ('field' in rule) {
      // It's a FilterRule
      if (!allowedFields.has(rule.field as ConversationFilterField)) {
        errors.push(`Unsupported filter field: ${rule.field}`)
      }
    } else {
      // It's a FilterGroup
      rule.rules.forEach(checkRule)
    }
  }

  filter.rules.forEach(checkRule)

  return {
    valid: errors.length === 0,
    errors,
  }
}
