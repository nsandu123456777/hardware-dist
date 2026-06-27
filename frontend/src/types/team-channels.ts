/**
 * Team Channel Types
 *
 * TypeScript types for the internal team channels feature (Slack-style messaging).
 */

// ============================================
// Enums
// ============================================

export type TeamChannelRole = 'owner' | 'admin' | 'member'
export type ChannelNotificationPref = 'all' | 'mentions' | 'none'
export type TeamChannelType = 'public' | 'private' | 'branch' | 'dynamic'

// ============================================
// Channel Types
// ============================================

export interface TeamChannelMemberUser {
  id: string
  name: string
  email?: string
  avatarUrl?: string | null
}

export interface TeamChannelMember {
  id: string
  channelId: string
  userId: string
  role: TeamChannelRole
  notificationPref: ChannelNotificationPref
  joinedAt: string
  user?: TeamChannelMemberUser
}

export interface TeamChannelOwner {
  id: string
  name: string
  email: string
}

export interface TeamChannelBranch {
  id: string
  name: string
  code: string
}

export interface TeamChannel {
  id: string
  tenantId: string
  name: string
  description?: string | null
  isPrivate: boolean
  channelType: TeamChannelType
  ownerId: string
  branchId?: string | null
  filterRules?: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
  owner?: TeamChannelOwner
  branch?: TeamChannelBranch | null
  members?: TeamChannelMember[]
  unreadCount?: number
  _count?: {
    messages?: number
    members?: number
  }
}

// ============================================
// Message Types
// ============================================

/**
 * Attachment as received from API (includes signed URL for display)
 */
export interface MessageAttachment {
  key: string // Storage key
  url: string // Signed URL for display
  name: string
  contentType: string // MIME type (e.g., 'image/jpeg')
  size: number
  width?: number
  height?: number
  duration?: number
  expiresAt?: string // URL expiration timestamp (ISO 8601)
}

/**
 * Attachment as sent to API (key only, no URL)
 */
export interface MessageAttachmentInput {
  key: string // Storage key
  name: string
  type: string
  size: number
  width?: number
  height?: number
  duration?: number
}

export interface MessageSender {
  id: string
  name: string
  avatarUrl?: string | null
}

export interface TeamChannelMessage {
  id: string
  channelId: string
  senderId: string
  content: string
  attachments?: MessageAttachment[] | null
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
  isDeleted?: boolean
  editedAt?: string | null
  canEdit?: boolean
  sender?: MessageSender
}

// ============================================
// Input Types
// ============================================

export interface CreateTeamChannelData {
  name: string
  description?: string
  isPrivate?: boolean
  channelType?: TeamChannelType
  branchId?: string // For creating branch channels
  filterRules?: Record<string, unknown> // For dynamic channels
  initialMemberIds?: string[]
}

export interface UpdateTeamChannelData {
  name?: string
  description?: string | null
}

export interface SendChannelMessageData {
  content: string
  attachments?: MessageAttachmentInput[]
}

export interface AddChannelMembersData {
  userIds: string[]
}

export interface UpdateMemberRoleData {
  role: 'admin' | 'member'
}

export interface UpdateNotificationPrefData {
  notificationPref: ChannelNotificationPref
}

export interface GetMessagesParams {
  limit?: number
  before?: string
}

// ============================================
// WebSocket Event Types
// ============================================

export interface ChannelMessageEvent {
  channelId: string
  message: TeamChannelMessage
}

export interface ChannelUpdatedEvent {
  channelId: string
  channel: TeamChannel
}

export interface ChannelDeletedEvent {
  channelId: string
}

export interface ChannelMembersChangedEvent {
  channelId: string
  action: 'added' | 'removed' | 'left' | 'joined' | 'role_changed'
  userIds: string[]
}

export interface ChannelMemberAddedEvent {
  channelId: string
  channelName: string
}

export interface ChannelMemberRemovedEvent {
  channelId: string
}

export interface ChannelMessageDeletedEvent {
  channelId: string
  messageId: string
}

export interface ChannelTypingEvent {
  channelId: string
  userId: string
}
