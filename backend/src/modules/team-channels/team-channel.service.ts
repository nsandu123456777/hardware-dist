/**
 * Team Channel Service
 *
 * Business logic for Slack-style internal team channels:
 * - Channel CRUD with owner/admin/member roles
 * - Membership management with limits
 * - Real-time messaging with WebSocket
 * - Auto-create #general on first channel
 */

import { prisma } from '../../config/index.js'
import { Prisma } from '../../generated/prisma/client.js'
import { logger } from '../../utils/logger.js'
import { emitToChannel, emitToUser } from '../../services/websocket.service.js'
import type { TeamChannelRole, ChannelNotificationPref, NotificationType } from '../../generated/prisma/client.js'
import {
  getFileUrls,
  parseStoredAttachments,
  attachSignedUrls,
  STORAGE_CONFIG,
  type StoredAttachment,
  type AttachmentWithUrl,
} from '../../services/storage.service.js'

const MAX_CHANNELS_PER_TENANT = 25
const MAX_MEMBERS_PER_CHANNEL = 50
const EDIT_WINDOW_MINUTES = 15

type TeamChannelTypeEnum = 'public' | 'private' | 'branch' | 'dynamic'

interface CreateChannelInput {
  name: string
  description?: string
  isPrivate?: boolean
  channelType?: TeamChannelTypeEnum
  branchId?: string // For branch channels
  filterRules?: Record<string, unknown> // For dynamic channels
  initialMemberIds?: string[]
}

interface UpdateChannelInput {
  name?: string
  description?: string | null
}

interface SendMessageInput {
  content: string
  attachments?: Array<{
    key: string // Storage key
    name: string
    type: string
    size: number
    width?: number
    height?: number
    duration?: number
  }>
}

export class TeamChannelService {
  // ============ Channel CRUD ============

  async createChannel(tenantId: string, ownerId: string, input: CreateChannelInput) {
    // Check channel limit
    const channelCount = await prisma.teamChannel.count({ where: { tenantId } })
    if (channelCount >= MAX_CHANNELS_PER_TENANT) {
      throw new Error(`Channel limit reached (${MAX_CHANNELS_PER_TENANT})`)
    }

    // Normalize name
    const normalizedName = input.name.toLowerCase().trim().replace(/\s+/g, '-')

    // Determine channel type and isPrivate
    const channelType = input.channelType || (input.isPrivate ? 'private' : 'public')
    const isPrivate = channelType === 'private' || channelType === 'branch'

    // Auto-create #general if this is first channel and not creating general
    if (channelCount === 0 && normalizedName !== 'general' && channelType !== 'branch') {
      await this.ensureGeneralChannel(tenantId, ownerId)
    }

    // Validate name uniqueness
    const existing = await prisma.teamChannel.findUnique({
      where: { tenantId_name: { tenantId, name: normalizedName } },
    })
    if (existing) {
      throw new Error(`Channel "${normalizedName}" already exists`)
    }

    // For branch channels, validate branch exists and no channel exists for it
    if (channelType === 'branch') {
      if (!input.branchId) {
        throw new Error('Branch ID is required for branch channels')
      }
      const branch = await prisma.branch.findFirst({
        where: { id: input.branchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new Error('Branch not found')
      }
      const existingBranchChannel = await prisma.teamChannel.findFirst({
        where: { branchId: input.branchId },
      })
      if (existingBranchChannel) {
        throw new Error('A channel already exists for this branch')
      }
    }

    // Build member data - owner always first
    const memberData: Array<{ userId: string; role: TeamChannelRole }> = [{ userId: ownerId, role: 'owner' }]

    // For branch channels, auto-add all branch staff
    if (channelType === 'branch' && input.branchId) {
      const branchStaff = await prisma.branchStaff.findMany({
        where: { branchId: input.branchId, endDate: null },
        select: { userId: true },
      })
      for (const staff of branchStaff) {
        if (staff.userId !== ownerId) {
          memberData.push({ userId: staff.userId, role: 'member' })
        }
      }
      // Also add corporate users
      const corporateUsers = await prisma.tenantUser.findMany({
        where: { tenantId, isCorporate: true },
        select: { userId: true },
      })
      for (const corp of corporateUsers) {
        if (!memberData.some((m) => m.userId === corp.userId)) {
          memberData.push({ userId: corp.userId, role: 'member' })
        }
      }
    } else if (input.initialMemberIds) {
      // Add initial members (excluding owner, limit to max)
      const uniqueMembers = [...new Set(input.initialMemberIds)].filter((id) => id !== ownerId)
      const membersToAdd = uniqueMembers.slice(0, MAX_MEMBERS_PER_CHANNEL - 1)
      for (const userId of membersToAdd) {
        memberData.push({ userId, role: 'member' })
      }
    }

    // Create channel with owner as member
    const channel = await prisma.teamChannel.create({
      data: {
        tenantId,
        name: normalizedName,
        description: input.description,
        isPrivate,
        channelType: channelType as any,
        branchId: channelType === 'branch' ? input.branchId : null,
        filterRules:
          channelType === 'dynamic' && input.filterRules ? (input.filterRules as Prisma.InputJsonValue) : undefined,
        ownerId,
        members: {
          create: memberData,
        },
      },
      include: {
        members: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
          },
        },
        owner: { select: { id: true, firstName: true, lastName: true, email: true } },
        branch: channelType === 'branch' ? { select: { id: true, name: true, code: true } } : false,
      },
    })

    // Transform for response
    const result = this.transformChannel(channel)

    logger.info({ tenantId, channelId: channel.id, name: channel.name, channelType }, 'Team channel created')
    return result
  }

