/**
 * WebSocket Service
 *
 * Socket.IO server for real-time messaging (internal channel).
 * Handles user connections, message delivery, typing indicators,
 * offline message queue, heartbeat monitoring, and token refresh.
 *
 * Features:
 * - Offline message queue with 7-day TTL
 * - Token re-authentication without disconnect
 * - Heartbeat monitoring for zombie connection detection
 * - Typing indicator cleanup on disconnect
 * - Tenant-isolated room naming
 * - Redis adapter for multi-instance clustering
 */

import type { Socket } from 'socket.io';
import { Server as SocketIOServer } from 'socket.io'
import type { Server as HTTPServer } from 'http'
import { createAdapter } from '@socket.io/redis-adapter'
import jwt from 'jsonwebtoken'
import { env, prisma } from '../config/index.js'
import { logger } from '../utils/logger.js'
import { getRedis } from '../utils/redis.js'
import { wsActiveConnections, wsHeartbeatLatency, wsZombieConnectionsKilled } from '../observability/metrics.js'
import { messageQueueService, MESSAGE_PRIORITY } from './message-queue.service.js'

// ============================================================================
// Types
// ============================================================================

interface JWTPayload {
  userId: string
  tenantId?: string
  email: string
  role: string
  exp?: number
}

interface SocketData {
  userId: string
  tenantId: string
  lastHeartbeat: number
  tokenExp?: number
}

interface EmitOptions {
  /** Target ID for queue routing (conversationId, channelId, groupId) */
  targetId?: string
  /** Message type for queue categorization */
  messageType?: 'dm' | 'channel' | 'dynamic_group' | 'inbox'
  /** Priority for queue ordering */
  priority?: number
  /** Tenant ID for queue (required for offline queueing) */
  tenantId?: string
}

// ============================================================================
// Constants
// ============================================================================

const HEARTBEAT_INTERVAL_MS = 30000 // 30 seconds
const HEARTBEAT_TIMEOUT_MS = 90000 // 90 seconds (3 missed heartbeats)

// ============================================================================
// Room Naming - Tenant-isolated to prevent cross-tenant leaks
// ============================================================================

const getUserRoom = (tenantId: string, userId: string) => `${tenantId}:user:${userId}`
const getTenantRoom = (tenantId: string) => `tenant:${tenantId}`
const getConversationRoom = (tenantId: string, conversationId: string) => `${tenantId}:conversation:${conversationId}`
const getChannelRoom = (tenantId: string, channelId: string) => `${tenantId}:channel:${channelId}`
const getDynamicGroupRoom = (tenantId: string, groupId: string) => `${tenantId}:group:${groupId}`

// ============================================================================
// State
// ============================================================================

// Singleton Socket.IO instance
let io: SocketIOServer | null = null

// Track typing state per socket for cleanup on disconnect
const socketTypingState = new Map<string, Set<string>>()

// Heartbeat interval reference
let heartbeatInterval: NodeJS.Timeout | null = null

// ============================================================================
// Redis Adapter
// ============================================================================

async function setupRedisAdapter(): Promise<void> {
  const redis = getRedis()
  if (!redis) {
    logger.warn('Redis not available - WebSocket running in single-instance mode')
    return
  }

  try {
    const pubClient = redis.duplicate()
    const subClient = redis.duplicate()

    await Promise.all([pubClient.connect(), subClient.connect()])

    io!.adapter(createAdapter(pubClient, subClient))
    logger.info('WebSocket Redis adapter initialized')

    pubClient.on('error', (err: Error) => {
      logger.error({ err }, 'WebSocket Redis pub client error')
    })
    subClient.on('error', (err: Error) => {
      logger.error({ err }, 'WebSocket Redis sub client error')
    })
  } catch (error) {
    logger.error({ err: error }, 'Failed to setup WebSocket Redis adapter')
    logger.warn('Falling back to single-instance mode')
  }
}

// ============================================================================
// Heartbeat Monitoring
// ============================================================================

