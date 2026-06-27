import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import api from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { ApiResponse } from '@/types/api'
import { toast } from 'sonner'

// Types (all Chatwoot channels)
export type ConversationChannel = 'email' | 'sms' | 'whatsapp' | 'chat' | 'instagram' | 'facebook' | 'telegram'
export type ConversationStatus = 'pending' | 'open' | 'closed' | 'archived'
export type MessageDirection = 'inbound' | 'outbound'
export type AssignmentFilter = 'mine' | 'unassigned' | 'all'
export type SortOption = 'newest' | 'oldest' | 'unread'

// Types for contact matching conflicts
export interface ConflictCandidate {
  contactId: string
  matchedBy: 'email' | 'phone'
  contact: {
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  }
}

export interface ContactConflict {
  conversationId: string
  reason: string
  candidates: ConflictCandidate[]
}

export interface Contact {
  id: string
  firstName: string
  lastName: string
  email: string | null
  phone?: string | null
  company?: {
    id: string
    name: string
  } | null
}

export interface User {
  id: string
  firstName: string
  lastName: string
  email?: string
}

export interface MessageAttachment {
  name: string
  size: number
  contentType: string
  url: string // Signed URL for display (always present in response)
  thumbUrl?: string // Thumbnail for images/videos
  key?: string // Storage key (present for outbound messages)
  expiresAt?: string // URL expiration timestamp (ISO 8601)
}

export interface Message {
  id: string
  conversationId: string
  direction: MessageDirection
  channel: ConversationChannel
  content: string
  sentBy: string | null
  createdAt: string
  sender?: User | null
  attachments?: MessageAttachment[]
  isPrivate?: boolean
  isDeleted?: boolean
  deletedAt?: string | null
  deletedBy?: string | null
}

export type ConversationActivityType = 'quote_event' | 'meeting'
export type QuoteEventType = 'sent' | 'viewed' | 'accepted' | 'rejected' | 'comment'
export type MeetingStatusType = 'scheduled' | 'completed' | 'cancelled' | 'no_show'

export interface ConversationActivity {
  id: string
  type: ConversationActivityType
  subject: string
  description: string | null
  createdAt: string
  // Quote-specific fields
  quoteEventType: QuoteEventType | null
  quoteId: string | null
  quote?: {
    id: string
    quoteNumber: string
    total: number
    currency: string
  } | null
  // Meeting-specific fields
  meetingStatus: MeetingStatusType | null
  meetingStartTime: string | null
  meetingEndTime: string | null
  meetingLocation: string | null
  meetingLink: string | null
  owner?: User | null
}

export interface EmailConnectionInfo {
  id: string
  emailAddress: string
  name: string
  provider?: string
}

// Automotive inquiry types for AI classification
export type AutomotiveInquiryType =
  | 'VEHICLE_INQUIRY'
  | 'GENERAL_INQUIRY'
  | 'PRICE_INQUIRY'
  | 'AVAILABILITY_INQUIRY'
  | 'TEST_DRIVE_REQUEST'
  | 'TRADE_IN_INQUIRY'
  | 'FINANCE_INQUIRY'
  | 'SERVICE_INQUIRY'
  | 'PARTS_INQUIRY'
  | 'COMPLAINT'
  | 'NEGOTIATION'
  | 'READY_TO_BUY'
  | 'FOLLOW_UP'
  | 'OTHER'

// AI classification context for automotive conversations
export interface ConversationAutomotiveContext {
  inquiryType: AutomotiveInquiryType | null
  confidence: number | null
  hasTradeIn: boolean
  wantsTestDrive: boolean
  interestedMake: string | null
  interestedModel: string | null
  // Extended context (only in full conversation view)
  interestedVehicle?: {
    id: string
    make: string
    model: string
    year: number
    stockNumber: string | null
    listPrice: number | null
  } | null
  routedToBranch?: {
    id: string
    name: string
  } | null
  routedToUser?: {
    id: string
    firstName: string
    lastName: string
  } | null
}

