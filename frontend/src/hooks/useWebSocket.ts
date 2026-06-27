/**
 * WebSocket Hook
 *
 * Socket.IO client hook for real-time messaging.
 * Handles connection lifecycle, message events, typing indicators,
 * reconnection with exponential backoff, and token refresh.
 *
 * Features:
 * - Exponential backoff with jitter for reconnection
 * - Token refresh without disconnect
 * - Heartbeat response for connection health
 * - Typing indicator state management with cleanup
 * - Pending message delivery tracking
 */

import { useEffect, useRef, useCallback, useState, useMemo } from 'react'
import type { Socket } from 'socket.io-client'
import { io } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import { jwtDecode } from 'jwt-decode'
import { tokenStorage, tenantStorage, refreshAccessToken } from '@/lib/api'
import { devLog } from '@/lib/devLog'
import { useAuthStore } from '@/store/auth'
import { inboxKeys } from '@/hooks/api/useInbox'
import { teamChannelKeys } from '@/hooks/api/useTeamChannels'
import { directMessageKeys } from '@/hooks/api/useDirectMessages'
import { dynamicGroupKeys } from '@/hooks/api/useDynamicGroups'
import type { Conversation } from '@/hooks/api/useInbox'
import type { TeamChannelMessage } from '@/types/team-channels'
import type { DirectMessage } from '@/types/direct-messages'
import type { DynamicGroupMessage } from '@/types/dynamic-groups'

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

// Token refresh threshold: 5 minutes before expiry
const TOKEN_REFRESH_THRESHOLD_MS = 5 * 60 * 1000

// Typing indicator auto-clear timeout (fallback if server doesn't send stop)
const TYPING_INDICATOR_TIMEOUT_MS = 5000

interface MessageEvent {
  conversationId: string
  message: {
    id: string
    content: string
    direction: 'inbound' | 'outbound'
    senderId: string
    createdAt: string
  }
}

interface TypingEvent {
  conversationId: string
  userId: string
}

interface ChannelTypingEvent {
  channelId: string
  userId: string
}

interface ConversationUpdatedEvent {
  conversationId: string
}

interface ReconnectState {
  isReconnecting: boolean
  attempt: number
  nextRetryIn: number
}

interface UseWebSocketOptions {
  onNewMessage?: (data: MessageEvent) => void
  onTypingStart?: (data: TypingEvent) => void
  onTypingStop?: (data: TypingEvent) => void
  onConversationUpdated?: (data: ConversationUpdatedEvent) => void
  onPendingMessagesDelivered?: (count: number) => void
}

interface UseWebSocketReturn {
  isConnected: boolean
  reconnectState: ReconnectState
  typingUsers: Map<string, Set<string>> // roomId -> Set of userIds
  joinConversation: (conversationId: string) => void
  leaveConversation: (conversationId: string) => void
  joinChannel: (channelId: string) => void
  leaveChannel: (channelId: string) => void
  joinDynamicGroup: (groupId: string) => void
  leaveDynamicGroup: (groupId: string) => void
  emitTypingStart: (conversationId: string) => void
  emitTypingStop: (conversationId: string) => void
  emitChannelTypingStart: (channelId: string) => void
  emitChannelTypingStop: (channelId: string) => void
}

