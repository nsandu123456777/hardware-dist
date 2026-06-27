/**
 * Direct Message Types
 *
 * TypeScript types for 1:1 direct messages and group chats.
 */

// ============================================
// Enums
// ============================================

export type DirectConversationType = 'direct' | 'group'

// ============================================
// Participant Types
// ============================================

export interface DirectConversationParticipantUser {
  id: string
  name: string
  email?: string
  avatarUrl?: string | null
  branchId?: string | null
  branchName?: string | null
}

export interface DirectConversationParticipant {
  id: string
  conversationId: string
  userId: string
  joinedAt: string
  lastReadAt?: string | null
  leftAt?: string | null
  user?: DirectConversationParticipantUser
}

// ============================================
// Conversation Types
// ============================================

export interface DirectConversationCreator {
  id: string
  name: string
  email: string
}

export interface DirectConversation {
  id: string
  tenantId: string
  type: DirectConversationType
  name?: string | null // Only for group chats
  createdBy: string
  createdAt: string
  updatedAt: string
  creator?: DirectConversationCreator
  participants?: DirectConversationParticipant[]
  lastMessage?: DirectMessage | null
  unreadCount?: number
  _count?: {
    messages?: number
    participants?: number
  }
}

// ============================================
// Message Types
// ============================================

/**
 * Attachment as received from API (includes signed URL for display)
 */
export interface DirectMessageAttachment {
  key: string
  url: string
  name: string
  contentType: string
  size: number
  width?: number
  height?: number
  duration?: number
  expiresAt?: string
}

/**
 * Attachment as sent to API (key only, no URL)
 */
export interface DirectMessageAttachmentInput {
  key: string
  name: string
  type: string
  size: number
  width?: number
  height?: number
  duration?: number
}

export interface DirectMessageSender {
  id: string
  name: string
  avatarUrl?: string | null
}

export interface DirectMessage {
  id: string
  conversationId: string
  senderId: string
  content: string
  attachments?: DirectMessageAttachment[] | null
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
  isDeleted?: boolean
  editedAt?: string | null
  readBy?: string[]
  canEdit?: boolean
  sender?: DirectMessageSender
}

// ============================================
// Input Types
// ============================================

export interface CreateDirectConversationData {
  type: DirectConversationType
  name?: string // Only for group chats
  participantIds: string[] // User IDs to include (excluding self)
}

export interface SendDirectMessageData {
  content: string
  attachments?: DirectMessageAttachmentInput[]
}

export interface AddParticipantsData {
  userIds: string[]
}

export interface GetDirectMessagesParams {
  limit?: number
  before?: string
}

// ============================================
// WebSocket Event Types
// ============================================

export interface DirectMessageEvent {
  conversationId: string
  message: DirectMessage
}

export interface DirectConversationUpdatedEvent {
  conversationId: string
  conversation: DirectConversation
}

export interface DirectMessageDeletedEvent {
  conversationId: string
  messageId: string
}

export interface DirectMessageReadEvent {
  conversationId: string
  messageId: string
  userId: string
}

export interface DirectTypingEvent {
  conversationId: string
  userId: string
}
