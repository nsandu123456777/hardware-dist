import { prisma } from '../../config/index.js'
import type { ConversationChannel, ConversationStatus, ScheduledMessageStatus } from '../../generated/prisma/client.js'
import type { TenantUserContext } from '../../types/index.js'
import type {
  CreateConversationInput,
  UpdateConversationInput,
  ListConversationsQuery,
  CreateMessageInput,
  AttachmentInput,
} from './inbox.schema.js'

// Types for scheduled messages
interface CreateScheduledMessageInput {
  conversationId: string
  content: string
  htmlContent?: string
  attachments?: AttachmentInput[]
  scheduledFor: string
  emailConnectionId?: string
}

interface ListScheduledMessagesQuery {
  conversationId?: string
  status?: ScheduledMessageStatus
  page?: number
  limit?: number
}
import { inboxEmailBridge } from './email-bridge.service.js'
import { chatwootApiService } from '../chatwoot/chatwoot.api.service.js'
import { sendTwilioWhatsappReply } from '../channels/twilio.webhook.routes.js'
import { logger } from '../../utils/logger.js'
import { InquiryClassifierService, type ClassificationResult } from '../automotive/communication/index.js'
import { downloadAsBase64, downloadFromStorage, getChannelAttachmentConfig } from './inbox.utils.js'
import {
  getFileMetadata,
  getFileUrls,
  parseStoredAttachments,
  STORAGE_CONFIG,
  type StoredAttachment,
} from '../../services/storage.service.js'
import sanitizeHtml from 'sanitize-html'
import { emitToUser, emitToConversation, emitToTenant } from '../../services/websocket.service.js'
import { notificationsService } from '../notifications/notifications.service.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { contactMatchingService } from '../contacts/contact-matching.service.js'
import {
  parsePagination,
  getCursorPrismaQuery,
  processCursorResults,
  getPrismaOffsets,
  buildPaginationMeta,
} from '../../utils/pagination.js'
import { deriveWorkflow, getTenantIntakeConfig, type ConversationWorkflow } from './inbox-workflow.util.js'

// HTML sanitization config for email content
const HTML_SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'br',
    'b',
    'i',
    'u',
    'strong',
    'em',
    'a',
    'ul',
    'ol',
    'li',
    'h1',
    'h2',
    'h3',
    'blockquote',
    'pre',
    'code',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
  },
  disallowedTagsMode: 'discard',
}

export class InboxService {
  private inquiryClassifier: InquiryClassifierService

  constructor() {
    this.inquiryClassifier = new InquiryClassifierService()
  }

