/**
 * WebSocket Hook for Mobile
 *
 * Socket.IO client hook for real-time messaging in React Native.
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
import { io, Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import { jwtDecode } from 'jwt-decode'
import { useAuthStore } from '@/store/auth'
import { tokenStorage } from '@/services/storage'
import { API_URL, QUERY_KEYS } from '@/lib/constants'
import { refreshAccessToken } from '@/services/api'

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
  typingUsers: Map<string, Set<string>>
  joinConversation: (conversationId: string) => void
  leaveConversation: (conversationId: string) => void
  emitTypingStart: (conversationId: string) => void
  emitTypingStop: (conversationId: string) => void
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
  const typingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const tokenCheckIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const queryClient = useQueryClient()
  const { isAuthenticated, currentTenantId } = useAuthStore()

  // Helper to add typing user with auto-cleanup timeout
  const addTypingUser = useCallback((roomId: string, userId: string) => {
    const timeoutKey = `${roomId}:${userId}`
    const existingTimeout = typingTimeoutsRef.current.get(timeoutKey)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
    }

    setTypingUsers((prev) => {
      const next = new Map(prev)
      const roomUsers = next.get(roomId) || new Set()
      roomUsers.add(userId)
      next.set(roomId, roomUsers)
      return next
    })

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
    const timeoutKey = `${roomId}:${userId}`
    const existingTimeout = typingTimeoutsRef.current.get(timeoutKey)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
      typingTimeoutsRef.current.delete(timeoutKey)
    }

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
    let socket: Socket | null = null

    const initSocket = async () => {
      if (!isAuthenticated) {
        if (socketRef.current) {
          socketRef.current.disconnect()
          socketRef.current = null
          setIsConnected(false)
        }
        if (tokenCheckIntervalRef.current) {
          clearInterval(tokenCheckIntervalRef.current)
          tokenCheckIntervalRef.current = null
        }
        return
      }

      const token = await tokenStorage.getAccessToken()
      const tenantId = await tokenStorage.getTenantId()

      if (!token) return

      // Create socket connection with improved reconnection settings
      socket = io(API_URL, {
        auth: { token, tenantId },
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
        console.log('[WebSocket] Connected')
      })

      socket.on('disconnect', (reason) => {
        setIsConnected(false)
        console.log('[WebSocket] Disconnected:', reason)
      })

      socket.on('connect_error', (error) => {
        setIsConnected(false)
        console.log('[WebSocket] Connection error:', error.message)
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
        socket?.emit('pong', { timestamp: data.timestamp })
      })

      // ========================================================================
      // Pending Messages Delivered
      // ========================================================================

      socket.on('pending_messages_delivered', (data: { count: number }) => {
        console.log('[WebSocket] Pending messages delivered:', data.count)
        onPendingMessagesDelivered?.(data.count)
      })

      // ========================================================================
      // Authentication Events
      // ========================================================================

      socket.on('authenticated', () => {
        console.log('[WebSocket] Re-authenticated successfully')
      })

      socket.on('auth_error', (data: { code: string }) => {
        console.error('[WebSocket] Auth error:', data.code)
        if (data.code === 'TENANT_ACCESS_REVOKED') {
          socket?.disconnect()
        }
      })

      // ========================================================================
      // Room Revocation
      // ========================================================================

      socket.on('room_revoked', (data: { type: string; id: string }) => {
        console.log('[WebSocket] Room access revoked:', data)
      })

      // ========================================================================
      // Inbox Events
      // ========================================================================

      socket.on('new_message', (data: MessageEvent) => {
        console.log('[WebSocket] New message in conversation:', data.conversationId)

        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inbox.conversations() })
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inbox.conversation(data.conversationId) })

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
        console.log('[WebSocket] Conversation updated:', data.conversationId)

        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inbox.conversation(data.conversationId) })
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inbox.conversations() })

        onConversationUpdated?.(data)
      })

      socket.on('message:deleted', ({ conversationId }: { conversationId: string; messageId: string }) => {
        console.log('[WebSocket] Message deleted in conversation:', conversationId)
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inbox.conversation(conversationId) })
      })

      socket.on('message:restored', ({ conversationId }: { conversationId: string; messageId: string }) => {
        console.log('[WebSocket] Message restored in conversation:', conversationId)
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inbox.conversation(conversationId) })
      })

      socket.on('conversation:deleted', ({ conversationId }: { conversationId: string }) => {
        console.log('[WebSocket] Conversation deleted:', conversationId)
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inbox.conversations() })
      })

      // ========================================================================
      // Token Refresh Check
      // ========================================================================

      tokenCheckIntervalRef.current = setInterval(async () => {
        const currentToken = await tokenStorage.getAccessToken()
        if (!currentToken) return

        try {
          const decoded = jwtDecode<{ exp: number }>(currentToken)
          const expiresIn = decoded.exp * 1000 - Date.now()

          if (expiresIn < TOKEN_REFRESH_THRESHOLD_MS && expiresIn > 0) {
            console.log('[WebSocket] Token expiring soon, refreshing...')

            const newToken = await refreshAccessToken()
            if (newToken && socket?.connected) {
              socket.emit('authenticate', { token: newToken })
            }
          }
        } catch (error) {
          console.error('[WebSocket] Token check failed:', error)
        }
      }, 60000) // Check every minute
    }

    initSocket()

    // Cleanup on unmount or auth change
    return () => {
      if (socket) {
        socket.disconnect()
      }
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
      }
      setIsConnected(false)
      setTypingUsers(new Map())

      // Clear all typing timeouts
      typingTimeoutsRef.current.forEach((timeout) => clearTimeout(timeout))
      typingTimeoutsRef.current.clear()

      // Clear token check interval
      if (tokenCheckIntervalRef.current) {
        clearInterval(tokenCheckIntervalRef.current)
        tokenCheckIntervalRef.current = null
      }
    }
  }, [
    isAuthenticated,
    currentTenantId,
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
      console.log('[WebSocket] Joined conversation:', conversationId)
    }
  }, [])

  const leaveConversation = useCallback((conversationId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('leave_conversation', conversationId)
      console.log('[WebSocket] Left conversation:', conversationId)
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

  return {
    isConnected,
    reconnectState,
    typingUsers,
    joinConversation,
    leaveConversation,
    emitTypingStart,
    emitTypingStop,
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
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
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

    typingTimeoutRef.current = setTimeout(() => {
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
