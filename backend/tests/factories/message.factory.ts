/**
 * Message Factory
 *
 * Fishery factory for creating test Message data.
 * Requires explicit conversationId (FK constraint).
 */

import { Factory } from 'fishery'
import { Message, MessageDirection, ConversationChannel } from '../../src/generated/prisma/client.js'
import { getPrismaClient } from '../helpers/test-database.js'

/**
 * Message factory for building test data
 *
 * IMPORTANT: conversationId is REQUIRED and has no default.
 * This ensures messages are always associated with a valid conversation.
 *
 * Usage:
 * - Build: messageFactory.build({ conversationId: 'conv-1', direction: 'inbound' })
 * - Create: await createMessage({ conversationId: 'conv-1', direction: 'inbound' })
 */
export const messageFactory = Factory.define<Message>(({ sequence }) => ({
  id: `message-${sequence}`,
  conversationId: '', // REQUIRED - must be provided explicitly
  direction: MessageDirection.inbound,
  channel: ConversationChannel.email,
  content: `Message content ${sequence}. Lorem ipsum dolor sit amet, consectetur adipiscing elit.`,
  sentBy: null, // null for inbound messages, userId for outbound
  createdAt: new Date(),
  attachments: null,
  emailHeaders: null,
  emailMessageId: null,
  externalMessageId: null,
}))

/**
 * Create and persist a Message to the database
 *
 * @param overrides - Message data (conversationId is REQUIRED)
 * @returns Promise<Message> - The created Message record
 * @throws Error if conversationId is not provided or empty
 */
export async function createMessage(overrides: Partial<Message> & { conversationId: string }): Promise<Message> {
  if (!overrides.conversationId) {
    throw new Error('conversationId is required when creating a Message')
  }

  const data = messageFactory.build(overrides)
  const prisma = getPrismaClient()
  return prisma.message.create({ data })
}