function startHeartbeatMonitoring(): void {
  if (heartbeatInterval) return

  heartbeatInterval = setInterval(() => {
    if (!io) return

    const now = Date.now()

    io.sockets.sockets.forEach((socket) => {
      const typedSocket = socket as Socket & { data: SocketData }
      const { userId, tenantId, lastHeartbeat } = typedSocket.data

      if (!lastHeartbeat) {
        typedSocket.data.lastHeartbeat = now
        return
      }

      const timeSinceLastHeartbeat = now - lastHeartbeat

      if (timeSinceLastHeartbeat > HEARTBEAT_TIMEOUT_MS) {
        // Zombie connection detected
        logger.warn(
          { userId, socketId: socket.id, timeSinceLastHeartbeat },
          'Zombie connection detected - disconnecting'
        )
        wsZombieConnectionsKilled.inc({ tenant_id: tenantId })
        socket.disconnect(true)
        return
      }

      // Send ping
      const pingTime = now
      socket.emit('ping', { timestamp: pingTime })
    })
  }, HEARTBEAT_INTERVAL_MS)
}

function stopHeartbeatMonitoring(): void {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval)
    heartbeatInterval = null
  }
}

// ============================================================================
// Typing Indicator Cleanup
// ============================================================================

function trackTypingStart(socketId: string, roomId: string): void {
  if (!socketTypingState.has(socketId)) {
    socketTypingState.set(socketId, new Set())
  }
  socketTypingState.get(socketId)!.add(roomId)
}

function trackTypingStop(socketId: string, roomId: string): void {
  socketTypingState.get(socketId)?.delete(roomId)
}

function cleanupTypingOnDisconnect(socket: Socket & { data: SocketData }): void {
  const typingRooms = socketTypingState.get(socket.id)
  if (!typingRooms || typingRooms.size === 0) return

  const { userId, tenantId } = socket.data

  for (const roomId of typingRooms) {
    // Determine room type and emit appropriate stop event
    if (roomId.includes(':conversation:')) {
      const conversationId = roomId.split(':conversation:')[1]
      io?.to(roomId).emit('typing_stop', { conversationId, userId })
    } else if (roomId.includes(':channel:')) {
      const channelId = roomId.split(':channel:')[1]
      io?.to(roomId).emit('channel_typing_stop', { channelId, userId })
    } else if (roomId.includes(':group:')) {
      const groupId = roomId.split(':group:')[1]
      io?.to(roomId).emit('dynamic_group_typing_stop', { groupId, userId })
    }
  }

  socketTypingState.delete(socket.id)
  logger.debug({ userId, roomCount: typingRooms.size }, 'Cleaned up typing indicators on disconnect')
}

// ============================================================================
// Initialize WebSocket Server
// ============================================================================