  async getChannel(tenantId: string, userId: string, channelId: string) {
    const channel = await prisma.teamChannel.findFirst({
      where: { id: channelId, tenantId },
      include: {
        members: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
          },
        },
        owner: { select: { id: true, firstName: true, lastName: true, email: true } },
        branch: { select: { id: true, name: true, code: true } },
        _count: { select: { messages: true, members: true } },
      },
    })

    if (!channel) throw new Error('Channel not found')

    // Check access for private/branch channels
    if (channel.isPrivate || channel.channelType === 'branch') {
      const isMember = channel.members.some((m) => m.userId === userId)
      // Corporate users can access all branch channels
      const isCorporate = await this.isCorporateUser(tenantId, userId)
      if (!isMember && !isCorporate) {
        throw new Error('Access denied to this channel')
      }
    }

    return this.transformChannel(channel)
  }

  /**
   * Check if user is a corporate user
   */
  private async isCorporateUser(tenantId: string, userId: string): Promise<boolean> {
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { tenantId, userId },
      select: { isCorporate: true },
    })
    return tenantUser?.isCorporate ?? false
  }

  /**
   * Create a branch channel automatically when a branch is created.
   * This should be called from the branch service after creating a branch.
   */
  async createBranchChannel(tenantId: string, branchId: string, creatorId: string) {
    // Get branch details
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
      select: { name: true, code: true },
    })

    if (!branch) {
      logger.warn({ tenantId, branchId }, 'Cannot create branch channel: branch not found')
      return null
    }

    // Check if channel already exists for this branch
    const existingChannel = await prisma.teamChannel.findFirst({
      where: { branchId },
    })

    if (existingChannel) {
      logger.debug({ branchId, channelId: existingChannel.id }, 'Branch channel already exists')
      return existingChannel
    }

    try {
      // Create the branch channel
      const channel = await this.createChannel(tenantId, creatorId, {
        name: `branch-${branch.code.toLowerCase()}`,
        description: `Channel for ${branch.name} branch`,
        channelType: 'branch',
        branchId,
      })

      logger.info({ tenantId, branchId, channelId: channel.id }, 'Auto-created branch channel')

      return channel
    } catch (error) {
      logger.error({ tenantId, branchId, error }, 'Failed to auto-create branch channel')
      return null
    }
  }

  /**
   * Sync branch channel membership when staff is added/removed from a branch.
   * Call this from the branch-staff service.
   */
  async syncBranchChannelMembership(branchId: string, userId: string, action: 'add' | 'remove') {
    const channel = await prisma.teamChannel.findFirst({
      where: { branchId, channelType: 'branch' },
    })

    if (!channel) {
      logger.debug({ branchId }, 'No branch channel found for membership sync')
      return
    }

    if (action === 'add') {
      // Check if already a member
      const existingMember = await prisma.teamChannelMember.findUnique({
        where: { channelId_userId: { channelId: channel.id, userId } },
      })

      if (!existingMember) {
        await prisma.teamChannelMember.create({
          data: {
            channelId: channel.id,
            userId,
            role: 'member',
          },
        })
        emitToUser(userId, 'channel_member_added', { channelId: channel.id, channelName: channel.name })
        logger.debug({ channelId: channel.id, userId }, 'Added user to branch channel')
      }
    } else {
      // Remove member (only if they're not the owner)
      const member = await prisma.teamChannelMember.findUnique({
        where: { channelId_userId: { channelId: channel.id, userId } },
      })

      if (member && member.role !== 'owner') {
        await prisma.teamChannelMember.delete({
          where: { channelId_userId: { channelId: channel.id, userId } },
        })
        emitToUser(userId, 'channel_member_removed', { channelId: channel.id })
        logger.debug({ channelId: channel.id, userId }, 'Removed user from branch channel')
      }
    }
  }

  async listChannels(tenantId: string, userId: string) {
    // Check if user is corporate
    const isCorporate = await this.isCorporateUser(tenantId, userId)

    // Get all public channels + private/branch channels user is member of
    // Corporate users can see all branch channels
    const channels = await prisma.teamChannel.findMany({
      where: {
        tenantId,
        OR: [
          { channelType: 'public' },
          { members: { some: { userId } } },
          // Corporate users see all branch channels
          ...(isCorporate ? [{ channelType: 'branch' as const }] : []),
        ],
      },
      include: {
        members: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, avatar: true } },
          },
        },
        owner: { select: { id: true, firstName: true, lastName: true, email: true } },
        branch: { select: { id: true, name: true, code: true } },
        _count: { select: { messages: true, members: true } },
      },
      orderBy: [
        // Sort by channel type: general first, then public, then branch, then private
        { channelType: 'asc' },
        { name: 'asc' },
      ],
    })

    // Calculate unread count for each channel
    const channelsWithUnread = await Promise.all(
      channels.map(async (channel) => {
        // Find current user's membership
        const membership = channel.members.find((m) => m.userId === userId)

        let unreadCount = 0
        if (membership) {
          // Count messages after lastReadAt (or all if never read)
          const whereClause: any = {
            channelId: channel.id,
            senderId: { not: userId }, // Don't count own messages
            deletedAt: null,
          }

          if (membership.lastReadAt) {
            whereClause.createdAt = { gt: membership.lastReadAt }
          }

          unreadCount = await prisma.teamChannelMessage.count({ where: whereClause })
        }

        return {
          ...this.transformChannel(channel),
          unreadCount,
        }
      })
    )

    return channelsWithUnread
  }

  async updateChannel(tenantId: string, userId: string, channelId: string, input: UpdateChannelInput) {
    const channel = await this.getChannelWithPermission(tenantId, userId, channelId, ['owner', 'admin'])

    const updateData: Record<string, unknown> = {}

    // Validate name uniqueness if changing
    if (input.name !== undefined && input.name !== channel.name) {
      const normalizedName = input.name.toLowerCase().trim().replace(/\s+/g, '-')
      const existing = await prisma.teamChannel.findFirst({
        where: { tenantId, name: normalizedName, id: { not: channelId } },
      })
      if (existing) throw new Error(`Channel "${normalizedName}" already exists`)
      updateData.name = normalizedName
    }

    if (input.description !== undefined) {
      updateData.description = input.description
    }

    const updated = await prisma.teamChannel.update({
      where: { id: channelId },
      data: updateData,
      include: {
        members: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, avatar: true } },
          },
        },
        owner: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })

    const result = this.transformChannel(updated)

    // Emit update event
    emitToChannel(channelId, 'channel_updated', { channelId, channel: result })

    logger.info({ channelId, updatedBy: userId }, 'Team channel updated')
    return result
  }

  async deleteChannel(tenantId: string, userId: string, channelId: string) {
    await this.getChannelWithPermission(tenantId, userId, channelId, ['owner'])

    // Emit delete event before deletion
    emitToChannel(channelId, 'channel_deleted', { channelId })

    await prisma.teamChannel.delete({ where: { id: channelId } })
    logger.info({ tenantId, channelId, deletedBy: userId }, 'Team channel deleted')
  }

  // ============ Membership ============

  async addMembers(tenantId: string, actorId: string, channelId: string, userIds: string[]) {
    const channel = await this.getChannelWithPermission(tenantId, actorId, channelId, ['owner', 'admin'])

    // Check member limit
    const currentCount = channel.members.length
    if (currentCount + userIds.length > MAX_MEMBERS_PER_CHANNEL) {
      throw new Error(`Member limit reached (${MAX_MEMBERS_PER_CHANNEL})`)
    }

    // Validate users exist and belong to tenant
    const users = await prisma.tenantUser.findMany({
      where: { tenantId, userId: { in: userIds } },
      select: { userId: true },
    })
    const validUserIds = users.map((u) => u.userId)

    // Filter out existing members
    const existingMemberIds = new Set(channel.members.map((m) => m.userId))
    const newUserIds = validUserIds.filter((id) => !existingMemberIds.has(id))

    if (newUserIds.length === 0) {
      return this.getChannel(tenantId, actorId, channelId)
    }

    await prisma.teamChannelMember.createMany({
      data: newUserIds.map((userId) => ({
        channelId,
        userId,
        role: 'member' as TeamChannelRole,
      })),
    })

    // Notify new members
    for (const userId of newUserIds) {
      emitToUser(userId, 'channel_member_added', { channelId, channelName: channel.name })
    }

    // Notify channel of membership change
    emitToChannel(channelId, 'channel_members_changed', { channelId, action: 'added', userIds: newUserIds })

    logger.info({ channelId, addedMembers: newUserIds, addedBy: actorId }, 'Members added to channel')

    return this.getChannel(tenantId, actorId, channelId)
  }

  async removeMember(tenantId: string, actorId: string, channelId: string, targetUserId: string) {
    const channel = await this.getChannelWithPermission(tenantId, actorId, channelId, ['owner', 'admin'])

    // Cannot remove owner
    if (targetUserId === channel.ownerId) {
      throw new Error('Cannot remove channel owner')
    }

    // Find target member
    const targetMember = channel.members.find((m) => m.userId === targetUserId)
    if (!targetMember) throw new Error('User is not a member')

    // Admins can only remove members, not other admins (unless actor is owner)
    const actorMember = channel.members.find((m) => m.userId === actorId)
    if (actorMember?.role === 'admin' && targetMember.role === 'admin') {
      throw new Error('Admins cannot remove other admins')
    }

    await prisma.teamChannelMember.delete({
      where: { channelId_userId: { channelId, userId: targetUserId } },
    })

    // Notify removed user
    emitToUser(targetUserId, 'channel_member_removed', { channelId })

    // Notify channel
    emitToChannel(channelId, 'channel_members_changed', { channelId, action: 'removed', userIds: [targetUserId] })

    logger.info({ channelId, removedUser: targetUserId, removedBy: actorId }, 'Member removed from channel')
  }

  async leaveChannel(tenantId: string, userId: string, channelId: string) {
    const channel = await this.getChannel(tenantId, userId, channelId)

    // Owner cannot leave
    if (channel.ownerId === userId) {
      throw new Error('Owner cannot leave channel. Transfer ownership or delete the channel.')
    }

    await prisma.teamChannelMember.delete({
      where: { channelId_userId: { channelId, userId } },
    })

    // Notify channel
    emitToChannel(channelId, 'channel_members_changed', { channelId, action: 'left', userIds: [userId] })

    logger.info({ channelId, userId }, 'User left channel')
  }

  async updateMemberRole(
    tenantId: string,
    actorId: string,
    channelId: string,
    targetUserId: string,
    role: TeamChannelRole
  ) {
    const channel = await this.getChannelWithPermission(tenantId, actorId, channelId, ['owner'])

    // Cannot change owner role
    if (targetUserId === channel.ownerId) {
      throw new Error('Cannot change owner role')
    }

    // Cannot promote to owner (only transfer ownership)
    if (role === 'owner') {
      throw new Error('Use transferOwnership to make someone owner')
    }

    const member = channel.members.find((m) => m.userId === targetUserId)
    if (!member) {
      throw new Error('User is not a member')
    }

    await prisma.teamChannelMember.update({
      where: { channelId_userId: { channelId, userId: targetUserId } },
      data: { role },
    })

    // Notify channel
    emitToChannel(channelId, 'channel_members_changed', { channelId, action: 'role_changed', userIds: [targetUserId] })

    logger.info({ channelId, targetUserId, newRole: role, changedBy: actorId }, 'Member role updated')
  }

  async joinPublicChannel(tenantId: string, userId: string, channelId: string) {
    const channel = await prisma.teamChannel.findFirst({
      where: { id: channelId, tenantId, isPrivate: false },
      include: { members: true },
    })

    if (!channel) throw new Error('Public channel not found')

    // Check member limit
    if (channel.members.length >= MAX_MEMBERS_PER_CHANNEL) {
      throw new Error('Channel is full')
    }

    // Check if already member
    if (channel.members.some((m) => m.userId === userId)) {
      return this.getChannel(tenantId, userId, channelId)
    }

    await prisma.teamChannelMember.create({
      data: { channelId, userId, role: 'member' },
    })

    // Notify channel
    emitToChannel(channelId, 'channel_members_changed', { channelId, action: 'joined', userIds: [userId] })

    logger.info({ channelId, userId }, 'User joined public channel')
    return this.getChannel(tenantId, userId, channelId)
  }

  async updateNotificationPref(tenantId: string, userId: string, channelId: string, pref: ChannelNotificationPref) {
    // Verify membership
    const member = await prisma.teamChannelMember.findUnique({
      where: { channelId_userId: { channelId, userId } },
    })
    if (!member) throw new Error('Not a member of this channel')

    await prisma.teamChannelMember.update({
      where: { channelId_userId: { channelId, userId } },
      data: { notificationPref: pref },
    })
  }

  async markAsRead(tenantId: string, userId: string, channelId: string): Promise<void> {
    // Verify user is member of channel
    const member = await prisma.teamChannelMember.findFirst({
      where: {
        channelId,
        userId,
        channel: { tenantId },
      },
    })

    if (!member) {
      throw new Error('Not a member of this channel')
    }

    await prisma.teamChannelMember.update({
      where: { channelId_userId: { channelId, userId } },
      data: { lastReadAt: new Date() },
    })

    logger.debug({ channelId, userId }, 'Channel marked as read')
  }

  // ============ Messages ============

  async sendMessage(tenantId: string, userId: string, channelId: string, input: SendMessageInput) {
    // Verify membership and get channel info for notifications
    const channel = await prisma.teamChannel.findFirst({
      where: { id: channelId, tenantId },
      include: {
        members: {
          select: { userId: true, notificationPref: true },
        },
      },
    })
    if (!channel) throw new Error('Channel not found')

    let member = channel.members.find((m) => m.userId === userId)

    // For public channels, auto-join user on first message (Slack-like behavior)
    if (!member) {
      if (channel.isPrivate) {
        throw new Error('Not a member of this channel')
      }
      // Auto-join public channel
      await prisma.teamChannelMember.create({
        data: {
          channelId,
          userId,
          role: 'member',
          notificationPref: 'all',
        },
      })
      member = { userId, notificationPref: 'all' as const }
    }

    // Transform attachments to storage format (type → contentType)
    const storedAttachments = input.attachments?.map((att) => ({
      key: att.key,
      name: att.name,
      contentType: att.type,
      size: att.size,
      width: att.width,
      height: att.height,
      duration: att.duration,
    }))

    const message = await prisma.teamChannelMessage.create({
      data: {
        channelId,
        senderId: userId,
        content: input.content,
        attachments: storedAttachments || Prisma.DbNull,
      },
      include: {
        sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
      },
    })

    // Generate signed URLs for attachments (for real-time broadcast)
    let urlMap = new Map<string, string>()
    let expiresAt: Date | undefined
    if (input.attachments && input.attachments.length > 0) {
      const keys = input.attachments.map((a) => a.key)
      urlMap = await getFileUrls(keys)
      expiresAt = new Date(Date.now() + STORAGE_CONFIG.SIGNED_URL_TTL * 1000)
    }

    const result = this.transformMessage(message as any, userId, urlMap, expiresAt)

    // Emit to channel for real-time display
    emitToChannel(channelId, 'channel_message', {
      channelId,
      message: result,
    })

    // Create notifications (async, don't block response)
    const sender = (message as any).sender as { firstName: string; lastName: string } | undefined
    const senderName = sender ? `${sender.firstName} ${sender.lastName}`.trim() : 'Someone'

    this.createMessageNotifications(
      tenantId,
      channelId,
      channel.name,
      userId,
      senderName,
      input.content,
      channel.members
    ).catch((err) => {
      logger.error({ err, channelId, messageId: message.id }, 'Failed to create message notifications')
    })

    logger.debug({ channelId, messageId: message.id }, 'Channel message sent')
    return result
  }

  async getMessages(
    tenantId: string,
    userId: string,
    channelId: string,
    options: { limit?: number; before?: string } = {}
  ) {
    // Verify access
    await this.getChannel(tenantId, userId, channelId)

    const { limit = 50, before } = options

    const messages = await prisma.teamChannelMessage.findMany({
      where: {
        channelId,
        deletedAt: null,
        ...(before && { createdAt: { lt: new Date(before) } }),
      },
      include: {
        sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // Collect all attachment keys for batch URL generation
    const allKeys: string[] = []
    for (const message of messages) {
      const attachments = parseStoredAttachments(message.attachments)
      allKeys.push(...attachments.map((a) => a.key))
    }

    // Batch generate signed URLs (single Supabase API call)
    const urlMap = await getFileUrls(allKeys)

    // Calculate expiration time
    const expiresAt = new Date(Date.now() + STORAGE_CONFIG.SIGNED_URL_TTL * 1000)

    // Return oldest first, with signed URLs attached
    return messages.reverse().map((m) => this.transformMessage(m, userId, urlMap, expiresAt))
  }

  async deleteMessage(tenantId: string, userId: string, messageId: string) {
    const message = await prisma.teamChannelMessage.findUnique({
      where: { id: messageId },
      include: { channel: true },
    })

    if (!message || message.channel.tenantId !== tenantId) {
      throw new Error('Message not found')
    }

    // Only sender or channel owner/admin can delete
    if (message.senderId !== userId) {
      const member = await prisma.teamChannelMember.findUnique({
        where: { channelId_userId: { channelId: message.channelId, userId } },
      })
      if (!member || member.role === 'member') {
        throw new Error('Cannot delete this message')
      }
    }

    // Soft delete
    await prisma.teamChannelMessage.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
    })

    // Emit delete event
    emitToChannel(message.channelId, 'channel_message_deleted', {
      channelId: message.channelId,
      messageId,
    })

    logger.info({ messageId, deletedBy: userId }, 'Channel message deleted')
  }

  /**
   * Edit a team channel message
   * Only sender can edit, within 15-minute window
   */
  async editMessage(tenantId: string, userId: string, messageId: string, newContent: string) {
    const message = await prisma.teamChannelMessage.findUnique({
      where: { id: messageId },
      include: { channel: true },
    })

    if (!message || message.channel.tenantId !== tenantId) {
      throw new Error('Message not found')
    }

    // Only sender can edit
    if (message.senderId !== userId) {
      throw new Error('Only the sender can edit this message')
    }

    // Cannot edit deleted messages
    if (message.deletedAt) {
      throw new Error('Cannot edit deleted message')
    }

    // Check 15-minute edit window
    const now = new Date()
    const createdAt = message.createdAt
    const diffMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60)

    if (diffMinutes > EDIT_WINDOW_MINUTES) {
      throw new Error('Edit window expired (15 minutes)')
    }

    // Update message
    const updated = await prisma.teamChannelMessage.update({
      where: { id: messageId },
      data: {
        content: newContent,
        editedAt: new Date(),
      },
      include: {
        sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
      },
    })

    const result = this.transformMessage(updated, userId)

    // Emit edit event for real-time sync
    emitToChannel(message.channelId, 'channel_message_edited', {
      channelId: message.channelId,
      message: result,
    })

    logger.info({ messageId, editedBy: userId }, 'Channel message edited')
    return result
  }

  // ============ Notifications ============

  /**
   * Parse @mentions from message content
   * Supports @channel (all members) and @username (specific user)
   */
  private parseMentions(content: string): { hasChannelMention: boolean; userMentions: string[] } {
    const hasChannelMention = /@channel\b/i.test(content)

    // Parse @firstname.lastname or @firstname patterns
    const userMentionRegex = /@([a-zA-Z]+(?:\.[a-zA-Z]+)?)\b/g
    const matches = content.matchAll(userMentionRegex)
    const userMentions: string[] = []

    for (const match of matches) {
      const mention = match[1].toLowerCase()
      if (mention !== 'channel') {
        userMentions.push(mention)
      }
    }

    return { hasChannelMention, userMentions }
  }

  /**
   * Create notifications for channel message
   */
  private async createMessageNotifications(
    tenantId: string,
    channelId: string,
    channelName: string,
    senderId: string,
    senderName: string,
    content: string,
    members: Array<{ userId: string; notificationPref: ChannelNotificationPref }>
  ) {
    const { hasChannelMention, userMentions } = this.parseMentions(content)
    const truncatedContent = content.length > 100 ? content.slice(0, 97) + '...' : content

    const notifications: Array<{
      tenantId: string
      userId: string
      type: NotificationType
      title: string
      body: string
      data: object
    }> = []

    for (const member of members) {
      // Skip the sender
      if (member.userId === senderId) continue

      // Check notification preference
      const pref = member.notificationPref

      // Skip if notifications are off
      if (pref === 'none') continue

      // For 'mentions' preference, only notify on @channel or direct @mention
      if (pref === 'mentions') {
        if (!hasChannelMention) {
          // TODO: Check if user was directly mentioned by name
          continue
        }
      }

      // Determine notification type
      const notificationType: NotificationType = hasChannelMention ? 'channel_mention' : 'channel_message'

      notifications.push({
        tenantId,
        userId: member.userId,
        type: notificationType,
        title: `#${channelName}`,
        body: hasChannelMention
          ? `@channel from ${senderName}: ${truncatedContent}`
          : `${senderName}: ${truncatedContent}`,
        data: { channelId, channelName },
      })
    }

    // Bulk create notifications
    if (notifications.length > 0) {
      await prisma.notification.createMany({ data: notifications })

      // Emit to each user
      for (const notification of notifications) {
        emitToUser(notification.userId, 'notification', {
          type: notification.type,
          title: notification.title,
          body: notification.body,
          data: notification.data,
        })
      }

      logger.debug({ channelId, notificationCount: notifications.length }, 'Created channel message notifications')
    }
  }

  // ============ Helpers ============

  private async getChannelWithPermission(
    tenantId: string,
    userId: string,
    channelId: string,
    requiredRoles: TeamChannelRole[]
  ) {
    const channel = await prisma.teamChannel.findFirst({
      where: { id: channelId, tenantId },
      include: { members: true },
    })

    if (!channel) throw new Error('Channel not found')

    const member = channel.members.find((m) => m.userId === userId)
    if (!member || !requiredRoles.includes(member.role)) {
      throw new Error('Insufficient permissions')
    }

    return channel
  }

  private async ensureGeneralChannel(tenantId: string, creatorId: string) {
    const existing = await prisma.teamChannel.findUnique({
      where: { tenantId_name: { tenantId, name: 'general' } },
    })

    if (existing) return existing

    // Get all tenant users to add to general
    const tenantUsers = await prisma.tenantUser.findMany({
      where: { tenantId },
      select: { userId: true },
    })

    const channel = await prisma.teamChannel.create({
      data: {
        tenantId,
        name: 'general',
        description: 'Company-wide discussions',
        isPrivate: false,
        ownerId: creatorId,
        members: {
          create: tenantUsers.map((tu) => ({
            userId: tu.userId,
            role: tu.userId === creatorId ? 'owner' : ('member' as TeamChannelRole),
          })),
        },
      },
    })

    logger.info({ tenantId, channelId: channel.id }, 'Auto-created #general channel')
    return channel
  }

  private transformChannel(channel: any) {
    return {
      id: channel.id,
      tenantId: channel.tenantId,
      name: channel.name,
      description: channel.description,
      isPrivate: channel.isPrivate,
      channelType: channel.channelType,
      branchId: channel.branchId,
      filterRules: channel.filterRules,
      ownerId: channel.ownerId,
      createdAt: channel.createdAt.toISOString(),
      updatedAt: channel.updatedAt.toISOString(),
      owner: channel.owner
        ? {
            id: channel.owner.id,
            name: `${channel.owner.firstName} ${channel.owner.lastName}`.trim(),
            email: channel.owner.email,
          }
        : undefined,
      branch: channel.branch
        ? {
            id: channel.branch.id,
            name: channel.branch.name,
            code: channel.branch.code,
          }
        : null,
      members: channel.members?.map((m: any) => ({
        id: m.id,
        channelId: m.channelId,
        userId: m.userId,
        role: m.role,
        notificationPref: m.notificationPref,
        joinedAt: m.joinedAt.toISOString(),
        user: m.user
          ? {
              id: m.user.id,
              name: `${m.user.firstName} ${m.user.lastName}`.trim(),
              email: m.user.email,
              avatarUrl: m.user.avatar,
            }
          : undefined,
      })),
      _count: channel._count,
    }
  }

  /**
   * Check if a message can be edited
   * Used by frontend to show/hide edit button
   */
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

    // Parse and attach signed URLs to attachments
    const storedAttachments = parseStoredAttachments(message.attachments)
    const attachmentsWithUrls =
      urlMap && storedAttachments.length > 0 ? attachSignedUrls(storedAttachments, urlMap, expiresAt) : null

    return {
      id: message.id,
      channelId: message.channelId,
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

export const teamChannelService = new TeamChannelService()