export type ConversationWorkflow = 'quoting' | 'recruitment'

export interface Conversation {
  id: string
  tenantId: string
  channel: ConversationChannel
  status: ConversationStatus
  subject: string | null
  contactId: string | null
  assignedTo: string | null
  emailConnectionId?: string | null
  lastMessageAt: string | null
  unreadCount: number
  createdAt: string
  updatedAt: string
  senderEmail?: string | null
  senderName?: string | null
  contact?: Contact | null
  assignee?: User | null
  emailConnection?: EmailConnectionInfo | null
  messages?: Message[]
  activities?: ConversationActivity[]
  tags: Array<{ id: string; name: string; color: string }>
  folders: Array<{ id: string; name: string; color: string }>
  // AI classification context (populated for automotive tenants)
  automotiveContext?: ConversationAutomotiveContext | null
  // Phase R.4: derived from the intake email this conversation landed on.
  workflow?: ConversationWorkflow | null
}

export interface CreateConversationData {
  channel: ConversationChannel
  subject?: string | null
  contactId?: string | null
  assignedTo?: string | null
  emailConnectionId?: string | null // For email conversations, specifies which email account to use
}

export interface UpdateConversationData {
  status?: ConversationStatus
  subject?: string | null
  assignedTo?: string | null
  contactId?: string | null
}

export interface CreateMessageData {
  content: string
  channel?: ConversationChannel
  htmlContent?: string
  attachments?: Array<{
    key: string
    filename: string
    contentType: string
    size: number
  }>
  isPrivate?: boolean
  mentions?: string[]
  emailConnectionId?: string
}

export interface ConversationListParams {
  page?: number
  limit?: number
  status?: ConversationStatus
  channel?: ConversationChannel
  contactId?: string
  assignedTo?: string
  assignment?: AssignmentFilter
  search?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  folderId?: string
  tagId?: string
  workflow?: ConversationWorkflow
  // Phase R.9 — quoting-workflow secondary sub-filter.
  workflowType?: 'inquiry' | 'correspondence' | 'all'
  // Phase R.10 — recruitment-workflow stage chip.
  recruitmentStage?:
    | 'all'
    | 'pending_review'
    | 'called_in'
    | 'awaiting_assessment'
    | 'booked'
    | 'manpower'
    | 'rejected'
    | 'range_bookings'
  // R.15 — read-state sub-filter (unread / all / read). Default 'unread'.
  readState?: 'unread' | 'all' | 'read'
}

export interface InboxStats {
  pending: number
  open: number
  closed: number
  unread: number
  total: number
  mine: number
  unassigned: number
}

// Query keys
export const inboxKeys = {
  all: ['inbox'] as const,
  conversations: () => [...inboxKeys.all, 'conversations'] as const,
  conversationsList: (params?: ConversationListParams) => [...inboxKeys.conversations(), 'list', params] as const,
  conversation: (id: string) => [...inboxKeys.conversations(), id] as const,
  messages: (conversationId: string) => [...inboxKeys.conversation(conversationId), 'messages'] as const,
  stats: () => [...inboxKeys.all, 'stats'] as const,
  contactChannels: (contactId: string) => [...inboxKeys.all, 'contact-channels', contactId] as const,
}

// ============================================
// Conversation Hooks
// ============================================

interface ConversationsListResponse {
  success: boolean
  data: {
    conversations: Conversation[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }
}

export function useConversations(params?: ConversationListParams) {
  return useQuery({
    queryKey: inboxKeys.conversationsList(params),
    queryFn: async () => {
      const response = await api.get<ConversationsListResponse>('/inbox/conversations', { params })
      return {
        conversations: response.data.data.conversations,
        pagination: response.data.data.pagination,
      }
    },
    // R.13: poll every 5s so the inbox stays current even when WebSocket
    // doesn't fire (recruitment state-machine transitions append outbound
    // emails server-side without surfacing a WS event to the client).
    refetchInterval: 5000,
  })
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: inboxKeys.conversation(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ conversation: Conversation }>>(`/inbox/conversations/${id}`)
      return response.data.data.conversation
    },
    enabled: !!id,
    staleTime: 10000, // WebSocket handles real-time updates
  })
}

