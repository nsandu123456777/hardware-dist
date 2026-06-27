/**
 * contact-group.service.ts - Contact Group Business Logic
 *
 * This service handles all business logic for contact groups.
 * It implements both static groups (manual membership) and smart groups
 * (dynamic membership based on filter criteria).
 *
 * Key Responsibilities:
 * - CRUD operations for contact groups
 * - Membership management (add/remove contacts)
 * - Smart group filter evaluation
 * - Group reordering
 * - CSV export
 *
 * Smart Groups:
 * Smart groups automatically compute membership based on filter criteria.
 * When you request members of a smart group, this service builds a Prisma
 * query from the filter criteria and fetches matching contacts dynamically.
 * This means membership is always up-to-date but requires computation.
 *
 * Automation Integration:
 * The service triggers group automations (on_group_enter, on_group_leave)
 * when contacts are added to or removed from static groups. These automations
 * can start sequences, add tags, or perform other automated actions.
 *
 * @module contact-group.service
 */

import type { FastifyRequest } from 'fastify'
import { Prisma } from '../../generated/prisma/client.js'
import type { ContactGroupType } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildAccessFilter } from '../../utils/dataAccess.js'
import { NotFoundError, ConflictError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import type {
  CreateContactGroupInput,
  UpdateContactGroupInput,
  ListContactGroupsQuery,
  GetContactGroupQuery,
  ContactGroupResponse,
  ContactGroupWithMembersResponse,
  ListContactGroupsResponse,
  AddContactsToGroupResponse,
  RemoveContactsFromGroupResponse,
  SmartGroupFilterCriteria,
  SmartGroupCondition,
} from './contact-group.schema.js'

// =============================================================================
// SMART GROUP FILTER QUERY BUILDER
// =============================================================================

/**
 * Build a Prisma where clause from smart group filter criteria.
 *
 * This function translates human-friendly filter conditions into
 * Prisma query syntax. It's the core of how smart groups work.
 *
 * Example input:
 * {
 *   logic: 'AND',
 *   conditions: [
 *     { field: 'lifecycleStage', operator: 'equals', value: 'customer' },
 *     { field: 'state', operator: 'equals', value: 'CA' }
 *   ]
 * }
 *
 * Example output:
 * {
 *   tenantId: 'xxx',
 *   deletedAt: null,
 *   AND: [
 *     { lifecycleStage: 'customer' },
 *     { state: 'CA' }
 *   ]
 * }
 *
 * Exported for use by group-automation.service.ts
 */
export function buildSmartGroupWhereClause(
  criteria: SmartGroupFilterCriteria,
  tenantId: string
): Prisma.ContactWhereInput {
  // Convert each condition to a Prisma where clause
  const conditions: Prisma.ContactWhereInput[] = criteria.conditions.map((condition) =>
    buildConditionWhereClause(condition)
  )

  // Combine conditions using AND or OR logic
  const logicClause = criteria.logic === 'AND' ? { AND: conditions } : { OR: conditions }

  // Always include tenant isolation and exclude deleted contacts
  return {
    tenantId,
    deletedAt: null,
    ...logicClause,
  }
}

/**
 * Build a Prisma where clause for a single filter condition.
 *
 * Maps filter operators to Prisma query operators:
 * - equals/notEquals → direct value or { not: value }
 * - greaterThan/lessThan → { gt/lt: value }
 * - contains/notContains → { contains: value, mode: 'insensitive' }
 * - isEmpty/isNotEmpty → null or empty string/array checks
 * - hasSome/hasAll/hasNone → array operators for tags field
 * - daysAgo/daysFromNow → relative date calculations
 */
function buildConditionWhereClause(condition: SmartGroupCondition): Prisma.ContactWhereInput {
  const { field, operator, value } = condition

  switch (operator) {
    // Equality operators
    case 'equals':
      return { [field]: value }

    case 'notEquals':
      return { [field]: { not: value } }

    // Numeric comparison operators (for leadScore)
    case 'greaterThan':
      return { [field]: { gt: value } }

    case 'lessThan':
      return { [field]: { lt: value } }

    case 'greaterThanOrEqual':
      return { [field]: { gte: value } }

    case 'lessThanOrEqual':
      return { [field]: { lte: value } }

    // String operators (for city, state, country, source)
    case 'contains':
      return { [field]: { contains: value as string, mode: 'insensitive' } }

    case 'notContains':
      return { NOT: { [field]: { contains: value as string, mode: 'insensitive' } } }

    // Null/Empty operators
    case 'isEmpty':
      // Handle both null and empty string/array
      if (field === 'tags') {
        return { [field]: { isEmpty: true } }
      }
      return { OR: [{ [field]: null }, { [field]: '' }] }

    case 'isNotEmpty':
      if (field === 'tags') {
        return { NOT: { [field]: { isEmpty: true } } }
      }
      return { NOT: { OR: [{ [field]: null }, { [field]: '' }] } }

    // Array operators (for tags)
    case 'hasSome':
      return { [field]: { hasSome: value as string[] } }

    case 'hasAll':
      return { [field]: { hasEvery: value as string[] } }

    case 'hasNone':
      return { NOT: { [field]: { hasSome: value as string[] } } }

    // Relative date operators (for createdAt, lastActivityAt)
    case 'daysAgo': {
      const daysAgo = value as number
      const targetDate = new Date()
      targetDate.setDate(targetDate.getDate() - daysAgo)
      targetDate.setHours(0, 0, 0, 0)
      return { [field]: { lte: targetDate } }
    }

    case 'daysFromNow': {
      const daysFromNow = value as number
      const targetDate = new Date()
      targetDate.setDate(targetDate.getDate() + daysFromNow)
      targetDate.setHours(23, 59, 59, 999)
      return { [field]: { gte: targetDate } }
    }

    default:
      // Fallback to equals for unknown operators (defensive programming)
      return { [field]: value }
  }
}

// =============================================================================
// RESPONSE TRANSFORMATION
// =============================================================================

/**
 * Transform a Prisma ContactGroup record to API response format.
 *
 * Handles:
 * - Type casting for filterCriteria (JSON → typed object)
 * - Optional member count inclusion
 * - Smart group member count override (calculated dynamically)
 */
function toContactGroupResponse(
  group: {
    id: string
    name: string
    description: string | null
    color: string
    order: number
    type: ContactGroupType
    filterCriteria: Prisma.JsonValue
    createdAt: Date
    updatedAt: Date
    _count?: { members: number }
  },
  options: { includeCount?: boolean; memberCount?: number } = {}
): ContactGroupResponse {
  const { includeCount = true, memberCount } = options
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    color: group.color,
    order: group.order,
    type: group.type,
    filterCriteria: group.filterCriteria as SmartGroupFilterCriteria | null,
    memberCount: includeCount ? (memberCount ?? group._count?.members ?? 0) : undefined,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
  }
}

