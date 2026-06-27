/**
 * Dynamic Group Service
 *
 * Business logic for filter-based dynamic groups (corporate-only feature):
 * - Group CRUD with filter rules
 * - Automatic membership computation based on filters
 * - Real-time messaging
 */

import { prisma } from '../../config/index.js'
import { Prisma } from '../../generated/prisma/client.js'
import { logger } from '../../utils/logger.js'
import { emitToUser } from '../../services/websocket.service.js'
import type { NotificationType } from '../../generated/prisma/client.js'
import {
  getFileUrls,
  parseStoredAttachments,
  attachSignedUrls,
  STORAGE_CONFIG,
} from '../../services/storage.service.js'

const EDIT_WINDOW_MINUTES = 15
const MAX_GROUPS_PER_TENANT = 50

// ============ Filter Types ============

interface FilterRule {
  field: string // 'role', 'branchId', 'department', 'position', 'isCorporate'
  operator: 'equals' | 'notEquals' | 'contains' | 'in' | 'notIn'
  value: string | string[] | boolean
}

interface FilterRules {
  rules: FilterRule[]
  logic?: 'AND' | 'OR'
}

interface CreateGroupInput {
  name: string
  description?: string
  filterRules: FilterRules
}

interface UpdateGroupInput {
  name?: string
  description?: string | null
  filterRules?: FilterRules
}

interface SendMessageInput {
  content: string
  attachments?: Array<{
    key: string
    name: string
    type: string
    size: number
    width?: number
    height?: number
    duration?: number
  }>
}

export class DynamicGroupService {
  // ============ Group CRUD ============

  /**
   * Create a new dynamic group (corporate only)
   */
  async createGroup(tenantId: string, creatorId: string, input: CreateGroupInput) {
    // Verify corporate user
    await this.verifyCorporateUser(tenantId, creatorId)

    // Check group limit
    const groupCount = await prisma.dynamicGroup.count({ where: { tenantId } })
    if (groupCount >= MAX_GROUPS_PER_TENANT) {
      throw new Error(`Dynamic group limit reached (${MAX_GROUPS_PER_TENANT})`)
    }

    // Validate name uniqueness
    const normalizedName = input.name.trim()
    const existing = await prisma.dynamicGroup.findUnique({
      where: { tenantId_name: { tenantId, name: normalizedName } },
    })
    if (existing) {
      throw new Error(`Dynamic group "${normalizedName}" already exists`)
    }

    // Create group
    const group = await prisma.dynamicGroup.create({
      data: {
        tenantId,
        name: normalizedName,
        description: input.description,
        filterRules: input.filterRules as any,
        createdBy: creatorId,
      },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Compute initial membership
    await this.syncGroupMembers(group.id, input.filterRules)

    // Get updated group with members
    const result = await this.getGroup(tenantId, creatorId, group.id)

    logger.info({ tenantId, groupId: group.id, name: group.name }, 'Dynamic group created')

    return result
  }

  /**
   * Get a single dynamic group
   */
  async getGroup(tenantId: string, userId: string, groupId: string) {
    const group = await prisma.dynamicGroup.findFirst({
      where: { id: groupId, tenantId },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        _count: { select: { messages: true, members: true } },
      },
    })

    if (!group) {
      throw new Error('Dynamic group not found')
    }

    // Check if user is a member or corporate
    const isMember = group.members.some((m) => m.userId === userId)
    const isCorporate = await this.isCorporateUser(tenantId, userId)

    if (!isMember && !isCorporate) {
      throw new Error('Access denied to this dynamic group')
    }

    return this.transformGroup(group)
  }

  /**
   * List all dynamic groups (for corporate users) or groups user is a member of
   */
  async listGroups(tenantId: string, userId: string) {
    const isCorporate = await this.isCorporateUser(tenantId, userId)

    const where: Prisma.DynamicGroupWhereInput = {
      tenantId,
    }

    // Non-corporate users only see groups they're members of
    if (!isCorporate) {
      where.members = { some: { userId } }
    }

    const groups = await prisma.dynamicGroup.findMany({
      where,
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          where: { deletedAt: null },
          include: {
            sender: {
              select: { id: true, firstName: true, lastName: true, avatar: true },
            },
          },
        },
        _count: { select: { messages: true, members: true } },
      },
      orderBy: { name: 'asc' },
    })