export function useCreateConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateConversationData) => {
      const response = await api.post<ApiResponse<{ conversation: Conversation }>>('/inbox/conversations', data)
      return response.data.data.conversation
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
    },
  })
}

export function useUpdateConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateConversationData }) => {
      const response = await api.patch<ApiResponse<{ conversation: Conversation }>>(`/inbox/conversations/${id}`, data)
      return response.data.data.conversation
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversation(id) })
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
    },
  })
}

interface DeleteConversationContext {
  previousConversations: Conversation[] | undefined
  previousStats: InboxStats | undefined
}

/**
 * Delete a conversation with confirmation dialog
 * Uses optimistic update with rollback on error
 */
export function useDeleteConversation() {
  const queryClient = useQueryClient()

  return useMutation<void, Error, string, DeleteConversationContext>({
    mutationFn: async (id: string) => {
      await api.delete(`/inbox/conversations/${id}`)
    },
    onMutate: async (conversationId) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: inboxKeys.conversations() })
      await queryClient.cancelQueries({ queryKey: inboxKeys.stats() })

      // Snapshot - handle both possible response structures
      const conversationsData = queryClient.getQueryData<{ conversations: Conversation[] } | Conversation[]>(
        inboxKeys.conversationsList()
      )

      const previousConversations = Array.isArray(conversationsData)
        ? conversationsData
        : conversationsData?.conversations

      const previousStats = queryClient.getQueryData<InboxStats>(inboxKeys.stats())

      // Optimistically remove conversation from all conversation list queries
      type ConversationListCache = Conversation[] | { conversations: Conversation[]; total?: number }
      queryClient.setQueriesData<ConversationListCache>(
        { queryKey: inboxKeys.conversations() },
        (old: ConversationListCache | undefined) => {
          if (!old) return old

          // Handle array format
          if (Array.isArray(old)) {
            return old.filter((c: Conversation) => c.id !== conversationId)
          }

          // Handle object with conversations array
          if (old.conversations && Array.isArray(old.conversations)) {
            return {
              ...old,
              conversations: old.conversations.filter((c: Conversation) => c.id !== conversationId),
              total: old.total ? old.total - 1 : old.conversations.length - 1,
            }
          }

          return old
        }
      )

      return { previousConversations, previousStats }
    },
    onError: (err, _conversationId, context) => {
      // Rollback
      if (context?.previousConversations) {
        queryClient.setQueryData(inboxKeys.conversationsList(), {
          conversations: context.previousConversations,
        })
      }
      toast.error('Failed to delete conversation', {
        description: err.message,
        duration: 4000,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
      toast('Conversation deleted', {
        duration: 2000,
      })
    },
  })
}

// ============================================
// Message Hooks
// ============================================

interface SendMessageContext {
  previousConversation: Conversation | undefined
}

interface SendMessageVariables {
  conversationId: string
  data: CreateMessageData
  /** Current user info for optimistic message - passed from component */
  sender?: { id: string; firstName: string; lastName: string }
  /** Conversation channel for optimistic message */
  channel?: ConversationChannel
}