export function initializeWebSocket(httpServer: HTTPServer): SocketIOServer {
  if (io) {
    logger.warn('WebSocket server already initialized')
    return io
  }

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.NODE_ENV === 'development' ? true : ['https://*.zorahcrm.com'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 60000,
  })

  // Setup Redis adapter for clustering
  setupRedisAdapter().catch((error) => {
    logger.error({ err: error }, 'Redis adapter setup failed')
  })

  // Authentication middleware
  io.use(async (socket: Socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '')

      if (!token) {
        return next(new Error('Authentication required'))
      }

      const decoded = jwt.verify(token, env.JWT_SECRET) as JWTPayload

      let tenantId = socket.handshake.auth.tenantId as string | undefined

      if (!tenantId) {
        const tenantUser = await prisma.tenantUser.findFirst({
          where: { userId: decoded.userId },
          select: { tenantId: true },
        })
        tenantId = tenantUser?.tenantId
      }

      if (!tenantId) {
        logger.warn({ userId: decoded.userId }, 'WebSocket: no tenant found for user')
        return next(new Error('No tenant access'))
      }

      ;(socket as Socket & { data: SocketData }).data = {
        userId: decoded.userId,
        tenantId,
        lastHeartbeat: Date.now(),
        tokenExp: decoded.exp,
      }

      next()
    } catch (error) {
      logger.error({ error }, 'WebSocket authentication failed')
      next(new Error('Invalid authentication token'))
    }
  })

  // Connection handler
  io.on('connection', async (socket: Socket & { data: SocketData }) => {
    const { userId, tenantId } = socket.data

    logger.info({ userId, tenantId, socketId: socket.id }, 'WebSocket client connected')

    wsActiveConnections.inc({ tenant_id: tenantId })

    // Join tenant-isolated rooms
    socket.join(getUserRoom(tenantId, userId))
    socket.join(getTenantRoom(tenantId))

    // Deliver pending messages from offline queue
    try {
      const deliveredCount = await messageQueueService.deliverAllPendingMessages(userId, tenantId, socket)
      if (deliveredCount > 0) {
        socket.emit('pending_messages_delivered', { count: deliveredCount })
      }
    } catch (error) {
      logger.error({ err: error, userId }, 'Failed to deliver pending messages on connect')
    }

    // ========================================================================
    // Token Re-authentication
    // ========================================================================

    socket.on('authenticate', async (data: { token: string }) => {
      try {
        const decoded = jwt.verify(data.token, env.JWT_SECRET) as JWTPayload

        // Verify tenant access still valid
        const tenantUser = await prisma.tenantUser.findFirst({
          where: { userId: decoded.userId, tenantId: socket.data.tenantId },
        })

        if (!tenantUser) {
          socket.emit('auth_error', { code: 'TENANT_ACCESS_REVOKED' })
          socket.disconnect(true)
          return
        }

        // Update socket data with new token info
        socket.data.userId = decoded.userId
        socket.data.tokenExp = decoded.exp

        socket.emit('authenticated', { success: true })
        logger.info({ userId: decoded.userId }, 'Socket re-authenticated')
      } catch (error) {
        socket.emit('auth_error', { code: 'INVALID_TOKEN' })
        logger.warn({ err: error, userId }, 'Socket re-authentication failed')
      }
    })

    // ========================================================================
    // Heartbeat Response
    // ========================================================================

    socket.on('pong', (data: { timestamp: number }) => {
      const now = Date.now()
      socket.data.lastHeartbeat = now

      if (data.timestamp) {
        const latency = now - data.timestamp
        wsHeartbeatLatency.observe({ tenant_id: tenantId }, latency / 1000)
      }
    })

    // ========================================================================
    // Conversation Rooms (Inbox)
    // ========================================================================

    socket.on('join_conversation', (conversationId: string) => {
      const room = getConversationRoom(tenantId, conversationId)
      socket.join(room)
      logger.debug({ userId, conversationId }, 'User joined conversation room')
    })

    socket.on('leave_conversation', (conversationId: string) => {
      const room = getConversationRoom(tenantId, conversationId)
      socket.leave(room)
      logger.debug({ userId, conversationId }, 'User left conversation room')
    })

    socket.on('typing_start', (data: { conversationId: string }) => {
      const room = getConversationRoom(tenantId, data.conversationId)
      trackTypingStart(socket.id, room)
      socket.to(room).emit('typing_start', {
        conversationId: data.conversationId,
        userId,
      })
    })

    socket.on('typing_stop', (data: { conversationId: string }) => {
      const room = getConversationRoom(tenantId, data.conversationId)
      trackTypingStop(socket.id, room)
      socket.to(room).emit('typing_stop', {
        conversationId: data.conversationId,
        userId,
      })
    })

    // ========================================================================
    // Team Channel Rooms
    // ========================================================================

    socket.on('join_channel', (channelId: string) => {
      const room = getChannelRoom(tenantId, channelId)
      socket.join(room)
      logger.debug({ userId, channelId }, 'User joined channel room')
    })

    socket.on('leave_channel', (channelId: string) => {
      const room = getChannelRoom(tenantId, channelId)
      socket.leave(room)
      logger.debug({ userId, channelId }, 'User left channel room')
    })

    socket.on('channel_typing_start', (data: { channelId: string }) => {
      const room = getChannelRoom(tenantId, data.channelId)
      trackTypingStart(socket.id, room)
      socket.to(room).emit('channel_typing_start', {
        channelId: data.channelId,
        userId,
      })
    })

    socket.on('channel_typing_stop', (data: { channelId: string }) => {
      const room = getChannelRoom(tenantId, data.channelId)
      trackTypingStop(socket.id, room)
      socket.to(room).emit('channel_typing_stop', {
        channelId: data.channelId,
        userId,
      })
    })

    // ========================================================================
    // Dynamic Group Rooms
    // ========================================================================

    socket.on('join_dynamic_group', (groupId: string) => {
      const room = getDynamicGroupRoom(tenantId, groupId)
      socket.join(room)
      logger.debug({ userId, groupId }, 'User joined dynamic group room')
    })

    socket.on('leave_dynamic_group', (groupId: string) => {
      const room = getDynamicGroupRoom(tenantId, groupId)
      socket.leave(room)
      logger.debug({ userId, groupId }, 'User left dynamic group room')
    })

    socket.on('dynamic_group_typing_start', (data: { groupId: string }) => {
      const room = getDynamicGroupRoom(tenantId, data.groupId)
      trackTypingStart(socket.id, room)
      socket.to(room).emit('dynamic_group_typing_start', {
        groupId: data.groupId,
        userId,
      })
    })

    socket.on('dynamic_group_typing_stop', (data: { groupId: string }) => {
      const room = getDynamicGroupRoom(tenantId, data.groupId)
      trackTypingStop(socket.id, room)
      socket.to(room).emit('dynamic_group_typing_stop', {
        groupId: data.groupId,
        userId,
      })
    })

    // ========================================================================
    // Disconnection Handler
    // ========================================================================

    socket.on('disconnect', (reason) => {
      logger.info({ userId, socketId: socket.id, reason }, 'WebSocket client disconnected')

      // Clean up typing indicators
      cleanupTypingOnDisconnect(socket)

      // Decrement connection metrics
      wsActiveConnections.dec({ tenant_id: tenantId })
    })
  })

  // Start heartbeat monitoring
  startHeartbeatMonitoring()

  logger.info('WebSocket server initialized')
  return io
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Get the Socket.IO server instance
 */
