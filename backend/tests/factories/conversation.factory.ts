/**
 * Conversation Factory
 *
 * Fishery factory for creating test Conversation data.
 * Requires explicit tenantId to enforce multi-tenant isolation testing.
 */

import { Factory } from 'fishery'
import { Conversation, ConversationChannel, ConversationStatus } from '../../src/generated/prisma/client.js'
import { getPrismaClient } from '../helpers/test-database.js'

/**
 * Conversation factory for building test data
 *
 * IMPORTANT: tenantId is REQUIRED and has no default.
 * This forces test writers to be explicit about tenant context,
 * catching isolation bugs early.
 *
 * Usage:
 * - Build: conversationFactory.build({ tenantId: 'tenant-1' })
 * - Create: await createConversation({ tenantId: 'tenant-1' })
 * - With contact: await createConversation({ tenantId: 'tenant-1', contactId: 'contact-1' })
 */
export const conversationFactory = Factory.define<Conversation>(({ sequence }) => ({
  id: `conv-${sequence}`,
  tenantId: '', // REQUIRED - must be provided explicitly
  channel: ConversationChannel.email,
  status: ConversationStatus.open,
  subject: `Conversation ${sequence}`,
  contactId: null,
  assignedTo: null,
  lastMessageAt: new Date(),
  unreadCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
  senderEmail: null,
  senderPhone: null,
  senderName: null,
  emailConnectionId: null,
  emailThreadId: null,
  lastEmailId: null,
  chatwootConnectionId: null,
  externalConversationId: null,
  externalInboxId: null,
  externalProvider: null,
  deletedAt: null,
  deletedBy: null,
}))

/**
 * Create and persist a Conversation to the database
 *
 * @param overrides - Conversation data (tenantId is REQUIRED)
 * @returns Promise<Conversation> - The created Conversation record
 * @throws Error if tenantId is not provided or empty
 */
export async function createConversation(
  overrides: Partial<Conversation> & { tenantId: string }
): Promise<Conversation> {
  if (!overrides.tenantId) {
    throw new Error('tenantId is required when creating a Conversation')
  }

  const data = conversationFactory.build(overrides)
  const prisma = getPrismaClient()
  return prisma.conversation.create({ data })
}
