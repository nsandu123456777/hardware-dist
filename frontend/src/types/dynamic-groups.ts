/**
 * Dynamic Group Types
 *
 * TypeScript types for filter-based dynamic groups (corporate-only feature).
 */

// ============================================
// Filter Types
// ============================================

export type FilterOperator = 'equals' | 'notEquals' | 'contains' | 'in' | 'notIn'

export interface FilterRule {
  field: string // e.g., 'role', 'branchId', 'department', 'position'
  operator: FilterOperator
  value: string | string[]
}

export interface DynamicGroupFilterRules {
  rules: FilterRule[]
  logic?: 'AND' | 'OR' // Default: AND
}

// ============================================
// Member Types
// ============================================

export interface DynamicGroupMemberUser {
  id: string
  name: string
  email?: string
  avatarUrl?: string | null
  branchId?: string | null
  branchName?: string | null
  role?: string
}

export interface DynamicGroupMember {
  id: string
  groupId: string
  userId: string
  addedAt: string
  lastReadAt?: string | null
  user?: DynamicGroupMemberUser
}

// ============================================
// Group Types
// ============================================

export interface DynamicGroupCreator {
  id: string
  name: string
  email: string
}

export interface DynamicGroup {
  id: string
  tenantId: string
  name: string
  description?: string | null
  filterRules: DynamicGroupFilterRules
  createdBy: string
  createdAt: string
  updatedAt: string
  creator?: DynamicGroupCreator
  members?: DynamicGroupMember[]
  lastMessage?: DynamicGroupMessage | null
  unreadCount?: number
  memberCount?: number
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
export interface DynamicGroupMessageAttachment {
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
export interface DynamicGroupMessageAttachmentInput {
  key: string
  name: string
  type: string
  size: number
  width?: number
  height?: number
  duration?: number
}

export interface DynamicGroupMessageSender {
  id: string
  name: string
  avatarUrl?: string | null
}

export interface DynamicGroupMessage {
  id: string
  groupId: string
  senderId: string
  content: string
  attachments?: DynamicGroupMessageAttachment[] | null
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
  isDeleted?: boolean
  editedAt?: string | null
  canEdit?: boolean
  sender?: DynamicGroupMessageSender
}

// ============================================
// Input Types
// ============================================

export interface CreateDynamicGroupData {
  name: string
  description?: string
  filterRules: DynamicGroupFilterRules
}

export interface UpdateDynamicGroupData {
  name?: string
  description?: string | null
  filterRules?: DynamicGroupFilterRules
}

export interface SendDynamicGroupMessageData {
  content: string
  attachments?: DynamicGroupMessageAttachmentInput[]
}

export interface GetDynamicGroupMessagesParams {
  limit?: number
  before?: string
}

// ============================================
// WebSocket Event Types
// ============================================

export interface DynamicGroupMessageEvent {
  groupId: string
  message: DynamicGroupMessage
}

export interface DynamicGroupUpdatedEvent {
  groupId: string
  group: DynamicGroup
}

export interface DynamicGroupMembersChangedEvent {
  groupId: string
  action: 'added' | 'removed' | 'synced'
  userIds: string[]
}

export interface DynamicGroupMessageDeletedEvent {
  groupId: string
  messageId: string
}

export interface DynamicGroupTypingEvent {
  groupId: string
  userId: string
}

// ============================================
// Filter Preview Types
// ============================================

export interface FilterPreviewResult {
  matchedUsers: DynamicGroupMemberUser[]
  totalCount: number
}