export function useSendMessage() {
  const queryClient = useQueryClient()

  return useMutation<Message, Error, SendMessageVariables, SendMessageContext>({
    mutationFn: async ({ conversationId, data }) => {
      const response = await api.post<ApiResponse<{ message: Message }>>(
        `/inbox/conversations/${conversationId}/messages`,
        data
      )
      return response.data.data.message
    },

    // Optimistic update - runs BEFORE API call for instant UI feedback
    onMutate: async ({ conversationId, data, sender, channel }) => {
      // Cancel any outgoing refetches to prevent overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: inboxKeys.conversation(conversationId) })

      // Snapshot previous conversation state for rollback on error
      const previousConversation = queryClient.getQueryData<Conversation>(inboxKeys.conversation(conversationId))

      // Create optimistic message
      const optimisticMessage: Message = {
        id: `optimistic-${Date.now()}`,
        conversationId,
        direction: 'outbound',
        channel: channel || previousConversation?.channel || 'email',
        content: data.content,
        sentBy: sender?.id || null,
        createdAt: new Date().toISOString(),
        sender: sender ? { id: sender.id, firstName: sender.firstName, lastName: sender.lastName } : null,
        attachments: data.attachments?.map((att) => ({
          name: att.filename,
          size: att.size,
          contentType: att.contentType,
          url: '',
          key: att.key,
        })),
      }

      // Optimistically add message to conversation cache
      queryClient.setQueryData<Conversation>(inboxKeys.conversation(conversationId), (old) => {
        if (!old) return old
        return {
          ...old,
          messages: [...(old.messages || []), optimisticMessage],
          lastMessageAt: optimisticMessage.createdAt,
        }
      })

      // Return context for potential rollback
      return { previousConversation }
    },

    // On error, roll back to previous state
    onError: (_error, { conversationId }, context) => {
      if (context?.previousConversation) {
        queryClient.setQueryData(inboxKeys.conversation(conversationId), context.previousConversation)
      }
    },

    // Always refetch after error or success to ensure consistency
    onSettled: (_, __, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversation(conversationId) })
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
    },
  })
}

interface DeleteMessageContext {
  previousConversation: Conversation | undefined
}

interface DeleteMessageVariables {
  conversationId: string
  messageId: string
}

/**
 * Delete a message with undo toast (5s window)
 *
 * The API call is delayed 5 seconds. If user clicks "Undo" within that window,
 * the deletion is cancelled. After 5s, the API is called.
 */
export function useDeleteMessage() {
  const queryClient = useQueryClient()

  // Track pending deletions for undo
  const pendingDeletions = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  return useMutation<void, Error, DeleteMessageVariables, DeleteMessageContext>({
    mutationFn: async ({ conversationId, messageId }) => {
      // Delay actual API call by 5 seconds for undo window
      await new Promise<void>((resolve, reject) => {
        const timeoutId = setTimeout(async () => {
          try {
            await api.delete(`/inbox/conversations/${conversationId}/messages/${messageId}`)
            pendingDeletions.current.delete(messageId)
            resolve()
          } catch (error) {
            reject(error)
          }
        }, 5000)

        pendingDeletions.current.set(messageId, timeoutId)
      })
    },
    onMutate: async ({ conversationId, messageId }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({
        queryKey: inboxKeys.conversation(conversationId),
      })

      // Snapshot previous conversation
      const previousConversation = queryClient.getQueryData<Conversation>(inboxKeys.conversation(conversationId))

      // Optimistically update - mark as deleted
      queryClient.setQueryData<Conversation>(inboxKeys.conversation(conversationId), (old) => {
        if (!old) return old
        return {
          ...old,
          messages: old.messages?.map((m) => (m.id === messageId ? { ...m, isDeleted: true } : m)),
        }
      })

      // Show undo toast
      toast('Message deleted', {
        description: 'Click Undo to restore',
        action: {
          label: 'Undo',
          onClick: () => {
            // Cancel the pending API call
            const timeout = pendingDeletions.current.get(messageId)
            if (timeout) {
              clearTimeout(timeout)
              pendingDeletions.current.delete(messageId)
            }

            // Restore the message
            queryClient.setQueryData<Conversation>(inboxKeys.conversation(conversationId), (old) => {
              if (!old) return old
              return {
                ...old,
                messages: old.messages?.map((m) => (m.id === messageId ? { ...m, isDeleted: false } : m)),
              }
            })

            toast('Message restored')
          },
        },
        duration: 5000,
      })

      return { previousConversation }
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousConversation) {
        queryClient.setQueryData(inboxKeys.conversation(variables.conversationId), context.previousConversation)
      }
      toast.error('Failed to delete message', {
        description: err.message,
      })
    },
  })
}