// =============================================================================
// CONTACT GROUP SERVICE
// =============================================================================

/**
 * ContactGroupService - Business logic for contact groups
 *
 * Handles both static and smart groups:
 * - Static: Members stored in ContactGroupMember junction table
 * - Smart: Members computed dynamically from filter criteria
 *
 * All methods require authenticated request with tenant context.
 */
export class ContactGroupService {
  // ===========================================================================
  // LIST & DETAIL OPERATIONS
  // ===========================================================================

  /**
   * List all contact groups for a tenant.
   *
   * For static groups: Member count comes from the junction table (_count)
   * For smart groups: Member count is calculated by running the filter query
   *
   * Groups are returned in display order (for sidebar navigation).
   *
   * Note: Smart group counts can be expensive for complex filters, which is
   * why includeCount is optional.
   */
  async list(request: FastifyRequest, query: ListContactGroupsQuery): Promise<ListContactGroupsResponse> {
    const tenantId = request.tenant!.id
    const { includeCount = true } = query

    // Fetch all groups for tenant, optionally with member counts
    const groups = await prisma.contactGroup.findMany({
      where: {
        tenantId,
        deletedAt: null, // Exclude soft-deleted groups
      },
      include: includeCount ? { _count: { select: { members: true } } } : undefined,
      orderBy: { order: 'asc' }, // Respect user-defined ordering
    })

    // For smart groups, calculate member counts dynamically
    // This requires running the filter query for each smart group
    const groupResponses: ContactGroupResponse[] = []
    for (const group of groups) {
      if (group.type === 'smart' && group.filterCriteria && includeCount) {
        // Smart group: count contacts matching filter criteria
        const criteria = group.filterCriteria as SmartGroupFilterCriteria
        const whereClause = buildSmartGroupWhereClause(criteria, tenantId)
        const memberCount = await prisma.contact.count({ where: whereClause })
        groupResponses.push(toContactGroupResponse(group, { includeCount, memberCount }))
      } else {
        // Static group: use pre-computed count from junction table
        groupResponses.push(toContactGroupResponse(group, { includeCount }))
      }
    }

    return { groups: groupResponses }
  }

