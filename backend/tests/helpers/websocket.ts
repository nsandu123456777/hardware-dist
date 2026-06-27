/**
 * WebSocket Test Helpers
 *
 * Provides utilities for testing WebSocket connections with Socket.IO.
 * Handles server setup, client connections, event waiting, and cleanup.
 */

import { Server as SocketIOServer } from 'socket.io'
import { createServer, Server as HttpServer } from 'http'
import { io as ioc, Socket as ClientSocket } from 'socket.io-client'
import { AddressInfo } from 'net'

export interface WebSocketTestContext {
  io: SocketIOServer
  httpServer: HttpServer
  clientSocket: ClientSocket
  port: number
}

/**
 * Create a WebSocket test context with Socket.IO server
 *
 * Creates an HTTP server, initializes Socket.IO, and prepares a client socket.
 * The client socket is NOT auto-connected - call connectClient() explicitly.
 *
 * Usage:
 * ```ts
 * const context = await createWebSocketTestContext();
 * await connectClient(context.clientSocket);
 * // ... tests
 * await cleanupWebSocketTestContext(context);
 * ```
 */
export async function createWebSocketTestContext(): Promise<WebSocketTestContext> {
  return new Promise((resolve) => {
    const httpServer = createServer()
    const io = new SocketIOServer(httpServer, {
      cors: { origin: '*' },
      transports: ['websocket', 'polling'],
    })

    httpServer.listen(() => {
      const port = (httpServer.address() as AddressInfo).port
      const clientSocket = ioc(`http://localhost:${port}`, {
        autoConnect: false,
        transports: ['websocket'],
        reconnection: false,
      })

      resolve({ io, httpServer, clientSocket, port })
    })
  })
}

/**
 * Connect a client socket to the server
 *
 * Waits for 'connect' event and rejects on connection errors.
 */
export async function connectClient(clientSocket: ClientSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    clientSocket.connect()

    clientSocket.once('connect', () => resolve())
    clientSocket.once('connect_error', (error) => reject(error))

    // 5 second timeout for connection
    setTimeout(() => {
      reject(new Error('Connection timeout'))
    }, 5000)
  })
}

/**
 * Disconnect a client socket gracefully
 *
 * Waits for 'disconnect' event if socket is connected.
 */
export async function disconnectClient(clientSocket: ClientSocket): Promise<void> {
  return new Promise((resolve) => {
    if (clientSocket.connected) {
      clientSocket.on('disconnect', () => resolve())
      clientSocket.disconnect()
    } else {
      resolve()
    }
  })
}

/**
 * Wait for a specific event to be emitted
 *
 * Returns the event data or rejects on timeout.
 * Automatically cleans up listener on timeout.
 *
 * Usage:
 * ```ts
 * const data = await waitForEvent<{ id: string }>(socket, 'conversation:created');
 * expect(data.id).toBe('conv-123');
 * ```
 */
export function waitForEvent<T>(socket: ClientSocket, event: string, timeout = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler)
      reject(new Error(`Timeout waiting for event: ${event}`))
    }, timeout)

    const handler = (data: T) => {
      clearTimeout(timer)
      resolve(data)
    }

    socket.once(event, handler)
  })
}

/**
 * Cleanup WebSocket test context
 *
 * Closes client socket, Socket.IO server, and HTTP server.
 * Call this in afterAll/afterEach to prevent resource leaks.
 */
export async function cleanupWebSocketTestContext(context: WebSocketTestContext): Promise<void> {
  await disconnectClient(context.clientSocket)

  // Close Socket.IO server
  await new Promise<void>((resolve) => {
    context.io.close(() => resolve())
  })

  // Close HTTP server
  await new Promise<void>((resolve) => {
    context.httpServer.close(() => resolve())
  })
}

/**
 * Create authenticated client socket for testing
 *
 * Returns a client socket with auth token configured.
 * Does NOT auto-connect - call connectClient() explicitly.
 *
 * Usage:
 * ```ts
 * const client = createAuthenticatedClient(url, token);
 * await connectClient(client);
 * ```
 */
export function createAuthenticatedClient(serverUrl: string, token: string): ClientSocket {
  return ioc(serverUrl, {
    auth: { token },
    autoConnect: false,
    transports: ['websocket'],
    reconnection: false,
  })
}

/**
 * Wait for multiple events in any order
 *
 * Useful when testing broadcasts where order isn't guaranteed.
 * Returns array of event data in the order they arrived.
 *
 * Usage:
 * ```ts
 * const events = await waitForEvents(socket, 'notification', 2, 3000);
 * expect(events).toHaveLength(2);
 * ```
 */
export function waitForEvents<T>(socket: ClientSocket, event: string, count: number, timeout = 5000): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const events: T[] = []
    const timer = setTimeout(() => {
      socket.off(event, handler)
      reject(new Error(`Timeout waiting for ${count} events, got ${events.length}`))
    }, timeout)

    const handler = (data: T) => {
      events.push(data)
      if (events.length === count) {
        clearTimeout(timer)
        socket.off(event, handler)
        resolve(events)
      }
    }

    socket.on(event, handler)
  })
}