export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketReturn {
  const { onNewMessage, onTypingStart, onTypingStop, onConversationUpdated, onPendingMessagesDelivered } = options
  const socketRef = useRef<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [reconnectState, setReconnectState] = useState<ReconnectState>({
    isReconnecting: false,
    attempt: 0,
    nextRetryIn: 0,
  })
  const [typingUsers, setTypingUsers] = useState<Map<string, Set<string>>>(new Map())
  const typingTimeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map())
  const tokenCheckIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  // Helper to add typing user with auto-cleanup timeout
  const addTypingUser = useCallback((roomId: string, userId: string) => {
    // Clear existing timeout for this user
    const timeoutKey = `${roomId}:${userId}`
    const existingTimeout = typingTimeoutsRef.current.get(timeoutKey)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
    }

    // Add user to typing set
    setTypingUsers((prev) => {
      const next = new Map(prev)
      const roomUsers = next.get(roomId) || new Set()
      roomUsers.add(userId)
      next.set(roomId, roomUsers)
      return next
    })

    // Set auto-cleanup timeout (fallback if typing_stop never arrives)
    const timeout = setTimeout(() => {
      setTypingUsers((prev) => {
        const next = new Map(prev)
        const roomUsers = next.get(roomId)
        if (roomUsers) {
          roomUsers.delete(userId)
          if (roomUsers.size === 0) {
            next.delete(roomId)
          }
        }
        return next
      })
      typingTimeoutsRef.current.delete(timeoutKey)
    }, TYPING_INDICATOR_TIMEOUT_MS)

    typingTimeoutsRef.current.set(timeoutKey, timeout)
  }, [])

  // Helper to remove typing user
  const removeTypingUser = useCallback((roomId: string, userId: string) => {
    // Clear timeout
    const timeoutKey = `${roomId}:${userId}`
    const existingTimeout = typingTimeoutsRef.current.get(timeoutKey)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
      typingTimeoutsRef.current.delete(timeoutKey)
    }

    // Remove user from typing set
    setTypingUsers((prev) => {
      const next = new Map(prev)
      const roomUsers = next.get(roomId)
      if (roomUsers) {
        roomUsers.delete(userId)
        if (roomUsers.size === 0) {
          next.delete(roomId)
        }
      }
      return next
    })
  }, [])

  // Connect when authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      // Disconnect if not authenticated
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
        setIsConnected(false)
      }
      // Clear token check interval
      if (tokenCheckIntervalRef.current) {
        clearInterval(tokenCheckIntervalRef.current)
        tokenCheckIntervalRef.current = null
      }
      return
    }

    const token = tokenStorage.getAccessToken()
    if (!token) return

    // Create socket connection with improved reconnection settings
    const tenant = tenantStorage.getTenant()
    const socket = io(SOCKET_URL, {
      auth: { token, tenantId: tenant?.id },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity, // Keep trying
      reconnectionDelay: 1000, // Start at 1s
      reconnectionDelayMax: 30000, // Cap at 30s
      randomizationFactor: 0.5, // Add jitter (0.5-1.5x)
    })

    socketRef.current = socket

    // ========================================================================
    // Connection Events
    // ========================================================================

    socket.on('connect', () => {
      setIsConnected(true)
      setReconnectState({ isReconnecting: false, attempt: 0, nextRetryIn: 0 })
      devLog.debug('[WebSocket] Connected')
    })

    socket.on('disconnect', (reason) => {
      setIsConnected(false)
      devLog.debug('[WebSocket] Disconnected:', reason)
    })

    socket.on('connect_error', (error) => {
      setIsConnected(false)
      devLog.debug('[WebSocket] Connection error:', error.message)
    })

    // Reconnection tracking
    socket.io.on('reconnect_attempt', (attempt) => {
      const baseDelay = Math.min(1000 * Math.pow(2, attempt - 1), 30000)
      const jitter = baseDelay * (0.5 + Math.random() * 0.5)
      setReconnectState({
        isReconnecting: true,
        attempt,
        nextRetryIn: Math.round(jitter / 1000),
      })
    })

    socket.io.on('reconnect', () => {
      setReconnectState({ isReconnecting: false, attempt: 0, nextRetryIn: 0 })
    })

    // ========================================================================
    // Heartbeat Response
    // ========================================================================

    socket.on('ping', (data: { timestamp: number }) => {
      socket.emit('pong', { timestamp: data.timestamp })
    })

    // ========================================================================
    // Pending Messages Delivered
    // ========================================================================

    socket.on('pending_messages_delivered', (data: { count: number }) => {
      devLog.debug('[WebSocket] Pending messages delivered:', data.count)
      onPendingMessagesDelivered?.(data.count)
    })

    // ========================================================================
    // Authentication Events
    // ========================================================================

    socket.on('authenticated', () => {
      devLog.debug('[WebSocket] Re-authenticated successfully')
    })

    socket.on('auth_error', (data: { code: string }) => {
      console.error('[WebSocket] Auth error:', data.code)
      if (data.code === 'TENANT_ACCESS_REVOKED') {
        // Force logout
        socket.disconnect()
      }
    })

    // ========================================================================
    // Room Revocation
    // ========================================================================

    socket.on('room_revoked', (data: { type: string; id: string }) => {
      devLog.debug('[WebSocket] Room access revoked:', data)
      // Could show a notification to the user
    })

    // ========================================================================
    // Inbox Events
    // ========================================================================

    socket.on('new_message', (data: MessageEvent) => {
      devLog.debug('[WebSocket] New message in conversation:', data)

      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations', data.conversationId] })
      queryClient.invalidateQueries({ queryKey: ['inbox', 'stats'] })

      onNewMessage?.(data)
    })

    socket.on('typing_start', (data: TypingEvent) => {
      addTypingUser(`conversation:${data.conversationId}`, data.userId)
      onTypingStart?.(data)
    })

    socket.on('typing_stop', (data: TypingEvent) => {
      removeTypingUser(`conversation:${data.conversationId}`, data.userId)
      onTypingStop?.(data)
    })

    socket.on('conversation:updated', (data: ConversationUpdatedEvent) => {
      devLog.debug('[WebSocket] Conversation updated:', data)

      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations', data.conversationId] })
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
      queryClient.invalidateQueries({ queryKey: ['inbox', 'stats'] })

      onConversationUpdated?.(data)
    })

    socket.on('message:deleted', ({ conversationId, messageId }: { conversationId: string; messageId: string }) => {
      devLog.debug('[WebSocket] Message deleted:', conversationId, messageId)

      queryClient.setQueryData<Conversation>(inboxKeys.conversation(conversationId), (old) => {
        if (!old) return old
        return {
          ...old,
          messages: old.messages?.map((m) => (m.id === messageId ? { ...m, isDeleted: true } : m)),
        }
      })
    })

    socket.on('message:restored', ({ conversationId, messageId }: { conversationId: string; messageId: string }) => {
      devLog.debug('[WebSocket] Message restored:', conversationId, messageId)

      queryClient.setQueryData<Conversation>(inboxKeys.conversation(conversationId), (old) => {
        if (!old) return old
        return {
          ...old,
          messages: old.messages?.map((m) => (m.id === messageId ? { ...m, isDeleted: false } : m)),
        }
      })
    })

    socket.on('conversation:deleted', ({ conversationId }: { conversationId: string }) => {
      devLog.debug('[WebSocket] Conversation deleted:', conversationId)

      queryClient.setQueriesData({ queryKey: inboxKeys.conversations() }, (old: unknown) => {
        if (!old) return old

        if (Array.isArray(old)) {
          return old.filter((c: Conversation) => c.id !== conversationId)
        }

        if (typeof old === 'object' && old !== null && 'conversations' in old) {
          const typedOld = old as { conversations: Conversation[] }
          return {
            ...typedOld,
            conversations: typedOld.conversations.filter((c) => c.id !== conversationId),
          }
        }

        return old
      })
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
    })

    // ========================================================================
    // Team Channel Events
    // ========================================================================

    socket.on('channel_typing_start', (data: ChannelTypingEvent) => {
      addTypingUser(`channel:${data.channelId}`, data.userId)
    })

    socket.on('channel_typing_stop', (data: ChannelTypingEvent) => {
      removeTypingUser(`channel:${data.channelId}`, data.userId)
    })

    socket.on(
      'channel_message_edited',
      ({ channelId, message }: { channelId: string; message: TeamChannelMessage }) => {
        devLog.debug('[WebSocket] Channel message edited:', channelId, message.id)

        queryClient.setQueryData<TeamChannelMessage[]>(teamChannelKeys.messages(channelId), (old) => {
          if (!old) return old
          return old.map((m) => (m.id === message.id ? message : m))
        })
      }
    )

    socket.on('channel_message_deleted', ({ channelId, messageId }: { channelId: string; messageId: string }) => {
      devLog.debug('[WebSocket] Channel message deleted:', channelId, messageId)

      queryClient.setQueryData<TeamChannelMessage[]>(teamChannelKeys.messages(channelId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, isDeleted: true } : m))
      })
    })

    socket.on('channel_message', ({ channelId, message }: { channelId: string; message: TeamChannelMessage }) => {
      devLog.debug('[WebSocket] New channel message:', channelId, message.id)

      queryClient.setQueryData<TeamChannelMessage[]>(teamChannelKeys.messages(channelId), (old) => {
        if (!old) return [message]
        if (old.some((m) => m.id === message.id)) return old
        return [...old, message]
      })

      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
    })

    // ========================================================================
    // Direct Message Events
    // ========================================================================

    socket.on('direct_message', ({ conversationId, message }: { conversationId: string; message: DirectMessage }) => {
      devLog.debug('[WebSocket] New direct message:', conversationId, message.id)

      queryClient.setQueryData<DirectMessage[]>(directMessageKeys.messages(conversationId), (old) => {
        if (!old) return [message]
        if (old.some((m) => m.id === message.id)) return old
        return [...old, message]
      })

      queryClient.invalidateQueries({ queryKey: directMessageKeys.conversations() })
    })

    socket.on('direct_message_read', ({ conversationId }: { conversationId: string; userId: string }) => {
      devLog.debug('[WebSocket] Direct message read:', conversationId)

      queryClient.invalidateQueries({ queryKey: directMessageKeys.messages(conversationId) })
    })

    // ========================================================================
    // Dynamic Group Events
    // ========================================================================

    socket.on('dynamic_group_typing_start', (data: { groupId: string; userId: string }) => {
      addTypingUser(`group:${data.groupId}`, data.userId)
    })

    socket.on('dynamic_group_typing_stop', (data: { groupId: string; userId: string }) => {
      removeTypingUser(`group:${data.groupId}`, data.userId)
    })

    socket.on('dynamic_group_message', ({ groupId, message }: { groupId: string; message: DynamicGroupMessage }) => {
      devLog.debug('[WebSocket] New dynamic group message:', groupId, message.id)

      queryClient.setQueryData<DynamicGroupMessage[]>(dynamicGroupKeys.messages(groupId), (old) => {
        if (!old) return [message]
        if (old.some((m) => m.id === message.id)) return old
        return [...old, message]
      })

      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.lists() })
    })

    socket.on('dynamic_group_deleted', ({ groupId }: { groupId: string }) => {
      devLog.debug('[WebSocket] Dynamic group deleted:', groupId)

      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.lists() })
      queryClient.removeQueries({ queryKey: dynamicGroupKeys.detail(groupId) })
      queryClient.removeQueries({ queryKey: dynamicGroupKeys.messages(groupId) })
    })

    socket.on(
      'dynamic_group_message_edited',
      ({ groupId, message }: { groupId: string; message: DynamicGroupMessage }) => {
        devLog.debug('[WebSocket] Dynamic group message edited:', groupId, message.id)

        queryClient.setQueryData<DynamicGroupMessage[]>(dynamicGroupKeys.messages(groupId), (old) => {
          if (!old) return old
          return old.map((m) => (m.id === message.id ? message : m))
        })
      }
    )

    socket.on('dynamic_group_message_deleted', ({ groupId, messageId }: { groupId: string; messageId: string }) => {
      devLog.debug('[WebSocket] Dynamic group message deleted:', groupId, messageId)

      queryClient.setQueryData<DynamicGroupMessage[]>(dynamicGroupKeys.messages(groupId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, isDeleted: true } : m))
      })
    })

    socket.on('dynamic_group_members_changed', ({ groupId }: { groupId: string }) => {
      devLog.debug('[WebSocket] Dynamic group members changed:', groupId)

      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.members(groupId) })
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.detail(groupId) })
    })

    // ========================================================================
    // Token Refresh Check
    // ========================================================================

    tokenCheckIntervalRef.current = setInterval(async () => {
      const currentToken = tokenStorage.getAccessToken()
      if (!currentToken) return

      try {
        const decoded = jwtDecode<{ exp: number }>(currentToken)
        const expiresIn = decoded.exp * 1000 - Date.now()

        if (expiresIn < TOKEN_REFRESH_THRESHOLD_MS && expiresIn > 0) {
          devLog.debug('[WebSocket] Token expiring soon, refreshing...')

          const newToken = await refreshAccessToken()
          if (newToken && socket.connected) {
            socket.emit('authenticate', { token: newToken })
          }
        }
      } catch (error) {
        console.error('[WebSocket] Token check failed:', error)
      }
    }, 60000) // Check every minute

    // ========================================================================
    // Cleanup
    // ========================================================================

    // Capture the ref value for cleanup
    const typingTimeouts = typingTimeoutsRef.current

    return () => {
      socket.disconnect()
      socketRef.current = null
      setIsConnected(false)
      setTypingUsers(new Map())

      // Clear all typing timeouts (using captured value)
      typingTimeouts.forEach((timeout) => clearTimeout(timeout))
      typingTimeouts.clear()

      // Clear token check interval
      if (tokenCheckIntervalRef.current) {
        clearInterval(tokenCheckIntervalRef.current)
        tokenCheckIntervalRef.current = null
      }
    }
  }, [
    isAuthenticated,
    queryClient,
    onNewMessage,
    onTypingStart,
    onTypingStop,
    onConversationUpdated,
    onPendingMessagesDelivered,
    addTypingUser,
    removeTypingUser,
  ])

  // ========================================================================
  // Room Management
  // ========================================================================

  const joinConversation = useCallback((conversationId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('join_conversation', conversationId)
    }
  }, [])

  const leaveConversation = useCallback((conversationId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('leave_conversation', conversationId)
    }
  }, [])

  const joinChannel = useCallback((channelId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('join_channel', channelId)
    }
  }, [])

  const leaveChannel = useCallback((channelId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('leave_channel', channelId)
    }
  }, [])

  const joinDynamicGroup = useCallback((groupId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('join_dynamic_group', groupId)
    }
  }, [])

  const leaveDynamicGroup = useCallback((groupId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('leave_dynamic_group', groupId)
    }
  }, [])

  // ========================================================================
  // Typing Emissions
  // ========================================================================

  const emitTypingStart = useCallback((conversationId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('typing_start', { conversationId })
    }
  }, [])

  const emitTypingStop = useCallback((conversationId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('typing_stop', { conversationId })
    }
  }, [])

  const emitChannelTypingStart = useCallback((channelId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('channel_typing_start', { channelId })
    }
  }, [])

  const emitChannelTypingStop = useCallback((channelId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('channel_typing_stop', { channelId })
    }
  }, [])

  return {
    isConnected,
    reconnectState,
    typingUsers,
    joinConversation,
    leaveConversation,
    joinChannel,
    leaveChannel,
    joinDynamicGroup,
    leaveDynamicGroup,
    emitTypingStart,
    emitTypingStop,
    emitChannelTypingStart,
    emitChannelTypingStop,
  }
}