// ============================================
// Stats Hook
// ============================================

interface StatsResponse {
  success: boolean
  data: {
    stats: InboxStats
  }
}

export function useInboxStats() {
  return useQuery({
    queryKey: inboxKeys.stats(),
    queryFn: async () => {
      const response = await api.get<StatsResponse>('/inbox/stats')
      return response.data.data.stats
    },
  })
}

// ============================================
// Email Connections Hook
// ============================================

export interface InboxEmailConnection {
  id: string
  emailAddress: string
  name: string
  provider: 'gmail' | 'outlook' | 'imap'
  isDefault: boolean
  isPersonal: boolean
}

interface EmailConnectionsResponse {
  success: boolean
  data: {
    connections: InboxEmailConnection[]
  }
}

/**
 * Get available email connections for sending from inbox
 */
export function useInboxEmailConnections() {
  return useQuery({
    queryKey: [...inboxKeys.all, 'email-connections'] as const,
    queryFn: async () => {
      const response = await api.get<EmailConnectionsResponse>('/inbox/email-connections')
      return response.data.data.connections
    },
  })
}

// ============================================
// Available Channels Hook
// ============================================

export interface AvailableChannel {
  type: ConversationChannel
  name: string
  identifier?: string
  icon: string
}

interface AvailableChannelsResponse {
  success: boolean
  data: {
    channels: AvailableChannel[]
  }
}

/**
 * Get available channels for composing new conversations
 */
export function useAvailableChannels() {
  return useQuery({
    queryKey: [...inboxKeys.all, 'available-channels'] as const,
    queryFn: async () => {
      const response = await api.get<AvailableChannelsResponse>('/inbox/available-channels')
      return response.data.data.channels
    },
  })
}

// ============================================
// Contact Channels Hook
// ============================================

interface ContactChannelsResponse {
  success: boolean
  data: {
    channels: string[]
  }
}

/**
 * Get all channels where contact has conversations
 */
export function useContactChannels(contactId: string | null | undefined) {
  return useQuery({
    queryKey: contactId ? inboxKeys.contactChannels(contactId) : ['inbox', 'contact-channels', 'none'],
    queryFn: async () => {
      if (!contactId) return { channels: [] }
      const response = await api.get<ContactChannelsResponse>(`/inbox/contacts/${contactId}/channels`)
      return response.data.data
    },
    enabled: !!contactId,
    staleTime: 5 * 60 * 1000, // 5 minutes - channels don't change often
  })
}

// ============================================
// Contact Linking Hooks
// ============================================

/**
 * Link a contact to a conversation
 */
export function useLinkContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ conversationId, contactId }: { conversationId: string; contactId: string }) => {
      await api.post(`/inbox/conversations/${conversationId}/link-contact`, { contactId })
    },
    onSuccess: (_, variables) => {
      // Invalidate conversation to refresh contact data
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversation(variables.conversationId) })
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
    },
  })
}

/**
 * Unlink a contact from a conversation
 */
export function useUnlinkContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (conversationId: string) => {
      await api.delete(`/inbox/conversations/${conversationId}/link-contact`)
    },
    onSuccess: (_, conversationId) => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversation(conversationId) })
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
    },
  })
}

// ============================================
// Scheduled Messages
// ============================================

export type ScheduledMessageStatus = 'pending' | 'sent' | 'cancelled' | 'failed'

export interface ScheduledMessageAttachment {
  key: string
  filename: string
  contentType: string
  size: number
}

export interface ScheduledMessage {
  id: string
  conversationId: string
  channel: ConversationChannel
  content: string
  htmlContent?: string
  attachments?: ScheduledMessageAttachment[]
  scheduledFor: string
  status: ScheduledMessageStatus
  createdBy: string
  createdAt: string
  sentAt?: string
  cancelledAt?: string
  failedAt?: string
  failureReason?: string
  creator?: {
    id: string
    firstName: string
    lastName: string
  }
  conversation?: {
    id: string
    subject: string | null
    channel: ConversationChannel
    contact?: {
      id: string
      firstName: string
      lastName: string
      email: string | null
    }
  }
}

