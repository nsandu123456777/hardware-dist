/**
 * contact-group.schema.ts - Contact Group Validation Schemas
 *
 * This module defines Zod validation schemas for all contact group operations.
 * Schemas are used both for request validation and TypeScript type inference.
 *
 * Key Concepts:
 *
 * Static Groups vs Smart Groups:
 * - Static groups: Contacts are manually added/removed by users
 * - Smart groups: Membership is automatically computed based on filter criteria
 *
 * Smart Group Filter System:
 * - Filters are built from conditions (field + operator + value)
 * - Conditions can be combined with AND/OR logic
 * - Contacts matching the criteria are automatically included
 * - Filter changes immediately update the member set
 *
 * @module contact-group.schema
 */

import { z } from 'zod'

// ============================================================================
// SMART GROUP FILTER SYSTEM
// ============================================================================

/**
 * Available fields that can be used in smart group filter conditions.
 *
 * These correspond to Contact model fields that can be queried.
 * Date fields (createdAt, lastActivityAt) support relative date operators.
 */
export const smartGroupFields = [
  'lifecycleStage',
  'leadScore',
  'ownerId',
  'tags',
  'emailConsent',
  'doNotEmail',
  'doNotCall',
  'city',
  'state',
  'country',
  'source',
  'createdAt',
  'lastActivityAt',
] as const

/** Type extracted from the smartGroupFields array */
export type SmartGroupField = (typeof smartGroupFields)[number]

/**
 * Available operators for filter conditions.
 *
 * Operator categories:
 * - Equality: equals, notEquals
 * - Comparison: greaterThan, lessThan, greaterThanOrEqual, lessThanOrEqual
 * - String: contains, notContains
 * - Existence: isEmpty, isNotEmpty
 * - Array: hasSome (any match), hasAll (all match), hasNone (no match)
 * - Relative dates: daysAgo, daysFromNow (for date fields)
 */
export const smartGroupOperators = [
  'equals',
  'notEquals',
  'greaterThan',
  'lessThan',
  'greaterThanOrEqual',
  'lessThanOrEqual',
  'contains',
  'notContains',
  'isEmpty',
  'isNotEmpty',
  'hasSome',
  'hasAll',
  'hasNone',
  'daysAgo',
  'daysFromNow',
] as const

/** Type extracted from the smartGroupOperators array */
export type SmartGroupOperator = (typeof smartGroupOperators)[number]

/**
 * Schema for a single filter condition.
 *
 * A condition combines:
 * - field: Which contact property to check
 * - operator: How to compare (equals, contains, greaterThan, etc.)
 * - value: What to compare against (optional for isEmpty/isNotEmpty)
 *
 * Example condition: { field: 'lifecycleStage', operator: 'equals', value: 'customer' }
 */
export const smartGroupConditionSchema = z.object({
  field: z.enum(smartGroupFields),
  operator: z.enum(smartGroupOperators),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(), // Optional for isEmpty/isNotEmpty operators (no value needed)
})

/**
 * Complete filter criteria combining multiple conditions.
 *
 * Conditions are combined using the logic operator:
 * - 'AND': Contact must match ALL conditions
 * - 'OR': Contact must match ANY condition
 *
 * Example: Find customers in California:
 * {
 *   logic: 'AND',
 *   conditions: [
 *     { field: 'lifecycleStage', operator: 'equals', value: 'customer' },
 *     { field: 'state', operator: 'equals', value: 'CA' }
 *   ]
 * }
 */
export const smartGroupFilterCriteriaSchema = z.object({
  logic: z.enum(['AND', 'OR']),
  conditions: z.array(smartGroupConditionSchema).min(1, 'At least one condition is required'),
})

/**
 * Group type constants.
 *
 * - 'static': Manual membership - users add/remove contacts explicitly
 * - 'smart': Automatic membership - computed from filter criteria
 */
export const contactGroupTypes = ['static', 'smart'] as const
/** Type for group type values */
export type ContactGroupType = (typeof contactGroupTypes)[number]

// ============================================================================
// CONTACT GROUP CRUD SCHEMAS
// ============================================================================

/**
 * Schema for creating a new contact group.
 *
 * Supports both static and smart groups with validation:
 * - Smart groups MUST have filterCriteria
 * - Static groups MUST NOT have filterCriteria
 *
 * The .refine() method adds cross-field validation to enforce this rule.
 */
export const createContactGroupSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(100), // Group display name
    description: z.string().max(500).optional().nullable(), // Optional description
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color format')
      .optional()
      .default('#6b7280'), // Hex color (default: gray)
    type: z.enum(contactGroupTypes).optional().default('static'), // Group type
    filterCriteria: smartGroupFilterCriteriaSchema.optional().nullable(), // Required for smart groups
  })
  .refine(
    (data) => {
      // Smart groups must have filter criteria
      if (data.type === 'smart' && !data.filterCriteria) {
        return false
      }
      // Static groups should not have filter criteria
      if (data.type === 'static' && data.filterCriteria) {
        return false
      }
      return true
    },
    {
      message: 'Smart groups require filter criteria, static groups cannot have filter criteria',
      path: ['filterCriteria'], // Error path for validation messages
    }
  )