/**
 * Typing indicator management hook
 *
 * Handles debounced typing start/stop emissions.
 */
export function useTypingIndicator(
  conversationId: string | null,
  emitTypingStart: (id: string) => void,
  emitTypingStop: (id: string) => void
) {
  const typingTimeoutRef = useRef<number | null>(null)
  const isTypingRef = useRef(false)

  const startTyping = useCallback(() => {
    if (!conversationId) return

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    if (!isTypingRef.current) {
      isTypingRef.current = true
      emitTypingStart(conversationId)
    }

    typingTimeoutRef.current = window.setTimeout(() => {
      if (isTypingRef.current && conversationId) {
        isTypingRef.current = false
        emitTypingStop(conversationId)
      }
    }, 3000)
  }, [conversationId, emitTypingStart, emitTypingStop])

  const stopTyping = useCallback(() => {
    if (!conversationId) return

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = null
    }

    if (isTypingRef.current) {
      isTypingRef.current = false
      emitTypingStop(conversationId)
    }
  }, [conversationId, emitTypingStop])

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
      if (isTypingRef.current && conversationId) {
        emitTypingStop(conversationId)
      }
    }
  }, [conversationId, emitTypingStop])

  return { startTyping, stopTyping }
}

/**
 * Hook to get typing users for a specific room
 */
export function useTypingUsersForRoom(typingUsers: Map<string, Set<string>>, roomId: string): string[] {
  return useMemo(() => {
    const users = typingUsers.get(roomId)
    return users ? Array.from(users) : []
  }, [typingUsers, roomId])
}