export interface CreateScheduledMessageData {
  conversationId: string
  content: string
  htmlContent?: string
  attachments?: Array<{
    key: string
    filename: string
    contentType: string
    size: number
  }>
  scheduledFor: string
  emailConnectionId?: string
}

export interface ScheduledMessagesListParams {
  conversationId?: string
  status?: ScheduledMessageStatus
  page?: number
  limit?: number
}

// Query keys for scheduled messages
export const scheduledMessageKeys = {
  all: ['scheduled-messages'] as const,
  list: (params?: ScheduledMessagesListParams) => [...scheduledMessageKeys.all, 'list', params] as const,
  detail: (id: string) => [...scheduledMessageKeys.all, id] as const,
  forConversation: (conversationId: string) => [...scheduledMessageKeys.all, 'conversation', conversationId] as const,
}

interface ScheduledMessagesListResponse {
  success: boolean
  data: {
    scheduledMessages: ScheduledMessage[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }
}

/**
 * List scheduled messages with optional filters
 */
export function useScheduledMessages(params?: ScheduledMessagesListParams) {
  return useQuery({
    queryKey: scheduledMessageKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ScheduledMessagesListResponse>('/inbox/scheduled-messages', { params })
      return {
        scheduledMessages: response.data.data.scheduledMessages,
        pagination: response.data.data.pagination,
      }
    },
  })
}

/**
 * Get scheduled messages for a specific conversation
 */
export function useConversationScheduledMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: conversationId ? scheduledMessageKeys.forConversation(conversationId) : ['scheduled-messages', 'none'],
    queryFn: async () => {
      if (!conversationId) return { scheduledMessages: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }
      const response = await api.get<ScheduledMessagesListResponse>('/inbox/scheduled-messages', {
        params: { conversationId, status: 'pending' },
      })
      return {
        scheduledMessages: response.data.data.scheduledMessages,
        pagination: response.data.data.pagination,
      }
    },
    enabled: !!conversationId,
    refetchInterval: 30000, // Refresh every 30 seconds to check for sent/failed messages
  })
}

/**
 * Create a scheduled message
 */
export function useCreateScheduledMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateScheduledMessageData) => {
      const response = await api.post<ApiResponse<{ scheduledMessage: ScheduledMessage }>>(
        '/inbox/scheduled-messages',
        data
      )
      return response.data.data.scheduledMessage
    },
    onSuccess: (scheduledMessage) => {
      queryClient.invalidateQueries({ queryKey: scheduledMessageKeys.all })
      queryClient.invalidateQueries({ queryKey: scheduledMessageKeys.forConversation(scheduledMessage.conversationId) })
      toast.success('Message scheduled', {
        description: `Will be sent at ${new Date(scheduledMessage.scheduledFor).toLocaleString()}`,
      })
    },
    onError: (error: Error) => {
      toast.error('Failed to schedule message', {
        description: getApiErrorMessage(error),
      })
    },
  })
}

/**
 * Cancel a scheduled message
 */
export function useCancelScheduledMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (scheduledMessageId: string) => {
      const response = await api.delete<ApiResponse<{ scheduledMessage: ScheduledMessage }>>(
        `/inbox/scheduled-messages/${scheduledMessageId}`
      )
      return response.data.data.scheduledMessage
    },
    onSuccess: (scheduledMessage) => {
      queryClient.invalidateQueries({ queryKey: scheduledMessageKeys.all })
      queryClient.invalidateQueries({ queryKey: scheduledMessageKeys.forConversation(scheduledMessage.conversationId) })
      toast('Scheduled message cancelled')
    },
    onError: (error: Error) => {
      toast.error('Failed to cancel scheduled message', {
        description: getApiErrorMessage(error),
      })
    },
  })
}