/**
 * Schema for updating a contact group.
 *
 * All fields are optional - only provided fields will be updated.
 * Note: You cannot change a group's type after creation.
 * For smart groups, updating filterCriteria will recompute membership.
 */
export const updateContactGroupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color format')
    .optional(),
  filterCriteria: smartGroupFilterCriteriaSchema.optional().nullable(), // New filter for smart groups
})

// ============================================================================
// QUERY PARAMETER SCHEMAS
// ============================================================================

/**
 * Schema for list groups query parameters.
 *
 * Query params come as strings, so z.coerce converts to boolean.
 */
export const listContactGroupsQuerySchema = z.object({
  includeCount: z.coerce.boolean().optional().default(true), // Include member counts in response
})

/**
 * Schema for get group detail query parameters.
 *
 * Members are paginated to handle large groups efficiently.
 * z.coerce converts string query params to numbers.
 */
export const getContactGroupQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20), // Members per page (max 100)
})

// ============================================================================
// ACTION SCHEMAS
// ============================================================================

/**
 * Schema for reordering groups.
 *
 * Accepts an array of group IDs in the desired display order.
 * All group IDs should be included to set the complete ordering.
 */
export const reorderGroupsSchema = z.object({
  groupIds: z.array(z.string().uuid()).min(1, 'At least one group ID is required'), // UUIDs in desired order
})

/**
 * Schema for adding contacts to a group.
 *
 * Supports batch operations (1-100 contacts at a time).
 * Used for both single contact addition and bulk assignment.
 */
export const addContactsToGroupSchema = z.object({
  contactIds: z.array(z.string().uuid()).min(1).max(100), // Contact UUIDs to add
})

/**
 * Schema for removing contacts from a group.
 *
 * Supports batch operations (1-100 contacts at a time).
 * Non-existent memberships are silently ignored.
 */
export const removeContactsFromGroupSchema = z.object({
  contactIds: z.array(z.string().uuid()).min(1).max(100), // Contact UUIDs to remove
})

// ============================================================================
// INFERRED TYPES
// ============================================================================

/**
 * TypeScript types inferred from Zod schemas.
 *
 * Using z.infer ensures types stay in sync with validation schemas.
 * These types are used throughout the controller and service layers.
 */
export type CreateContactGroupInput = z.infer<typeof createContactGroupSchema>
export type UpdateContactGroupInput = z.infer<typeof updateContactGroupSchema>
export type ListContactGroupsQuery = z.infer<typeof listContactGroupsQuerySchema>
export type GetContactGroupQuery = z.infer<typeof getContactGroupQuerySchema>
export type ReorderGroupsInput = z.infer<typeof reorderGroupsSchema>
export type AddContactsToGroupInput = z.infer<typeof addContactsToGroupSchema>
export type RemoveContactsFromGroupInput = z.infer<typeof removeContactsFromGroupSchema>
export type SmartGroupCondition = z.infer<typeof smartGroupConditionSchema>
export type SmartGroupFilterCriteria = z.infer<typeof smartGroupFilterCriteriaSchema>

// ============================================================================
// RESPONSE TYPES
// ============================================================================

/**
 * Standard contact group response shape.
 *
 * Returned by list and CRUD operations.
 * memberCount is optional (only included when requested).
 */
export interface ContactGroupResponse {
  id: string
  name: string
  description: string | null
  color: string
  order: number
  type: ContactGroupType
  filterCriteria: SmartGroupFilterCriteria | null
  memberCount?: number
  createdAt: Date
  updatedAt: Date
}

/**
 * Shape of a member entry in a group.
 *
 * Includes the membership record and the nested contact data.
 * Used in paginated member lists.
 */
export interface ContactGroupMember {
  id: string
  contactId: string
  addedAt: Date
  addedBy: string | null
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    jobTitle: string | null
  }
}

/**
 * Extended group response including paginated member list.
 *
 * Returned by the get group detail endpoint.
 * Extends the base response with members array and pagination info.
 */
export interface ContactGroupWithMembersResponse extends ContactGroupResponse {
  members: ContactGroupMember[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

/** Response shape for the list groups endpoint */
export interface ListContactGroupsResponse {
  groups: ContactGroupResponse[]
}

/**
 * Response for adding contacts to a group.
 *
 * Provides feedback on how many were actually added vs already in the group.
 * This helps the UI show accurate success messages.
 */
export interface AddContactsToGroupResponse {
  added: number
  alreadyInGroup: number // Contacts that were already members (not an error)
}

/** Response for removing contacts from a group */
export interface RemoveContactsFromGroupResponse {
  removed: number
}