export function getIO(): SocketIOServer | null {
  return io
}

/**
 * Check if a user has any active connections
 */
export async function isUserOnline(tenantId: string, userId: string): Promise<boolean> {
  if (!io) return false

  const room = getUserRoom(tenantId, userId)
  const sockets = await io.in(room).fetchSockets()
  return sockets.length > 0
}

/**
 * Emit event to a specific user.
 * If user is offline, message is queued for later delivery.
 */
export async function emitToUser(
  userId: string,
  event: string,
  data: unknown,
  options: EmitOptions = {}
): Promise<void> {
  if (!io) {
    logger.warn('WebSocket server not initialized, cannot emit to user')
    return
  }

  const { targetId, messageType, priority = MESSAGE_PRIORITY.MESSAGE, tenantId } = options

  // Need tenantId for tenant-isolated room naming
  if (!tenantId) {
    logger.warn({ userId, event }, 'emitToUser called without tenantId - using legacy room')
    // Fallback for backward compatibility (will be removed in future)
    io.to(`user:${userId}`).emit(event, data)
    return
  }

  const room = getUserRoom(tenantId, userId)
  const sockets = await io.in(room).fetchSockets()

  if (sockets.length === 0) {
    // User is offline - queue the message
    if (targetId && messageType) {
      try {
        await messageQueueService.queueMessage({
          userId,
          tenantId,
          event,
          payload: data,
          targetId,
          messageType,
          priority,
        })
        logger.debug({ userId, event, targetId }, 'User offline - message queued')
      } catch (error) {
        logger.error({ err: error, userId, event }, 'Failed to queue message for offline user')
      }
    } else {
      logger.debug({ userId, event }, 'User offline - message not queued (no targetId/messageType)')
    }
    return
  }

  io.to(room).emit(event, data)
  logger.debug({ userId, event }, 'Emitted event to user')
}

/**
 * Emit event to all users in a tenant
 */
export function emitToTenant(tenantId: string, event: string, data: unknown): void {
  if (!io) {
    logger.warn('WebSocket server not initialized, cannot emit to tenant')
    return
  }

  io.to(getTenantRoom(tenantId)).emit(event, data)
  logger.debug({ tenantId, event }, 'Emitted event to tenant')
}

/**
 * Emit event to all users in a conversation
 * @deprecated Pass tenantId as first parameter for tenant isolation
 */