  /**
   * Get a single contact group by ID with paginated members.
   *
   * This method handles static and smart groups differently:
   *
   * Static Groups:
   * - Members are fetched from ContactGroupMember junction table
   * - Includes addedAt timestamp and who added them
   *
   * Smart Groups:
   * - Members are computed by running the filter criteria query
   * - No junction table involved - contacts just match the filter
   * - addedAt is approximated using contact's createdAt date
   *
   * Members are paginated to handle large groups efficiently.
   */
  async getById(
    request: FastifyRequest,
    id: string,
    query: GetContactGroupQuery
  ): Promise<ContactGroupWithMembersResponse> {
    const tenantId = request.tenant!.id
    const { page, limit } = query
    const skip = (page - 1) * limit // Calculate offset for pagination

    // First, get the group metadata
    const group = await prisma.contactGroup.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        _count: { select: { members: true } }, // For static groups
      },
    })

    if (!group) {
      throw new NotFoundError('Contact group', id)
    }

    // -------------------------------------------------------------------------
    // SMART GROUPS: Compute members dynamically from filter criteria
    // -------------------------------------------------------------------------
    if (group.type === 'smart' && group.filterCriteria) {
      // Build the Prisma query from filter criteria
      const criteria = group.filterCriteria as SmartGroupFilterCriteria
      const whereClause = buildSmartGroupWhereClause(criteria, tenantId)

      // Count total matching contacts for pagination info
      const totalMembers = await prisma.contact.count({ where: whereClause })
      const totalPages = Math.ceil(totalMembers / limit)

      // Fetch paginated contacts matching the filter criteria
      const contacts = await prisma.contact.findMany({
        where: whereClause,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          jobTitle: true,
          lifecycleStage: true,
          leadScore: true,
          tags: true,
          emailConsent: true,
          doNotEmail: true,
          totalRevenue: true,
          outstandingBalance: true,
          quoteValuePending: true,
          dealPipelineValue: true,
          activeSequencesCount: true,
          owner: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      })

      // Transform contacts to match the member response format expected by frontend
      // Smart groups don't have real membership records, so we synthesize them
      const members = contacts.map((contact) => ({
        id: `smart-${contact.id}`, // Virtual ID since there's no actual membership record
        contactId: contact.id,
        addedAt: contact.createdAt, // Use contact createdAt as proxy for "when added"
        addedBy: null, // No manual addition for smart groups (automatic)
        contact: {
          id: contact.id,
          firstName: contact.firstName,
          lastName: contact.lastName,
          email: contact.email,
          phone: contact.phone,
          jobTitle: contact.jobTitle,
          lifecycleStage: contact.lifecycleStage,
          leadScore: contact.leadScore,
          tags: contact.tags,
          emailConsent: contact.emailConsent,
          doNotEmail: contact.doNotEmail,
          totalRevenue: contact.totalRevenue,
          outstandingBalance: contact.outstandingBalance,
          quoteValuePending: contact.quoteValuePending,
          dealPipelineValue: contact.dealPipelineValue,
          activeSequencesCount: contact.activeSequencesCount,
          owner: contact.owner,
        },
      }))

      return {
        id: group.id,
        name: group.name,
        description: group.description,
        color: group.color,
        order: group.order,
        type: group.type,
        filterCriteria: criteria,
        memberCount: totalMembers,
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
        members,
        pagination: {
          page,
          limit,
          total: totalMembers,
          totalPages,
        },
      }
    }

    // -------------------------------------------------------------------------
    // STATIC GROUPS: Fetch members from junction table
    // -------------------------------------------------------------------------
    const members = await prisma.contactGroupMember.findMany({
      where: { groupId: id },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            jobTitle: true,
            lifecycleStage: true,
            leadScore: true,
            tags: true,
            emailConsent: true,
            doNotEmail: true,
            totalRevenue: true,
            outstandingBalance: true,
            quoteValuePending: true,
            dealPipelineValue: true,
            activeSequencesCount: true,
            owner: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
      orderBy: { addedAt: 'desc' }, // Most recently added first
      skip,
      take: limit,
    })

    // Use pre-computed count from the initial query
    const totalMembers = group._count.members
    const totalPages = Math.ceil(totalMembers / limit)

    // Return group with members and pagination info
    return {
      id: group.id,
      name: group.name,
      description: group.description,
      color: group.color,
      order: group.order,
      type: group.type,
      filterCriteria: null,
      memberCount: totalMembers,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt,
      members: members.map((m) => ({
        id: m.id,
        contactId: m.contactId,
        addedAt: m.addedAt,
        addedBy: m.addedBy,
        contact: {
          id: m.contact.id,
          firstName: m.contact.firstName,
          lastName: m.contact.lastName,
          email: m.contact.email,
          jobTitle: m.contact.jobTitle,
        },
      })),
      pagination: {
        page,
        limit,
        total: totalMembers,
        totalPages,
      },
    }
  }

  // ===========================================================================
  // CRUD OPERATIONS
  // ===========================================================================

  /**
   * Create a new contact group (static or smart).
   *
   * Validates:
   * - Name uniqueness within tenant
   * - Assigns next available order value (for sidebar positioning)
   *
   * For smart groups, calculates initial member count.
   */
  async create(request: FastifyRequest, data: CreateContactGroupInput): Promise<ContactGroupResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Check for duplicate name within tenant
    const existing = await prisma.contactGroup.findFirst({
      where: {
        tenantId,
        name: data.name,
        deletedAt: null,
      },
    })

    if (existing) {
      throw new ConflictError('A contact group with this name already exists')
    }

    // Assign next order value (places new group at end of list)
    const maxOrder = await prisma.contactGroup.aggregate({
      where: { tenantId, deletedAt: null },
      _max: { order: true },
    })
    const nextOrder = (maxOrder._max.order ?? -1) + 1 // Start at 0 if no groups exist

    // Create the group with all properties
    const group = await prisma.contactGroup.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description ?? null,
        color: data.color ?? '#6b7280', // Default gray color
        order: nextOrder,
        type: data.type ?? 'static', // Default to static group
        filterCriteria: data.filterCriteria
          ? (data.filterCriteria as Prisma.InputJsonValue) // Store as JSON
          : Prisma.JsonNull,
        createdBy: userId, // Track who created the group
      },
      include: { _count: { select: { members: true } } },
    })

    // For smart groups, calculate initial member count to return in response
    if (group.type === 'smart' && group.filterCriteria) {
      const criteria = group.filterCriteria as SmartGroupFilterCriteria
      const whereClause = buildSmartGroupWhereClause(criteria, tenantId)
      const memberCount = await prisma.contact.count({ where: whereClause })
      return toContactGroupResponse(group, { includeCount: true, memberCount })
    }

    return toContactGroupResponse(group)
  }

  /**
   * Update a contact group.
   *
   * Supports partial updates - only provided fields are changed.
   * Important: Cannot change group type (static ↔ smart) after creation.
   *
   * For smart groups, updating filterCriteria immediately changes
   * which contacts are considered members.
   */
  async update(request: FastifyRequest, id: string, data: UpdateContactGroupInput): Promise<ContactGroupResponse> {
    const tenantId = request.tenant!.id

    // Find the group
    const group = await prisma.contactGroup.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!group) {
      throw new NotFoundError('Contact group', id)
    }

    // Check for duplicate name if changing name
    if (data.name && data.name !== group.name) {
      const existing = await prisma.contactGroup.findFirst({
        where: {
          tenantId,
          name: data.name,
          deletedAt: null,
          id: { not: id },
        },
      })
      if (existing) {
        throw new ConflictError('A contact group with this name already exists')
      }
    }

    // Only allow filter criteria updates for smart groups (static groups can't have filters)
    const filterCriteriaUpdate =
      group.type === 'smart' && data.filterCriteria !== undefined
        ? {
            filterCriteria: data.filterCriteria ? (data.filterCriteria as Prisma.InputJsonValue) : Prisma.JsonNull,
          }
        : {}

    // Perform partial update - only set fields that were provided
    const updated = await prisma.contactGroup.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.color !== undefined && { color: data.color }),
        ...filterCriteriaUpdate, // Include filter criteria only for smart groups
      },
      include: { _count: { select: { members: true } } },
    })

    // For smart groups, recalculate member count with updated criteria
    if (updated.type === 'smart' && updated.filterCriteria) {
      const criteria = updated.filterCriteria as SmartGroupFilterCriteria
      const whereClause = buildSmartGroupWhereClause(criteria, tenantId)
      const memberCount = await prisma.contact.count({ where: whereClause })
      return toContactGroupResponse(updated, { includeCount: true, memberCount })
    }

    return toContactGroupResponse(updated)
  }

  /**
   * Soft delete a contact group.
   *
   * Sets deletedAt timestamp rather than physically deleting.
   * Group memberships remain in database but group won't appear in queries.
   * This preserves historical data for auditing purposes.
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    // Verify group exists and belongs to tenant
    const group = await prisma.contactGroup.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!group) {
      throw new NotFoundError('Contact group', id)
    }

    // Soft delete by setting timestamp
    await prisma.contactGroup.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  // ===========================================================================
  // ORDERING
  // ===========================================================================

  /**
   * Reorder contact groups.
   *
   * Updates the display order based on an array of group IDs.
   * The array index becomes the new order value.
   *
   * Used with drag-and-drop in the sidebar to let users organize groups.
   * All updates are done in a transaction for consistency.
   */
  async reorder(request: FastifyRequest, groupIds: string[]): Promise<ListContactGroupsResponse> {
    const tenantId = request.tenant!.id

    // Verify all provided group IDs exist and belong to this tenant
    const groups = await prisma.contactGroup.findMany({
      where: {
        id: { in: groupIds },
        tenantId,
        deletedAt: null,
      },
    })

    if (groups.length !== groupIds.length) {
      throw new NotFoundError('One or more contact groups', 'not found')
    }

    // Update order for each group using array index as new order value
    // Use transaction to ensure all updates succeed or all fail
    await prisma.$transaction(
      groupIds.map((id, index) =>
        prisma.contactGroup.update({
          where: { id },
          data: { order: index }, // Index 0 = first, 1 = second, etc.
        })
      )
    )

    // Return the updated list with new ordering
    return this.list(request, { includeCount: true })
  }

  // ===========================================================================
  // MEMBERSHIP MANAGEMENT
  // ===========================================================================

  /**
   * Add contacts to a static group.
   *
   * This operation:
   * 1. Validates the group exists and is a static group
   * 2. Validates all contact IDs belong to the tenant
   * 3. Filters out contacts already in the group (idempotent)
   * 4. Creates membership records for new contacts
   * 5. Triggers on_group_enter automations
   *
   * Note: Smart groups don't support manual membership - their members
   * are determined entirely by filter criteria.
   *
   * Returns counts to help UI show informative messages.
   */
  async addContacts(
    request: FastifyRequest,
    groupId: string,
    contactIds: string[]
  ): Promise<AddContactsToGroupResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Verify group exists and belongs to tenant
    const group = await prisma.contactGroup.findFirst({
      where: { id: groupId, tenantId, deletedAt: null },
    })

    if (!group) {
      throw new NotFoundError('Contact group', groupId)
    }

    // Reject attempt to manually add to smart groups
    if (group.type === 'smart') {
      throw new ConflictError(
        'Cannot manually add contacts to a smart group. Membership is determined by filter criteria.'
      )
    }

    // Verify all contacts exist and belong to this tenant
    // This filters out invalid IDs silently (no error for missing contacts)
    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: contactIds },
        tenantId,
        deletedAt: null,
      },
      select: { id: true },
    })

    const validContactIds = new Set(contacts.map((c) => c.id))

    // Check which valid contacts are already members
    const existingMembers = await prisma.contactGroupMember.findMany({
      where: {
        groupId,
        contactId: { in: Array.from(validContactIds) },
      },
      select: { contactId: true },
    })

    const existingContactIds = new Set(existingMembers.map((m) => m.contactId))

    // Only add contacts that aren't already members
    const newContactIds = Array.from(validContactIds).filter((id) => !existingContactIds.has(id))

    // Create membership records for new contacts
    if (newContactIds.length > 0) {
      await prisma.contactGroupMember.createMany({
        data: newContactIds.map((contactId) => ({
          groupId,
          contactId,
          addedBy: userId, // Track who added them
        })),
      })

      // Trigger on_group_enter automations (e.g., start sequences, add tags)
      // Wrapped in try/catch so automation failures don't break the main operation
      try {
        const { groupAutomationService } = await import('../group-automations/group-automation.service.js')
        await groupAutomationService.handleTrigger(tenantId, groupId, newContactIds, 'on_group_enter')
      } catch (error) {
        // Log error but don't fail - membership was still added
        logger.error({ groupId, contactIds: newContactIds, error }, 'Failed to trigger on_group_enter automations')
      }
    }

    // Return counts for UI feedback
    return {
      added: newContactIds.length,
      alreadyInGroup: existingContactIds.size,
    }
  }

  /**
   * Remove contacts from a static group.
   *
   * This operation:
   * 1. Validates the group exists and is a static group
   * 2. Records which contacts will actually be removed
   * 3. Deletes membership records
   * 4. Triggers on_group_leave automations
   *
   * Note: Smart groups don't support manual removal - to exclude a contact,
   * you need to modify the filter criteria so they don't match.
   */
  async removeContacts(
    request: FastifyRequest,
    groupId: string,
    contactIds: string[]
  ): Promise<RemoveContactsFromGroupResponse> {
    const tenantId = request.tenant!.id

    // Verify group exists and belongs to tenant
    const group = await prisma.contactGroup.findFirst({
      where: { id: groupId, tenantId, deletedAt: null },
    })

    if (!group) {
      throw new NotFoundError('Contact group', groupId)
    }

    // Reject attempt to manually remove from smart groups
    if (group.type === 'smart') {
      throw new ConflictError(
        'Cannot manually remove contacts from a smart group. Membership is determined by filter criteria.'
      )
    }

    // Get the actual members that will be removed (for automation triggers)
    // This handles cases where some contactIds aren't actually members
    const membersToRemove = await prisma.contactGroupMember.findMany({
      where: {
        groupId,
        contactId: { in: contactIds },
      },
      select: { contactId: true },
    })
    const removedContactIds = membersToRemove.map((m) => m.contactId)

    // Delete the membership records
    const result = await prisma.contactGroupMember.deleteMany({
      where: {
        groupId,
        contactId: { in: contactIds },
      },
    })

    // Trigger on_group_leave automations (e.g., stop sequences, remove tags)
    // Only if contacts were actually removed
    if (removedContactIds.length > 0) {
      try {
        const { groupAutomationService } = await import('../group-automations/group-automation.service.js')
        await groupAutomationService.handleTrigger(tenantId, groupId, removedContactIds, 'on_group_leave')
      } catch (error) {
        // Log error but don't fail - removal was still completed
        logger.error({ groupId, contactIds: removedContactIds, error }, 'Failed to trigger on_group_leave automations')
      }
    }

    return {
      removed: result.count, // Number of records actually deleted
    }
  }

  // ===========================================================================
  // CONTACT-SCOPED QUERIES
  // ===========================================================================

  /**
   * Get all groups that a specific contact belongs to.
   *
   * Note: This only returns static groups where the contact was manually added.
   * Smart group membership is not tracked in the junction table, so contacts
   * won't appear in smart groups via this method.
   *
   * TODO: Consider also checking smart groups by evaluating their filters.
   */
  async getGroupsForContact(request: FastifyRequest, contactId: string): Promise<ContactGroupResponse[]> {
    const tenantId = request.tenant!.id

    // Verify contact exists and belongs to tenant
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId, deletedAt: null },
    })

    if (!contact) {
      throw new NotFoundError('Contact', contactId)
    }

    // Get all group memberships for this contact
    const memberships = await prisma.contactGroupMember.findMany({
      where: { contactId },
      include: {
        group: {
          include: { _count: { select: { members: true } } },
        },
      },
    })

    // Filter out deleted groups and transform to response format
    return memberships.filter((m) => m.group.deletedAt === null).map((m) => toContactGroupResponse(m.group))
  }

  // ===========================================================================
  // EXPORT
  // ===========================================================================

  /**
   * Export all group members to CSV file.
   *
   * Generates a CSV with contact details suitable for:
   * - Mail merge tools
   * - Marketing platforms
   * - External email services
   * - Data backup/transfer
   *
   * Note: Currently only works for static groups. Smart groups would need
   * different handling since they don't have junction table records.
   */
  async exportMembers(
    request: FastifyRequest,
    groupId: string
  ): Promise<{ data: string; filename: string; contentType: string }> {
    const tenantId = request.tenant!.id

    // Verify group exists and belongs to tenant
    const group = await prisma.contactGroup.findFirst({
      where: { id: groupId, tenantId, deletedAt: null },
    })

    if (!group) {
      throw new NotFoundError('Contact group', groupId)
    }

    // Fetch all members with the contact data needed for export
    const members = await prisma.contactGroupMember.findMany({
      where: { groupId },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            mobile: true,
            jobTitle: true,
          },
        },
      },
      orderBy: { addedAt: 'desc' }, // Most recently added first
    })

    // Build CSV content manually (simple, no library dependency)
    const header = ['First Name', 'Last Name', 'Email', 'Phone', 'Mobile', 'Job Title', 'Added At']
    const rows = members.map((m) => [
      this.escapeCsvCell(m.contact.firstName),
      this.escapeCsvCell(m.contact.lastName),
      this.escapeCsvCell(m.contact.email || ''),
      this.escapeCsvCell(m.contact.phone || ''),
      this.escapeCsvCell(m.contact.mobile || ''),
      this.escapeCsvCell(m.contact.jobTitle || ''),
      m.addedAt.toISOString(), // ISO format for consistent parsing
    ])

    // Join header and rows into CSV string
    const csvContent = [header.join(','), ...rows.map((row) => row.join(','))].join('\n')

    // Sanitize group name for use in filename (remove special chars)
    const safeName = group.name.replace(/[^a-zA-Z0-9-_]/g, '_')

    return {
      data: csvContent,
      filename: `${safeName}_members.csv`,
      contentType: 'text/csv',
    }
  }

  /**
   * Escape a value for safe inclusion in a CSV cell.
   *
   * CSV escaping rules:
   * - If value contains comma, newline, or quote: wrap in quotes
   * - Double any quote characters inside the value
   */
  private escapeCsvCell(value: string): string {
    if (value.includes(',') || value.includes('\n') || value.includes('"')) {
      return `"${value.replace(/"/g, '""')}"`
    }
    return value
  }
}
