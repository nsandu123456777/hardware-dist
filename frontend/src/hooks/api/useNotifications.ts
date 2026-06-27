/**
 * Notifications API Hooks
 *
 * React Query hooks for notification management.
 * Provides real-time notification updates via polling.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

// Types
export interface Notification {
  id: string
  tenantId: string
  userId: string
  type: NotificationType
  title: string
  message: string | null
  link: string | null
  isRead: boolean
  readAt: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

export type NotificationType =
  | 'task_assigned'
  | 'task_due'
  | 'task_completed'
  | 'email_received'
  | 'sequence_reply'
  | 'contact_created'
  | 'deal_won'
  | 'deal_lost'
  | 'mention'
  | 'system'
  // Quote notifications
  | 'quote_viewed'
  | 'quote_accepted'
  | 'quote_rejected'
  // Meeting notifications
  | 'meeting_booked'
  | 'meeting_cancelled'
  | 'meeting_rescheduled'
  | 'meeting_reminder'
  // Conversation notifications
  | 'conversation_assigned'

interface NotificationsResponse {
  success: boolean
  data: {
    notifications: Notification[]
    unreadCount: number
  }
}

interface UnreadCountResponse {
  success: boolean
  data: {
    count: number
  }
}

// Query keys
export const notificationKeys = {
  all: ['notifications'] as const,
  list: (unreadOnly?: boolean) => [...notificationKeys.all, 'list', { unreadOnly }] as const,
  unreadCount: () => [...notificationKeys.all, 'unreadCount'] as const,
}

/**
 * Get notifications for the current user
 */
export function useNotifications(unreadOnly = false) {
  return useQuery({
    queryKey: notificationKeys.list(unreadOnly),
    queryFn: async () => {
      const response = await api.get<NotificationsResponse>('/notifications', {
        params: { unreadOnly },
      })
      return response.data.data
    },
    refetchInterval: 30000, // Refetch every 30 seconds
    staleTime: 10000, // Consider data stale after 10 seconds
  })
}

/**
 * Get unread notification count
 */
export function useUnreadCount() {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: async () => {
      const response = await api.get<UnreadCountResponse>('/notifications/unread-count')
      return response.data.data.count
    },
    refetchInterval: 30000,
    staleTime: 10000,
  })
}

/**
 * Mark a notification as read
 */
export function useMarkAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (notificationId: string) => {
      await api.patch(`/notifications/${notificationId}/read`)
    },
    onSuccess: () => {
      // Invalidate all notification queries
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

/**
 * Mark all notifications as read
 */
export function useMarkAllAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await api.post('/notifications/mark-all-read')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

/**
 * Delete a notification
 */
export function useDeleteNotification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (notificationId: string) => {
      await api.delete(`/notifications/${notificationId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

/**
 * Get notification icon based on type
 */
export function getNotificationIcon(type: NotificationType): string {
  const icons: Record<NotificationType, string> = {
    task_assigned: '📋',
    task_due: '⏰',
    task_completed: '✅',
    email_received: '📧',
    sequence_reply: '↩️',
    contact_created: '👤',
    deal_won: '🎉',
    deal_lost: '😔',
    mention: '@',
    system: '🔔',
    // Quote notifications
    quote_viewed: '👁️',
    quote_accepted: '✅',
    quote_rejected: '❌',
    // Meeting notifications
    meeting_booked: '📅',
    meeting_cancelled: '❌',
    meeting_rescheduled: '🔄',
    meeting_reminder: '⏰',
    // Conversation notifications
    conversation_assigned: '👤',
  }
  return icons[type] || '🔔'
}

/**
 * Format notification time
 */
export function formatNotificationTime(createdAt: string): string {
  const date = new Date(createdAt)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString()
}