    // Calculate unread count for each group
    const groupsWithUnread = await Promise.all(
      groups.map(async (group) => {
        const membership = group.members.find((m) => m.userId === userId)
        let unreadCount = 0

        if (membership) {
          const whereClause: Prisma.DynamicGroupMessageWhereInput = {
            groupId: group.id,
            senderId: { not: userId },
            deletedAt: null,
          }

          if (membership.lastReadAt) {
            whereClause.createdAt = { gt: membership.lastReadAt }
          }

          unreadCount = await prisma.dynamicGroupMessage.count({ where: whereClause })
        }

        return {
          ...this.transformGroup(group),
          lastMessage: group.messages[0] ? this.transformMessage(group.messages[0], userId) : null,
          unreadCount,
        }
      })
    )

    return groupsWithUnread
  }

  /**
   * Update a dynamic group (corporate only)
   */
  async updateGroup(tenantId: string, userId: string, groupId: string, input: UpdateGroupInput) {
    await this.verifyCorporateUser(tenantId, userId)

    const group = await prisma.dynamicGroup.findFirst({
      where: { id: groupId, tenantId },
    })

    if (!group) {
      throw new Error('Dynamic group not found')
    }

    const updateData: Prisma.DynamicGroupUpdateInput = {}

    if (input.name !== undefined) {
      const normalizedName = input.name.trim()
      const existing = await prisma.dynamicGroup.findFirst({
        where: { tenantId, name: normalizedName, id: { not: groupId } },
      })
      if (existing) {
        throw new Error(`Dynamic group "${normalizedName}" already exists`)
      }
      updateData.name = normalizedName
    }

    if (input.description !== undefined) {
      updateData.description = input.description
    }

    if (input.filterRules !== undefined) {
      updateData.filterRules = input.filterRules as any
    }

    const updated = await prisma.dynamicGroup.update({
      where: { id: groupId },
      data: updateData,
    })

    // Re-sync members if filter rules changed
    if (input.filterRules) {
      await this.syncGroupMembers(groupId, input.filterRules)
    }

    logger.info({ groupId, updatedBy: userId }, 'Dynamic group updated')

    return this.getGroup(tenantId, userId, groupId)
  }

  /**
   * Delete a dynamic group (corporate only)
   */
  async deleteGroup(tenantId: string, userId: string, groupId: string) {
    await this.verifyCorporateUser(tenantId, userId)

    const group = await prisma.dynamicGroup.findFirst({
      where: { id: groupId, tenantId },
      include: { members: { select: { userId: true } } },
    })

    if (!group) {
      throw new Error('Dynamic group not found')
    }

    // Notify members before deletion
    for (const member of group.members) {
      emitToUser(member.userId, 'dynamic_group_deleted', { groupId })
    }

    await prisma.dynamicGroup.delete({ where: { id: groupId } })

    logger.info({ tenantId, groupId, deletedBy: userId }, 'Dynamic group deleted')
  }

  /**
   * Manually trigger membership sync for a group
   */
  async syncMembers(tenantId: string, userId: string, groupId: string) {
    await this.verifyCorporateUser(tenantId, userId)

    const group = await prisma.dynamicGroup.findFirst({
      where: { id: groupId, tenantId },
    })

    if (!group) {
      throw new Error('Dynamic group not found')
    }

    const filterRules = group.filterRules as unknown as FilterRules
    await this.syncGroupMembers(groupId, filterRules)

    return this.getGroup(tenantId, userId, groupId)
  }

  /**
   * Preview filter results without creating group
   */
  async previewFilter(tenantId: string, userId: string, filterRules: FilterRules) {
    await this.verifyCorporateUser(tenantId, userId)

    const matchedUserIds = await this.computeMatchingUsers(tenantId, filterRules)

    // Get user details
    const users = await prisma.user.findMany({
      where: { id: { in: matchedUserIds } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        avatar: true,
      },
    })

    return {
      matchedUsers: users.map((u) => ({
        id: u.id,
        name: `${u.firstName} ${u.lastName}`.trim(),
        email: u.email,
        avatarUrl: u.avatar,
      })),
      totalCount: users.length,
    }
  }

  // ============ Messages ============

  /**
   * Send a message to a dynamic group
   */
  async sendMessage(tenantId: string, senderId: string, groupId: string, input: SendMessageInput) {
    // Verify membership
    const membership = await prisma.dynamicGroupMember.findFirst({
      where: {
        groupId,
        userId: senderId,
        group: { tenantId },
      },
    })

    if (!membership) {
      // Check if corporate user
      const isCorporate = await this.isCorporateUser(tenantId, senderId)
      if (!isCorporate) {
        throw new Error('Not a member of this group')
      }
    }

    // Transform attachments
    const storedAttachments = input.attachments?.map((att) => ({
      key: att.key,
      name: att.name,
      contentType: att.type,
      size: att.size,
      width: att.width,
      height: att.height,
      duration: att.duration,
    }))

    const message = await prisma.dynamicGroupMessage.create({
      data: {
        groupId,
        senderId,
        content: input.content,
        attachments: storedAttachments || Prisma.DbNull,
      },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    })

    // Generate signed URLs
    let urlMap = new Map<string, string>()
    let expiresAt: Date | undefined
    if (input.attachments && input.attachments.length > 0) {
      const keys = input.attachments.map((a) => a.key)
      urlMap = await getFileUrls(keys)
      expiresAt = new Date(Date.now() + STORAGE_CONFIG.SIGNED_URL_TTL * 1000)
    }

    const result = this.transformMessage(message, senderId, urlMap, expiresAt)

    // Get all members to notify
    const members = await prisma.dynamicGroupMember.findMany({
      where: { groupId },
      select: { userId: true },
    })

    // Emit to all members
    for (const member of members) {
      emitToUser(member.userId, 'dynamic_group_message', {
        groupId,
        message: result,
      })
    }

    logger.debug({ groupId, messageId: message.id }, 'Dynamic group message sent')
    return result
  }

  /**
   * Get messages for a dynamic group
   */
  async getMessages(
    tenantId: string,
    userId: string,
    groupId: string,
    options: { limit?: number; before?: string } = {}
  ) {
    // Verify access
    await this.getGroup(tenantId, userId, groupId)

    const { limit = 50, before } = options

    const messages = await prisma.dynamicGroupMessage.findMany({
      where: {
        groupId,
        deletedAt: null,
        ...(before && { createdAt: { lt: new Date(before) } }),
      },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // Batch generate signed URLs
    const allKeys: string[] = []
    for (const message of messages) {
      const attachments = parseStoredAttachments(message.attachments)
      allKeys.push(...attachments.map((a) => a.key))
    }

    const urlMap = await getFileUrls(allKeys)
    const expiresAt = new Date(Date.now() + STORAGE_CONFIG.SIGNED_URL_TTL * 1000)

    return messages.reverse().map((m) => this.transformMessage(m, userId, urlMap, expiresAt))
  }

  /**
   * Mark group as read
   */
  async markAsRead(tenantId: string, userId: string, groupId: string) {
    const membership = await prisma.dynamicGroupMember.findFirst({
      where: {
        groupId,
        userId,
        group: { tenantId },
      },
    })

    if (!membership) {
      throw new Error('Not a member of this group')
    }

    await prisma.dynamicGroupMember.update({
      where: { groupId_userId: { groupId, userId } },
      data: { lastReadAt: new Date() },
    })

    logger.debug({ groupId, userId }, 'Dynamic group marked as read')
  }

  /**
   * Delete a message
   */
  async deleteMessage(tenantId: string, userId: string, messageId: string) {
    const message = await prisma.dynamicGroupMessage.findUnique({
      where: { id: messageId },
      include: { group: true },
    })

    if (!message || message.group.tenantId !== tenantId) {
      throw new Error('Message not found')
    }

    // Only sender or corporate users can delete
    if (message.senderId !== userId) {
      const isCorporate = await this.isCorporateUser(tenantId, userId)
      if (!isCorporate) {
        throw new Error('Cannot delete this message')
      }
    }

    await prisma.dynamicGroupMessage.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
    })

    // Notify members
    const members = await prisma.dynamicGroupMember.findMany({
      where: { groupId: message.groupId },
      select: { userId: true },
    })

    for (const member of members) {
      emitToUser(member.userId, 'dynamic_group_message_deleted', {
        groupId: message.groupId,
        messageId,
      })
    }

    logger.info({ messageId, deletedBy: userId }, 'Dynamic group message deleted')
  }

  // ============ Membership Sync ============

  /**
   * Sync group members based on filter rules
   */
  private async syncGroupMembers(groupId: string, filterRules: FilterRules) {
    const group = await prisma.dynamicGroup.findUnique({
      where: { id: groupId },
      include: { members: { select: { userId: true } } },
    })

    if (!group) return

    const matchedUserIds = await this.computeMatchingUsers(group.tenantId, filterRules)
    const currentMemberIds = new Set(group.members.map((m) => m.userId))

    // Users to add
    const toAdd = matchedUserIds.filter((id) => !currentMemberIds.has(id))
    // Users to remove
    const toRemove = Array.from(currentMemberIds).filter((id) => !matchedUserIds.includes(id))

    // Add new members
    if (toAdd.length > 0) {
      await prisma.dynamicGroupMember.createMany({
        data: toAdd.map((userId) => ({ groupId, userId })),
        skipDuplicates: true,
      })

      // Notify new members
      for (const userId of toAdd) {
        emitToUser(userId, 'dynamic_group_added', {
          groupId,
          groupName: group.name,
        })
      }
    }

    // Remove members
    if (toRemove.length > 0) {
      await prisma.dynamicGroupMember.deleteMany({
        where: {
          groupId,
          userId: { in: toRemove },
        },
      })

      // Notify removed members
      for (const userId of toRemove) {
        emitToUser(userId, 'dynamic_group_removed', { groupId })
      }
    }

    logger.info({ groupId, added: toAdd.length, removed: toRemove.length }, 'Dynamic group membership synced')
  }

  /**
   * Compute matching users based on filter rules
   */
  private async computeMatchingUsers(tenantId: string, filterRules: FilterRules): Promise<string[]> {
    const { rules, logic = 'AND' } = filterRules

    // Build Prisma where conditions for each rule
    const conditions: Prisma.TenantUserWhereInput[] = []

    for (const rule of rules) {
      const condition = await this.buildFilterCondition(tenantId, rule)
      if (condition) {
        conditions.push(condition)
      }
    }

    if (conditions.length === 0) {
      return []
    }

    // Combine conditions with AND or OR logic
    const whereClause: Prisma.TenantUserWhereInput = {
      tenantId,
      ...(logic === 'AND' ? { AND: conditions } : { OR: conditions }),
    }

    const tenantUsers = await prisma.tenantUser.findMany({
      where: whereClause,
      select: { userId: true },
    })

    return tenantUsers.map((tu) => tu.userId)
  }

  /**
   * Build a single filter condition
   */
  private async buildFilterCondition(tenantId: string, rule: FilterRule): Promise<Prisma.TenantUserWhereInput | null> {
    const { field, operator, value } = rule

    switch (field) {
      case 'isCorporate': {
        // Handle both boolean and string values for compatibility
        const boolValue = value === true || value === 'true'
        return {
          isCorporate: operator === 'equals' ? boolValue : !boolValue,
        }
      }

      case 'roleId':
        // Filter by role ID (UUID)
        if (operator === 'equals') {
          return { roleId: value as string }
        } else if (operator === 'notEquals') {
          return { roleId: { not: value as string } }
        } else if (operator === 'in') {
          return { roleId: { in: value as string[] } }
        } else if (operator === 'notIn') {
          return { roleId: { notIn: value as string[] } }
        }
        return null

      case 'role':
        // Filter by role name (legacy/string matching)
        return {
          role: {
            name: this.buildStringCondition(operator, value as string | string[]),
          },
        }

      case 'branchId': {
        // Filter by branch assignment
        const branchUserIds = await this.getUsersByBranch(tenantId, operator, value as string | string[])
        return {
          userId: { in: branchUserIds },
        }
      }

      case 'position': {
        // Filter by position code (legacy text-based)
        const positionUserIds = await this.getUsersByPosition(tenantId, operator, value as string | string[])
        return {
          userId: { in: positionUserIds },
        }
      }

      case 'positionId': {
        // Filter by position ID (dropdown-based)
        const positionIdUserIds = await this.getUsersByPositionId(tenantId, operator, value as string | string[])
        return {
          userId: { in: positionIdUserIds },
        }
      }

      case 'department': {
        // Filter by department code (legacy text-based)
        const deptUserIds = await this.getUsersByDepartment(tenantId, operator, value as string | string[])
        return {
          userId: { in: deptUserIds },
        }
      }

      case 'departmentId': {
        // Filter by department ID (dropdown-based)
        const deptIdUserIds = await this.getUsersByDepartmentId(tenantId, operator, value as string | string[])
        return {
          userId: { in: deptIdUserIds },
        }
      }

      default:
        logger.warn({ field }, 'Unknown filter field')
        return null
    }
  }

  /**
   * Build string comparison condition
   */
  private buildStringCondition(operator: FilterRule['operator'], value: string | string[]): Prisma.StringFilter {
    switch (operator) {
      case 'equals':
        return { equals: value as string, mode: 'insensitive' }
      case 'notEquals':
        return { not: value as string, mode: 'insensitive' }
      case 'contains':
        return { contains: value as string, mode: 'insensitive' }
      case 'in':
        return { in: value as string[], mode: 'insensitive' }
      case 'notIn':
        return { notIn: value as string[], mode: 'insensitive' }
      default:
        return { equals: value as string }
    }
  }

  /**
   * Get user IDs filtered by branch
   */
  private async getUsersByBranch(
    tenantId: string,
    operator: FilterRule['operator'],
    value: string | string[]
  ): Promise<string[]> {
    let whereClause: Prisma.BranchStaffWhereInput

    if (operator === 'equals') {
      whereClause = { branchId: value as string, endDate: null }
    } else if (operator === 'in') {
      whereClause = { branchId: { in: value as string[] }, endDate: null }
    } else if (operator === 'notIn') {
      whereClause = { branchId: { notIn: value as string[] }, endDate: null }
    } else {
      return []
    }

    const branchStaff = await prisma.branchStaff.findMany({
      where: {
        ...whereClause,
        branch: { tenantId },
      },
      select: { userId: true },
    })

    return [...new Set(branchStaff.map((bs) => bs.userId))]
  }

  /**
   * Get user IDs filtered by position
   */
  private async getUsersByPosition(
    tenantId: string,
    operator: FilterRule['operator'],
    value: string | string[]
  ): Promise<string[]> {
    let whereClause: Prisma.BranchStaffWhereInput

    if (operator === 'equals') {
      whereClause = { position: { code: value as string }, endDate: null }
    } else if (operator === 'in') {
      whereClause = { position: { code: { in: value as string[] } }, endDate: null }
    } else {
      return []
    }

    const branchStaff = await prisma.branchStaff.findMany({
      where: {
        ...whereClause,
        branch: { tenantId },
      },
      select: { userId: true },
    })

    return [...new Set(branchStaff.map((bs) => bs.userId))]
  }

  /**
   * Get user IDs filtered by department
   */
  private async getUsersByDepartment(
    tenantId: string,
    operator: FilterRule['operator'],
    value: string | string[]
  ): Promise<string[]> {
    let whereClause: Prisma.BranchStaffWhereInput

    if (operator === 'equals') {
      whereClause = { position: { department: { code: value as string } }, endDate: null }
    } else if (operator === 'in') {
      whereClause = {
        position: { department: { code: { in: value as string[] } } },
        endDate: null,
      }
    } else {
      return []
    }

    const branchStaff = await prisma.branchStaff.findMany({
      where: {
        ...whereClause,
        branch: { tenantId },
      },
      select: { userId: true },
    })

    return [...new Set(branchStaff.map((bs) => bs.userId))]
  }

  /**
   * Get user IDs filtered by position ID (UUID)
   */
  private async getUsersByPositionId(
    tenantId: string,
    operator: FilterRule['operator'],
    value: string | string[]
  ): Promise<string[]> {
    let whereClause: Prisma.BranchStaffWhereInput

    if (operator === 'equals') {
      whereClause = { positionId: value as string, endDate: null }
    } else if (operator === 'notEquals') {
      whereClause = { positionId: { not: value as string }, endDate: null }
    } else if (operator === 'in') {
      whereClause = { positionId: { in: value as string[] }, endDate: null }
    } else if (operator === 'notIn') {
      whereClause = { positionId: { notIn: value as string[] }, endDate: null }
    } else {
      return []
    }

    const branchStaff = await prisma.branchStaff.findMany({
      where: {
        ...whereClause,
        branch: { tenantId },
      },
      select: { userId: true },
    })

    return [...new Set(branchStaff.map((bs) => bs.userId))]
  }

  /**
   * Get user IDs filtered by department ID (UUID)
   */
  private async getUsersByDepartmentId(
    tenantId: string,
    operator: FilterRule['operator'],
    value: string | string[]
  ): Promise<string[]> {
    let whereClause: Prisma.BranchStaffWhereInput

    if (operator === 'equals') {
      whereClause = { position: { departmentId: value as string }, endDate: null }
    } else if (operator === 'notEquals') {
      whereClause = { position: { departmentId: { not: value as string } }, endDate: null }
    } else if (operator === 'in') {
      whereClause = { position: { departmentId: { in: value as string[] } }, endDate: null }
    } else if (operator === 'notIn') {
      whereClause = { position: { departmentId: { notIn: value as string[] } }, endDate: null }
    } else {
      return []
    }

    const branchStaff = await prisma.branchStaff.findMany({
      where: {
        ...whereClause,
        branch: { tenantId },
      },
      select: { userId: true },
    })

    return [...new Set(branchStaff.map((bs) => bs.userId))]
  }

  // ============ Permission Helpers ============

  /**
   * Verify user is corporate
   */
  private async verifyCorporateUser(tenantId: string, userId: string) {
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { tenantId, userId },
      select: { isCorporate: true },
    })

    if (!tenantUser?.isCorporate) {
      throw new Error('This feature is only available to corporate users')
    }
  }

  /**
   * Check if user is corporate
   */
  private async isCorporateUser(tenantId: string, userId: string): Promise<boolean> {
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { tenantId, userId },
      select: { isCorporate: true },
    })

    return tenantUser?.isCorporate ?? false
  }

  // ============ Transform Helpers ============

  private transformGroup(group: any) {
    return {
      id: group.id,
      tenantId: group.tenantId,
      name: group.name,
      description: group.description,
      filterRules: group.filterRules,
      createdBy: group.createdBy,
      createdAt: group.createdAt.toISOString(),
      updatedAt: group.updatedAt.toISOString(),
      creator: group.creator
        ? {
            id: group.creator.id,
            name: `${group.creator.firstName} ${group.creator.lastName}`.trim(),
            email: group.creator.email,
          }
        : undefined,
      members: group.members?.map((m: any) => ({
        id: m.id,
        groupId: m.groupId,
        userId: m.userId,
        addedAt: m.addedAt.toISOString(),
        lastReadAt: m.lastReadAt?.toISOString() || null,
        user: m.user
          ? {
              id: m.user.id,
              name: `${m.user.firstName} ${m.user.lastName}`.trim(),
              email: m.user.email,
              avatarUrl: m.user.avatar,
            }
          : undefined,
      })),
      memberCount: group._count?.members,
      _count: group._count,
    }
  }

  private canEditMessage(
    message: { senderId: string; createdAt: Date; deletedAt: Date | null },
    userId: string
  ): boolean {
    if (message.senderId !== userId) return false
    if (message.deletedAt) return false

    const now = new Date()
    const diffMinutes = (now.getTime() - message.createdAt.getTime()) / (1000 * 60)
    return diffMinutes <= EDIT_WINDOW_MINUTES
  }

  private transformMessage(message: any, currentUserId?: string, urlMap?: Map<string, string>, expiresAt?: Date) {
    const canEdit = currentUserId ? this.canEditMessage(message, currentUserId) : false

    const storedAttachments = parseStoredAttachments(message.attachments)
    const attachmentsWithUrls =
      urlMap && storedAttachments.length > 0 ? attachSignedUrls(storedAttachments, urlMap, expiresAt) : null

    return {
      id: message.id,
      groupId: message.groupId,
      senderId: message.senderId,
      content: message.content,
      attachments: attachmentsWithUrls,
      createdAt: message.createdAt.toISOString(),
      updatedAt: message.updatedAt.toISOString(),
      editedAt: message.editedAt?.toISOString() || null,
      deletedAt: message.deletedAt?.toISOString() || null,
      canEdit,
      sender: message.sender
        ? {
            id: message.sender.id,
            name: `${message.sender.firstName} ${message.sender.lastName}`.trim(),
            avatarUrl: message.sender.avatar,
          }
        : undefined,
    }
  }
}

export const dynamicGroupService = new DynamicGroupService()