export function emitToConversation(conversationId: string, event: string, data: unknown): void
export function emitToConversation(tenantId: string, conversationId: string, event: string, data: unknown): void
export function emitToConversation(arg1: string, arg2: string, arg3: string | unknown, arg4?: unknown): void {
  if (!io) {
    logger.warn('WebSocket server not initialized, cannot emit to conversation')
    return
  }

  // Handle both legacy (3 args) and new (4 args) signatures
  let tenantId: string | undefined
  let conversationId: string
  let event: string
  let data: unknown

  if (arg4 !== undefined) {
    // New signature: (tenantId, conversationId, event, data)
    tenantId = arg1
    conversationId = arg2
    event = arg3 as string
    data = arg4
  } else {
    // Legacy signature: (conversationId, event, data)
    conversationId = arg1
    event = arg2
    data = arg3
  }

  const room = tenantId ? getConversationRoom(tenantId, conversationId) : `conversation:${conversationId}` // Legacy room naming

  io.to(room).emit(event, data)
  logger.debug({ conversationId, event }, 'Emitted event to conversation')
}

/**
 * Emit event to all users in a team channel
 * @deprecated Pass tenantId as first parameter for tenant isolation
 */
export function emitToChannel(channelId: string, event: string, data: unknown): void
export function emitToChannel(tenantId: string, channelId: string, event: string, data: unknown): void
export function emitToChannel(arg1: string, arg2: string, arg3: string | unknown, arg4?: unknown): void {
  if (!io) {
    logger.warn('WebSocket server not initialized, cannot emit to channel')
    return
  }

  // Handle both legacy (3 args) and new (4 args) signatures
  let tenantId: string | undefined
  let channelId: string
  let event: string
  let data: unknown

  if (arg4 !== undefined) {
    // New signature: (tenantId, channelId, event, data)
    tenantId = arg1
    channelId = arg2
    event = arg3 as string
    data = arg4
  } else {
    // Legacy signature: (channelId, event, data)
    channelId = arg1
    event = arg2
    data = arg3
  }

  const room = tenantId ? getChannelRoom(tenantId, channelId) : `channel:${channelId}` // Legacy room naming

  io.to(room).emit(event, data)
  logger.debug({ channelId, event }, 'Emitted event to channel')
}

/**
 * Emit event to all users in a dynamic group
 * @deprecated Pass tenantId as first parameter for tenant isolation
 */
export function emitToDynamicGroup(groupId: string, event: string, data: unknown): void
export function emitToDynamicGroup(tenantId: string, groupId: string, event: string, data: unknown): void
export function emitToDynamicGroup(arg1: string, arg2: string, arg3: string | unknown, arg4?: unknown): void {
  if (!io) {
    logger.warn('WebSocket server not initialized, cannot emit to dynamic group')
    return
  }

  // Handle both legacy (3 args) and new (4 args) signatures
  let tenantId: string | undefined
  let groupId: string
  let event: string
  let data: unknown

  if (arg4 !== undefined) {
    // New signature: (tenantId, groupId, event, data)
    tenantId = arg1
    groupId = arg2
    event = arg3 as string
    data = arg4
  } else {
    // Legacy signature: (groupId, event, data)
    groupId = arg1
    event = arg2
    data = arg3
  }

  const room = tenantId ? getDynamicGroupRoom(tenantId, groupId) : `group:${groupId}` // Legacy room naming

  io.to(room).emit(event, data)
  logger.debug({ groupId, event }, 'Emitted event to dynamic group')
}

/**
 * Force a user to leave a specific room (for permission revocation)
 */
export async function forceLeaveRoom(
  tenantId: string,
  userId: string,
  roomType: 'channel' | 'conversation' | 'group',
  roomId: string
): Promise<void> {
  if (!io) return

  const userRoom = getUserRoom(tenantId, userId)
  const sockets = await io.in(userRoom).fetchSockets()

  let targetRoom: string
  switch (roomType) {
    case 'channel':
      targetRoom = getChannelRoom(tenantId, roomId)
      break
    case 'conversation':
      targetRoom = getConversationRoom(tenantId, roomId)
      break
    case 'group':
      targetRoom = getDynamicGroupRoom(tenantId, roomId)
      break
  }

  for (const socket of sockets) {
    socket.leave(targetRoom)
    socket.emit('room_revoked', { type: roomType, id: roomId })
  }

  logger.info({ userId, roomType, roomId }, 'Forced user to leave room')
}

/**
 * Close the WebSocket server
 */
export async function closeWebSocket(): Promise<void> {
  stopHeartbeatMonitoring()
  socketTypingState.clear()

  if (io) {
    await io.close()
    io = null
    logger.info('WebSocket server closed')
  }
}