  /**
   * List conversations with filters and pagination
   *
   * @param tenantId - The tenant ID
   * @param userId - The current user ID
   * @param query - Filter and pagination options
   * @param tenantUser - Optional tenant user context for branch filtering
   */
  async listConversations(
    tenantId: string,
    userId: string,
    query: ListConversationsQuery,
    tenantUser?: TenantUserContext | null
  ) {
    const {
      page = 1,
      limit = 20,
      cursor,
      status,
      channel,
      contactId,
      assignedTo,
      assignment = 'all',
      search,
      sortBy = 'lastMessageAt',
      sortOrder = 'desc',
      folderId,
      tagId,
      tagIds,
      branchId,
      workflow,
      workflowType,
      recruitmentStage,
      readState,
    } = query

    // Build the where clause with proper AND/OR logic
    const where: any = {
      tenantId,
      deletedAt: null,
    }

    // Branch filtering - only apply if tenantUser has branch restrictions
    if (tenantUser && !tenantUser.effectiveCorporate) {
      // User has branch-level access only
      const accessibleBranchIds = tenantUser.branchIds

      if (branchId) {
        // Explicit branch filter - verify user has access
        if (!accessibleBranchIds.includes(branchId)) {
          // User doesn't have access to this branch - return empty result
          where.id = '__NO_ACCESS__'
        } else {
          where.branchId = branchId
        }
      } else if (accessibleBranchIds.length > 0) {
        // No explicit filter - show conversations from user's branches + unassigned + assigned to user
        where.OR = [
          // Conversations in user's branches
          { branchId: { in: accessibleBranchIds } },
          // Conversations without branch assignment (workspace-level)
          { branchId: null },
          // Conversations assigned to this user (regardless of branch)
          { assignedTo: userId },
        ]
      }
      // If user has no branch assignments and is not corporate, they see only their assigned conversations
      else {
        where.OR = [{ branchId: null }, { assignedTo: userId }]
      }
    } else if (branchId) {
      // Corporate user with explicit branch filter
      where.branchId = branchId
    }

    if (status) {
      where.status = status
    }

    if (channel) {
      where.channel = channel
    }

    if (contactId) {
      where.contactId = contactId
    }

    // Handle assignment filter (takes precedence over assignedTo)
    if (assignment === 'mine') {
      where.assignedTo = userId
    } else if (assignment === 'unassigned') {
      where.assignedTo = null
    } else if (assignedTo) {
      // Legacy support: specific UUID filter
      where.assignedTo = assignedTo
    }

    // Filter by folder
    if (folderId) {
      where.folders = {
        some: {
          folderId,
        },
      }
    }

    // Filter by single tag
    if (tagId) {
      where.tags = {
        some: {
          tagId,
        },
      }
    }

    // Filter by multiple tags (conversation must have ALL specified tags)
    if (tagIds && tagIds.length > 0) {
      where.AND = tagIds.map((id) => ({
        tags: {
          some: { tagId: id },
        },
      }))
    }

    // R.15: read-state sub-filter. Independent of workflow.
    if (readState === 'unread') {
      where.unreadCount = { gt: 0 }
    } else if (readState === 'read') {
      where.unreadCount = 0
    }

    // R.4: workflow filter — resolve the tenant's intake email for the
    // requested workflow and narrow to conversations whose emailConnection
    // landed there. When no connection matches the intake (e.g. tenant hasn't
    // wired the intake address yet) we deliberately return an empty list.
    const intakeConfig = await getTenantIntakeConfig(tenantId)
    if (workflow) {
      const targetAddress =
        workflow === 'recruitment' ? intakeConfig.recruitmentIntakeEmail : intakeConfig.quotingIntakeEmail
      if (!targetAddress) {
        where.id = '__NO_INTAKE_CONFIGURED__'
      } else {
        const connections = await prisma.emailConnection.findMany({
          where: { tenantId, emailAddress: { equals: targetAddress, mode: 'insensitive' } },
          select: { id: true },
        })
        if (connections.length === 0) {
          where.id = '__NO_INTAKE_CONNECTION__'
        } else {
          where.emailConnectionId = { in: connections.map((c) => c.id) }
        }
      }

      // R.9: workflow sub-filter — distinguish inbound inquiries (no
      // emailThreadId tag) from outbound correspondence (R.8 thread-keyed
      // conversations: 'recr:*' or 'quot:*' depending on workflow). Kept for
      // the quoting workflow; recruitment moved to recruitmentStage in R.10.
      if (workflow === 'quoting' && workflowType && workflowType !== 'all') {
        if (workflowType === 'inquiry') {
          where.emailThreadId = null
        } else if (workflowType === 'correspondence') {
          where.emailThreadId = { startsWith: 'quot:' }
        }
      }

      // R.10: recruitment stage chip. Replaces Applications/Correspondence
      // with operationally meaningful buckets keyed on candidate status (or
      // emailThreadId pattern for the range-bookings chip). Resolved with no
      // schema change — for candidate-status chips we look up candidate ids
      // and build an `emailThreadId IN ('recr:candidate:{id}', ...)` filter.
      // This works because Phase R.10 thread consolidation guarantees one
      // master thread per candidate keyed on `recr:candidate:{candidateId}`.
      if (workflow === 'recruitment' && recruitmentStage && recruitmentStage !== 'all') {
        if (recruitmentStage === 'range_bookings') {
          where.emailThreadId = { startsWith: 'recr:group:' }
        } else {
          const statusesByChip: Record<string, string[]> = {
            pending_review: ['pending_review', 'flagged_for_review'],
            called_in: ['called_in'],
            awaiting_assessment: ['awaiting_assessment'],
            booked: ['grouped', 'assessment_booked'],
            manpower: ['passed_assessment'],
            rejected: ['rejected', 'do_not_use'],
          }
          const statuses = statusesByChip[recruitmentStage] ?? []
          const candidates = await prisma.recruitmentCandidate.findMany({
            where: { tenantId, status: { in: statuses as any } },
            select: { id: true },
          })
          if (candidates.length === 0) {
            // No matching candidates — short-circuit to empty result.
            where.id = '__NO_RECRUITMENT_STAGE_MATCH__'
          } else {
            where.emailThreadId = {
              in: candidates.map((c) => `recr:candidate:${c.id}`),
            }
          }
        }
      }
    }

    // Build search filter separately to combine with AND
    let searchFilter: any = null
    if (search) {
      searchFilter = {
        OR: [
          { subject: { contains: search, mode: 'insensitive' } },
          { senderEmail: { contains: search, mode: 'insensitive' } },
          { senderName: { contains: search, mode: 'insensitive' } },
          { contact: { firstName: { contains: search, mode: 'insensitive' } } },
          { contact: { lastName: { contains: search, mode: 'insensitive' } } },
          { contact: { email: { contains: search, mode: 'insensitive' } } },
        ],
      }
    }

    // Combine all filters with AND
    const finalWhere = {
      AND: [where, ...(searchFilter ? [searchFilter] : [])],
    }

    // Shared include structure
    const includeStructure = {
      contact: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
      assignee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
      emailConnection: {
        select: {
          id: true,
          emailAddress: true,
          name: true,
        },
      },
      chatwootConnection: {
        select: {
          id: true,
          name: true,
        },
      },
      messages: {
        orderBy: { createdAt: 'desc' as const },
        take: 1,
        select: {
          id: true,
          content: true,
          direction: true,
          createdAt: true,
        },
      },
      tags: {
        include: {
          tag: {
            select: {
              id: true,
              name: true,
              color: true,
            },
          },
        },
      },
      folders: {
        include: {
          folder: {
            select: {
              id: true,
              name: true,
              color: true,
            },
          },
        },
      },
      // Include automotive context for intent badges
      automotiveContext: {
        select: {
          inquiryType: true,
          confidence: true,
          hasTradeIn: true,
          wantsTestDrive: true,
          interestedMake: true,
          interestedModel: true,
        },
      },
    }

    // Use cursor-based pagination if cursor is provided
    if (cursor) {
      const cursorQuery = getCursorPrismaQuery(cursor, limit)
      const conversations = await prisma.conversation.findMany({
        where: finalWhere,
        include: includeStructure,
        ...cursorQuery,
      })

      const result = processCursorResults(conversations, limit)

      // Transform tags and folders, attach derived workflow.
      const transformedConversations = result.data.map((conv) => ({
        ...conv,
        tags: conv.tags?.map((ct) => ct.tag) || [],
        folders: conv.folders?.map((cf) => cf.folder) || [],
        workflow: deriveWorkflow(conv.emailConnection?.emailAddress, intakeConfig),
      }))

      return {
        conversations: transformedConversations,
        meta: result.meta,
      }
    }

    // Use offset-based pagination (backward compatible)
    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where: finalWhere,
        include: includeStructure,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.conversation.count({ where: finalWhere }),
    ])

    // Transform tags and folders, attach derived workflow (Phase R.4).
    const transformedConversations = conversations.map((conv) => ({
      ...conv,
      tags: conv.tags?.map((ct) => ct.tag) || [],
      folders: conv.folders?.map((cf) => cf.folder) || [],
      workflow: deriveWorkflow(conv.emailConnection?.emailAddress, intakeConfig),
    }))

    return {
      conversations: transformedConversations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Get a single conversation with all messages
   */
  async getConversation(tenantId: string, userId: string, conversationId: string) {
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        deletedAt: null,
      },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        assignee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        emailConnection: {
          select: {
            id: true,
            emailAddress: true,
            name: true,
            provider: true,
          },
        },
        chatwootConnection: {
          select: {
            id: true,
            name: true,
            baseUrl: true,
          },
        },
        messages: {
          where: {
            deletedAt: null,
          },
          orderBy: { createdAt: 'asc' },
          include: {
            sender: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        tags: {
          include: {
            tag: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },
        folders: {
          include: {
            folder: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },
        // Include automotive context for full details
        automotiveContext: {
          include: {
            interestedVehicle: {
              select: {
                id: true,
                make: true,
                model: true,
                year: true,
                stockNumber: true,
                listPrice: true,
              },
            },
            routedToBranch: {
              select: {
                id: true,
                name: true,
              },
            },
            routedToUser: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    })

    if (!conversation) {
      throw new Error('Conversation not found')
    }

    // Transform tags and folders to flatten the junction table structure
    // R.4: attach derived workflow so the conversation header can pick the
    // correct parse-CTA without a separate roundtrip.
    const intakeConfig = await getTenantIntakeConfig(tenantId)
    const transformedConversation = {
      ...conversation,
      tags: conversation.tags?.map((ct) => ct.tag) || [],
      folders: conversation.folders?.map((cf) => cf.folder) || [],
      workflow: deriveWorkflow(conversation.emailConnection?.emailAddress, intakeConfig) as
        | ConversationWorkflow
        | null,
    }

    // Fetch activities for the contact (if conversation has a contact)
    // This allows quote events and meeting events to appear in inbox
    // Connection is through shared contactId - activities don't need direct conversationId link
    let activities: Array<{
      id: string
      type: string
      subject: string
      description: string | null
      quoteEventType: string | null
      quoteId: string | null
      meetingStatus: string | null
      meetingStartTime: Date | null
      meetingEndTime: Date | null
      meetingLocation: string | null
      meetingLink: string | null
      createdAt: Date
      owner: { id: string; firstName: string; lastName: string } | null
      quote: { id: string; quoteNumber: string; total: number; currency: string } | null
    }> = []

    if (transformedConversation.contactId) {
      const rawActivities = await prisma.activity.findMany({
        where: {
          tenantId,
          contactId: transformedConversation.contactId,
          type: { in: ['quote_event', 'meeting'] },
          deletedAt: null,
        },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          type: true,
          subject: true,
          description: true,
          // Quote-specific fields
          quoteEventType: true,
          quoteId: true,
          // Meeting-specific fields
          meetingStatus: true,
          meetingStartTime: true,
          meetingEndTime: true,
          meetingLocation: true,
          meetingLink: true,
          createdAt: true,
          owner: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          quote: {
            select: {
              id: true,
              quoteNumber: true,
              total: true,
              currency: true,
            },
          },
        },
      })

      // Convert Decimal to number for quote.total
      activities = rawActivities.map((activity) => ({
        ...activity,
        quote: activity.quote
          ? {
              ...activity.quote,
              total: activity.quote.total.toNumber(),
            }
          : null,
      }))
    }

    // Collect all attachment keys from outbound messages that need URL generation
    const keysToSign: string[] = []
    for (const message of transformedConversation.messages || []) {
      const attachments = parseStoredAttachments(message.attachments)
      for (const att of attachments) {
        // Only generate URLs for keys without existing URLs (outbound messages)
        if (att.key && !(att as any).url) {
          keysToSign.push(att.key)
        }
      }
    }

    // Batch generate signed URLs (single Supabase API call)
    const urlMap = await getFileUrls(keysToSign)
    const expiresAt = new Date(Date.now() + STORAGE_CONFIG.SIGNED_URL_TTL * 1000)

    // Transform messages with signed URLs
    const messagesWithUrls = (transformedConversation.messages || []).map((msg) => {
      const attachments = parseStoredAttachments(msg.attachments)
      if (attachments.length === 0) return msg

      // Transform attachments: inbound keeps URL, outbound gets signed URL
      const transformedAttachments = attachments.map((att) => {
        // If attachment already has URL (inbound from external provider), keep it
        if ((att as any).url) {
          return att
        }

        // Outbound message - attach signed URL from map
        return {
          ...att,
          url: urlMap.get(att.key) || '',
          expiresAt: expiresAt.toISOString(),
        }
      })

      return {
        ...msg,
        attachments: transformedAttachments,
      }
    })

    // Mark as read (reset unread count)
    if (transformedConversation.unreadCount > 0) {
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { unreadCount: 0 },
      })
    }

    return {
      ...transformedConversation,
      messages: messagesWithUrls,
      activities,
    }
  }

  /**
   * Create a new conversation
   */
  async createConversation(tenantId: string, userId: string, data: CreateConversationInput) {
    // For email conversations, determine which connection to use
    let emailConnectionId = data.emailConnectionId
    if (data.channel === 'email' && !emailConnectionId) {
      // Get default connection if none specified
      const defaultConnection = await inboxEmailBridge.getDefaultConnection(tenantId)
      if (defaultConnection) {
        emailConnectionId = defaultConnection.id
      }
    }

    const conversation = await prisma.conversation.create({
      data: {
        tenantId,
        channel: data.channel as ConversationChannel,
        subject: data.subject,
        contactId: data.contactId || null,
        assignedTo: data.assignedTo || userId,
        emailConnectionId: data.channel === 'email' ? emailConnectionId : null,
        status: 'open',
      },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        assignee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        emailConnection: {
          select: {
            id: true,
            emailAddress: true,
            name: true,
          },
        },
      },
    })

    return conversation
  }

  /**
   * Update a conversation
   */
  async updateConversation(tenantId: string, userId: string, conversationId: string, data: UpdateConversationInput) {
    // Verify conversation exists and belongs to tenant
    const existing = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        deletedAt: null,
      },
      include: {
        chatwootConnection: true,
        contact: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    if (!existing) {
      throw new Error('Conversation not found')
    }

    // If contactId is provided, verify the contact exists and belongs to the same tenant
    if (data.contactId) {
      const contact = await prisma.contact.findFirst({
        where: {
          id: data.contactId,
          tenantId,
        },
      })
      if (!contact) {
        throw new Error('Contact not found')
      }
    }

    const conversation = await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        status: data.status as ConversationStatus | undefined,
        subject: data.subject,
        assignedTo: data.assignedTo,
        contactId: data.contactId,
      },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        assignee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    // Sync status change to Chatwoot if applicable
    if (data.status && existing.externalProvider === 'chatwoot' && existing.chatwootConnection) {
      chatwootApiService
        .syncConversationStatus(conversationId, data.status as 'open' | 'closed' | 'archived')
        .catch((error) => {
          logger.error(
            {
              conversationId,
              error: error instanceof Error ? error.message : 'Unknown error',
            },
            'Failed to sync conversation status to Chatwoot'
          )
        })
    }

    // Handle assignment change notification
    if (data.assignedTo && data.assignedTo !== existing.assignedTo && data.assignedTo !== userId) {
      // Get assigner info
      const assigner = await prisma.user.findUnique({
        where: { id: userId },
        select: { firstName: true, lastName: true },
      })

      // Get contact/sender name
      const contactName = existing.contact
        ? `${existing.contact.firstName} ${existing.contact.lastName}`
        : existing.senderName || existing.senderEmail || 'Unknown'

      // Create notification (dispatcher handles WebSocket emit)
      await notificationDispatcher.dispatch({
        type: 'conversation_assigned',
        tenantId,
        userId: data.assignedTo,
        title: 'Conversation assigned',
        message: `${assigner?.firstName} ${assigner?.lastName} assigned you a conversation from ${contactName}`,
        link: `/inbox?conversationId=${conversationId}`,
        metadata: { conversationId, assignerName: `${assigner?.firstName} ${assigner?.lastName}` },
      })

      logger.info(
        {
          conversationId,
          assignerId: userId,
          newAssigneeId: data.assignedTo,
        },
        'Conversation assigned - notification sent'
      )
    }

    // Emit assignment change to tenant
    if (data.assignedTo !== undefined && data.assignedTo !== existing.assignedTo) {
      emitToTenant(tenantId, 'conversation:updated', {
        conversationId,
        assignedTo: conversation.assignedTo,
        assignee: conversation.assignee,
      })
    }

    return conversation
  }

  /**
   * Send a message in a conversation
   * For email conversations, this also sends the actual email via email-bridge
   * For Chatwoot conversations, this sends via Chatwoot API
   */
  async sendMessage(tenantId: string, userId: string, conversationId: string, data: CreateMessageInput) {
    // Verify conversation exists and belongs to tenant
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        deletedAt: null,
      },
      include: {
        chatwootConnection: true,
        contact: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    if (!conversation) {
      throw new Error('Conversation not found')
    }

    const channel = (data.channel as ConversationChannel) || conversation.channel

    // Sanitize HTML content for email channel (prevents XSS)
    let sanitizedHtmlContent: string | undefined
    if (data.htmlContent && channel === 'email') {
      sanitizedHtmlContent = sanitizeHtml(data.htmlContent, HTML_SANITIZE_OPTIONS)
    }

    // Verify attachments if present
    let verifiedAttachments: AttachmentInput[] | undefined
    if (data.attachments && data.attachments.length > 0) {
      verifiedAttachments = await this.verifyAttachments(data.attachments, channel)
    }

    // Create the message and update conversation in a transaction
    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: {
          conversationId,
          direction: 'outbound',
          channel,
          content: data.content,
          sentBy: userId,
          isPrivate: data.isPrivate ?? false,
          // Store attachments as JSON
          attachments: verifiedAttachments
            ? verifiedAttachments.map((a) => ({
                name: a.filename,
                size: a.size,
                contentType: a.contentType,
                key: a.key,
              }))
            : undefined,
        },
        include: {
          sender: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        data: {
          lastMessageAt: new Date(),
          // Reopen if closed
          status: conversation.status === 'closed' ? 'open' : conversation.status,
          // Update email connection if specified (for email channel)
          ...(data.emailConnectionId &&
            channel === 'email' && {
              emailConnectionId: data.emailConnectionId,
            }),
        },
      }),
    ])

    // SECURITY: Block external sync for private notes
    if (!data.isPrivate) {
      // Handle external provider messages (Chatwoot)
      if (conversation.externalProvider === 'chatwoot' && conversation.chatwootConnection) {
        // Prepare Chatwoot attachments (download from GCS and convert to base64)
        let chatwootAttachments: Array<{ content: string; filename: string }> | undefined
        if (verifiedAttachments && verifiedAttachments.length > 0) {
          try {
            chatwootAttachments = await Promise.all(
              verifiedAttachments.map(async (att) => ({
                content: await downloadAsBase64(att.key),
                filename: att.filename,
              }))
            )
          } catch (error) {
            logger.error(
              { error, conversationId, messageId: message.id },
              'Failed to download attachments for Chatwoot'
            )
          }
        }

        const chatwootResult = await chatwootApiService.sendReply(
          tenantId,
          conversationId,
          data.content,
          chatwootAttachments
        )

        if (chatwootResult.success && chatwootResult.externalMessageId) {
          // Update message with external ID
          await prisma.message.update({
            where: { id: message.id },
            data: {
              externalMessageId: String(chatwootResult.externalMessageId),
            },
          })

          logger.info(
            {
              conversationId,
              messageId: message.id,
              externalMessageId: chatwootResult.externalMessageId,
              attachmentCount: chatwootAttachments?.length || 0,
            },
            'Message sent to Chatwoot'
          )

          // For WhatsApp conversations via API inbox, also send via Twilio
          if (conversation.channel === 'whatsapp' && conversation.senderPhone) {
            try {
              const whatsappTo = `whatsapp:${conversation.senderPhone}`
              await sendTwilioWhatsappReply(whatsappTo, data.content)
              logger.info({ conversationId, to: whatsappTo, messageId: message.id }, 'WhatsApp reply sent via Twilio')
            } catch (twilioError) {
              logger.error(
                { conversationId, messageId: message.id, error: (twilioError as Error).message },
                'Failed to send WhatsApp reply via Twilio'
              )
            }
          }
        } else {
          logger.error(
            {
              conversationId,
              messageId: message.id,
              error: chatwootResult.error,
            },
            'Failed to send message to Chatwoot'
          )

          // Store error in message metadata
          await prisma.message.update({
            where: { id: message.id },
            data: {
              emailHeaders: {
                'X-Send-Error': chatwootResult.error,
                'X-Send-Failed': 'true',
                'X-Provider': 'chatwoot',
              },
            },
          })
        }
      }
      // Handle email conversations
      else if (conversation.channel === 'email') {
        const emailResult = await inboxEmailBridge.sendEmail({
          tenantId,
          userId,
          conversationId,
          messageId: message.id,
          content: data.content,
          htmlContent: sanitizedHtmlContent,
          subject: conversation.subject || undefined,
          attachments: verifiedAttachments?.map((att) => ({
            key: att.key,
            filename: att.filename,
            contentType: att.contentType,
            size: att.size,
          })),
        })

        if (!emailResult.success) {
          // Log the error but don't fail the message creation
          // The message is saved, but email delivery failed
          logger.error(
            {
              conversationId,
              messageId: message.id,
              error: emailResult.error,
            },
            'Failed to send email for inbox message'
          )

          // Update message emailHeaders to indicate send failure
          await prisma.message.update({
            where: { id: message.id },
            data: {
              emailHeaders: {
                'X-Send-Error': emailResult.error,
                'X-Send-Failed': 'true',
              },
            },
          })
        }
      }
    }

    // Handle @mentions in private notes
    if (data.isPrivate && data.mentions && data.mentions.length > 0) {
      // Get author name for notification
      const author = await prisma.user.findUnique({
        where: { id: userId },
        select: { firstName: true, lastName: true },
      })
      const authorName = author ? `${author.firstName} ${author.lastName}` : 'Someone'

      // Get contact name from conversation
      const contactName = conversation.contact
        ? `${conversation.contact.firstName || ''} ${conversation.contact.lastName || ''}`.trim()
        : conversation.senderName || conversation.senderEmail || 'Unknown'

      // Notify each mentioned user (except self)
      for (const mentionedUserId of data.mentions) {
        if (mentionedUserId !== userId) {
          await notificationDispatcher.dispatch({
            type: 'mention',
            tenantId,
            userId: mentionedUserId,
            title: 'You were mentioned',
            message: `${authorName} mentioned you in a conversation with ${contactName}`,
            link: `/inbox?conversationId=${conversationId}`,
            metadata: { conversationId, authorId: userId, authorName, contactName },
          })
        }
      }
    }

    return message
  }

  /**
   * Verify attachments: check they exist in GCS and match claimed sizes
   */
  private async verifyAttachments(
    attachments: AttachmentInput[],
    channel: ConversationChannel
  ): Promise<AttachmentInput[]> {
    const config = getChannelAttachmentConfig(channel)

    if (!config.supportsAttachments) {
      throw new Error(`Channel ${channel} does not support attachments`)
    }

    if (attachments.length > config.maxFiles) {
      throw new Error(`Too many attachments: ${attachments.length} > ${config.maxFiles} (max for ${channel})`)
    }

    // Verify each attachment
    const verified: AttachmentInput[] = []
    for (const att of attachments) {
      const metadata = await getFileMetadata(att.key)
      if (!metadata) {
        throw new Error(`Attachment not found: ${att.key}`)
      }

      // Verify size matches
      if (metadata.size !== att.size) {
        logger.warn(
          {
            key: att.key,
            claimedSize: att.size,
            actualSize: metadata.size,
          },
          'Attachment size mismatch - using actual size'
        )
      }

      // Check against channel limits
      if (metadata.size > config.maxSize) {
        throw new Error(`Attachment too large for ${channel}: ${metadata.size} > ${config.maxSize}`)
      }

      verified.push({
        ...att,
        size: metadata.size, // Use actual size from GCS
      })
    }

    return verified
  }

  /**
   * Receive an inbound message (used for webhooks from email/SMS providers)
   */
  async receiveMessage(tenantId: string, conversationId: string, content: string, channel: ConversationChannel) {
    // Create the message and update conversation in a transaction
    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: {
          conversationId,
          direction: 'inbound',
          channel,
          content,
          sentBy: null, // External sender
        },
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        data: {
          lastMessageAt: new Date(),
          unreadCount: { increment: 1 },
          // Reopen if closed
          status: 'open',
        },
      }),
    ])

    // Classify the inbound message asynchronously (non-blocking)
    this.classifyInboundMessage(tenantId, conversationId, content).catch((error) => {
      logger.error(
        { conversationId, error: error instanceof Error ? error.message : 'Unknown error' },
        'Failed to classify inbound message'
      )
    })

    return message
  }

  /**
   * Classify an inbound message and store the result
   * Called asynchronously after receiving a message
   */
  private async classifyInboundMessage(tenantId: string, conversationId: string, content: string): Promise<void> {
    try {
      // Get recent message history for context
      const recentMessages = await prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          direction: true,
          content: true,
          createdAt: true,
        },
      })

      // Build conversation history
      const conversationHistory = recentMessages.reverse().map((m) => ({
        sender: m.direction === 'inbound' ? ('customer' as const) : ('agent' as const),
        content: m.content || '',
        timestamp: m.createdAt,
      }))

      // Classify the message
      const result = await this.inquiryClassifier.classify({
        message: content,
        conversationHistory,
        tenantId,
      })

      // Store the classification result
      await this.inquiryClassifier.storeContext(conversationId, tenantId, result)

      logger.info(
        {
          conversationId,
          intent: result.primaryIntent,
          confidence: result.confidence,
          urgency: result.urgency,
          hasMatchedVehicle: !!result.matchedVehicle,
        },
        'Classified inbound message'
      )
    } catch (error) {
      logger.error(
        { conversationId, error: error instanceof Error ? error.message : 'Unknown error' },
        'Error in message classification'
      )
    }
  }

  /**
   * Get classification for a conversation
   */
  async getConversationClassification(tenantId: string, conversationId: string) {
    // Verify conversation belongs to tenant
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId, deletedAt: null },
    })

    if (!conversation) {
      throw new Error('Conversation not found')
    }

    return this.inquiryClassifier.getContext(conversationId)
  }

  /**
   * Manually trigger classification for a conversation
   */
  async classifyConversation(tenantId: string, conversationId: string): Promise<ClassificationResult | null> {
    // Verify conversation belongs to tenant
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId, deletedAt: null },
    })

    if (!conversation) {
      throw new Error('Conversation not found')
    }

    // Get the latest inbound message
    const latestMessage = await prisma.message.findFirst({
      where: { conversationId, direction: 'inbound' },
      orderBy: { createdAt: 'desc' },
    })

    if (!latestMessage || !latestMessage.content) {
      return null
    }

    // Classify and store
    await this.classifyInboundMessage(tenantId, conversationId, latestMessage.content)

    // Return the stored result
    const context = await this.inquiryClassifier.getContext(conversationId)
    if (!context) return null

    return {
      intents: [{ type: context.inquiryType!, confidence: context.confidence || 0.5 }],
      primaryIntent: context.inquiryType!,
      confidence: context.confidence || 0.5,
      entities: {
        vehicleMake: context.interestedMake || undefined,
        vehicleModel: context.interestedModel || undefined,
        budgetMin: context.budgetMin ? Number(context.budgetMin) : undefined,
        budgetMax: context.budgetMax ? Number(context.budgetMax) : undefined,
        tradeInMake: context.tradeInMake || undefined,
        tradeInModel: context.tradeInModel || undefined,
        tradeInYear: context.tradeInYear || undefined,
      },
      sentiment: 'neutral',
      urgency: 'medium',
      suggestedActions: [],
      matchedVehicle: context.interestedVehicle
        ? {
            id: context.interestedVehicle.id,
            make: context.interestedVehicle.make,
            model: context.interestedVehicle.model,
            year: context.interestedVehicle.year,
            stockNumber: context.interestedVehicle.stockNumber,
            price: context.interestedVehicle.listPrice ? Number(context.interestedVehicle.listPrice) : null,
            matchScore: 1,
          }
        : undefined,
    }
  }

  /**
   * Delete a message (soft delete)
   * Only sender can delete, or admin can delete any
   */
  async deleteMessage(tenantId: string, userId: string, messageId: string, isAdmin: boolean = false) {
    const message = await prisma.message.findFirst({
      where: { id: messageId },
      include: {
        conversation: { select: { tenantId: true, id: true } },
      },
    })

    if (!message || message.conversation.tenantId !== tenantId) {
      throw new Error('Message not found')
    }

    // Permission check: sender or admin
    if (message.sentBy !== userId && !isAdmin) {
      throw new Error('Cannot delete this message')
    }

    // Soft delete
    const deleted = await prisma.message.update({
      where: { id: messageId },
      data: {
        deletedAt: new Date(),
        deletedBy: userId,
      },
    })

    // Emit WebSocket event for real-time sync
    emitToConversation(message.conversation.id, 'message:deleted', {
      conversationId: message.conversation.id,
      messageId,
      deletedBy: userId,
    })

    return deleted
  }

  /**
   * Undo message deletion (within 5s window)
   * Called when user clicks "Undo" on toast
   */
  async undoDeleteMessage(tenantId: string, userId: string, messageId: string) {
    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        deletedBy: userId, // Only original deleter can undo
        deletedAt: { not: null },
      },
      include: { conversation: { select: { tenantId: true, id: true } } },
    })

    if (!message || message.conversation.tenantId !== tenantId) {
      throw new Error('Message not found or cannot undo')
    }

    // Check 5 second window
    const deletedAt = message.deletedAt!
    const now = new Date()
    const diffSeconds = (now.getTime() - deletedAt.getTime()) / 1000

    if (diffSeconds > 5) {
      throw new Error('Undo window expired')
    }

    await prisma.message.update({
      where: { id: messageId },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    })

    // Emit restore event
    emitToConversation(message.conversation.id, 'message:restored', {
      conversationId: message.conversation.id,
      messageId,
    })
  }

  /**
   * Delete a conversation (soft delete)
   */
  async deleteConversation(tenantId: string, conversationId: string, userId: string) {
    const existing = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        deletedAt: null, // Only non-deleted
      },
    })

    if (!existing) {
      throw new Error('Conversation not found')
    }

    // Soft delete
    await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        deletedAt: new Date(),
        deletedBy: userId,
      },
    })

    // Emit WebSocket event
    emitToTenant(tenantId, 'conversation:deleted', {
      conversationId,
      deletedBy: userId,
    })
  }

  /**
   * Get conversation stats for dashboard
   */
  async getConversationStats(tenantId: string, userId: string) {
    const [open, closed, unread, mine, unassigned] = await Promise.all([
      prisma.conversation.count({
        where: { tenantId, status: 'open', deletedAt: null },
      }),
      prisma.conversation.count({
        where: { tenantId, status: 'closed', deletedAt: null },
      }),
      prisma.conversation.count({
        where: { tenantId, unreadCount: { gt: 0 }, deletedAt: null },
      }),
      prisma.conversation.count({
        where: { tenantId, assignedTo: userId, deletedAt: null },
      }),
      prisma.conversation.count({
        where: { tenantId, assignedTo: null, deletedAt: null },
      }),
    ])

    return {
      open,
      closed,
      unread,
      total: open + closed,
      mine,
      unassigned,
    }
  }

  /**
   * Manually link a contact to a conversation
   */
  async linkContactToConversation(tenantId: string, conversationId: string, contactId: string): Promise<void> {
    // Verify conversation exists and belongs to tenant
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId, deletedAt: null },
    })
    if (!conversation) {
      throw new Error('Conversation not found')
    }

    // Verify contact exists and belongs to tenant
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId, deletedAt: null },
    })
    if (!contact) {
      throw new Error('Contact not found')
    }

    // Update conversation with contactId
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { contactId },
    })
  }

  /**
   * Unlink contact from conversation
   */
  async unlinkContactFromConversation(tenantId: string, conversationId: string): Promise<void> {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId, deletedAt: null },
    })
    if (!conversation) {
      throw new Error('Conversation not found')
    }

    await prisma.conversation.update({
      where: { id: conversationId },
      data: { contactId: null },
    })
  }

  /**
   * Get distinct channels where contact has conversations
   */
  async getContactChannels(tenantId: string, contactId: string): Promise<string[]> {
    const conversations = await prisma.conversation.findMany({
      where: { tenantId, contactId, deletedAt: null },
      select: { channel: true },
      distinct: ['channel'],
    })

    return conversations.map((c) => c.channel)
  }

  // ============================================
  // Scheduled Messages
  // ============================================

  /**
   * Create a scheduled message
   */
  async createScheduledMessage(tenantId: string, userId: string, data: CreateScheduledMessageInput) {
    // Verify conversation exists and belongs to tenant
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: data.conversationId,
        tenantId,
        deletedAt: null,
      },
    })

    if (!conversation) {
      throw new Error('Conversation not found')
    }

    // Validate scheduled time is in the future
    const scheduledFor = new Date(data.scheduledFor)
    if (scheduledFor <= new Date()) {
      throw new Error('Scheduled time must be in the future')
    }

    // Verify attachments if present
    let verifiedAttachments: AttachmentInput[] | undefined
    if (data.attachments && data.attachments.length > 0) {
      verifiedAttachments = await this.verifyAttachments(data.attachments, conversation.channel)
    }

    const scheduledMessage = await prisma.scheduledMessage.create({
      data: {
        tenantId,
        conversationId: data.conversationId,
        channel: conversation.channel,
        content: data.content,
        htmlContent: data.htmlContent,
        attachments: verifiedAttachments
          ? verifiedAttachments.map((a) => ({
              name: a.filename,
              size: a.size,
              contentType: a.contentType,
              key: a.key,
            }))
          : undefined,
        scheduledFor,
        createdBy: userId,
        emailConnectionId: data.emailConnectionId || conversation.emailConnectionId,
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        conversation: {
          select: {
            id: true,
            subject: true,
            channel: true,
          },
        },
      },
    })

    logger.info(
      {
        scheduledMessageId: scheduledMessage.id,
        conversationId: data.conversationId,
        scheduledFor: scheduledMessage.scheduledFor,
        tenantId,
        userId,
      },
      'Scheduled message created'
    )

    return scheduledMessage
  }

  /**
   * List scheduled messages with filters
   */
  async listScheduledMessages(tenantId: string, userId: string, query: ListScheduledMessagesQuery) {
    const { conversationId, status, page = 1, limit = 20 } = query

    const where: any = {
      tenantId,
    }

    if (conversationId) {
      where.conversationId = conversationId
    }

    if (status) {
      where.status = status
    }

    const [scheduledMessages, total] = await Promise.all([
      prisma.scheduledMessage.findMany({
        where,
        include: {
          creator: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          conversation: {
            select: {
              id: true,
              subject: true,
              channel: true,
              contact: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
            },
          },
        },
        orderBy: { scheduledFor: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.scheduledMessage.count({ where }),
    ])

    return {
      scheduledMessages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Get a single scheduled message
   */
  async getScheduledMessage(tenantId: string, scheduledMessageId: string) {
    const scheduledMessage = await prisma.scheduledMessage.findFirst({
      where: {
        id: scheduledMessageId,
        tenantId,
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        conversation: {
          select: {
            id: true,
            subject: true,
            channel: true,
            contact: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    })

    if (!scheduledMessage) {
      throw new Error('Scheduled message not found')
    }

    return scheduledMessage
  }

  /**
   * Cancel a scheduled message
   */
  async cancelScheduledMessage(tenantId: string, userId: string, scheduledMessageId: string) {
    const scheduledMessage = await prisma.scheduledMessage.findFirst({
      where: {
        id: scheduledMessageId,
        tenantId,
        status: 'pending', // Can only cancel pending messages
      },
    })

    if (!scheduledMessage) {
      throw new Error('Scheduled message not found or already processed')
    }

    const cancelled = await prisma.scheduledMessage.update({
      where: { id: scheduledMessageId },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    logger.info(
      {
        scheduledMessageId,
        cancelledBy: userId,
        tenantId,
      },
      'Scheduled message cancelled'
    )

    return cancelled
  }

  /**
   * Send a scheduled message (called by cron/polling job)
   * This is the core method that actually sends the message when the time comes
   */
  async sendScheduledMessage(scheduledMessageId: string) {
    const scheduledMessage = await prisma.scheduledMessage.findFirst({
      where: {
        id: scheduledMessageId,
        status: 'pending',
      },
      include: {
        conversation: {
          include: {
            chatwootConnection: true,
          },
        },
      },
    })

    if (!scheduledMessage) {
      throw new Error('Scheduled message not found or already processed')
    }

    try {
      // Parse stored attachments back to AttachmentInput format
      const attachments = scheduledMessage.attachments as any[] | null
      const attachmentInputs: AttachmentInput[] | undefined = attachments?.map((a) => ({
        key: a.key,
        filename: a.name,
        contentType: a.contentType,
        size: a.size,
      }))

      // Send the message using existing sendMessage logic
      const message = await this.sendMessage(
        scheduledMessage.tenantId,
        scheduledMessage.createdBy,
        scheduledMessage.conversationId,
        {
          content: scheduledMessage.content,
          htmlContent: scheduledMessage.htmlContent || undefined,
          attachments: attachmentInputs,
          emailConnectionId: scheduledMessage.emailConnectionId || undefined,
          isPrivate: false, // Scheduled messages are always public
        }
      )

      // Mark as sent
      await prisma.scheduledMessage.update({
        where: { id: scheduledMessageId },
        data: {
          status: 'sent',
          sentAt: new Date(),
          messageId: message.id,
        },
      })

      logger.info(
        {
          scheduledMessageId,
          messageId: message.id,
          conversationId: scheduledMessage.conversationId,
        },
        'Scheduled message sent successfully'
      )

      return message
    } catch (error) {
      // Mark as failed
      await prisma.scheduledMessage.update({
        where: { id: scheduledMessageId },
        data: {
          status: 'failed',
          failedAt: new Date(),
          failureReason: error instanceof Error ? error.message : 'Unknown error',
        },
      })

      logger.error(
        {
          scheduledMessageId,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to send scheduled message'
      )

      throw error
    }
  }

  /**
   * Get pending scheduled messages that are due
   * Called by the polling job to find messages to send
   */
  async getPendingScheduledMessages(limit: number = 10) {
    return prisma.scheduledMessage.findMany({
      where: {
        status: 'pending',
        scheduledFor: { lte: new Date() },
      },
      orderBy: { scheduledFor: 'asc' },
      take: limit,
    })
  }
}

export const inboxService = new InboxService()
