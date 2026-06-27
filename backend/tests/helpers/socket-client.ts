/**
 * Socket.IO Test Client Helper
 *
 * Provides utilities for testing WebSocket connections and events.
 * Captures all events for assertion and provides convenient waiting mechanisms.
 */

import { io, Socket } from 'socket.io-client'

export interface TestSocketClient {
  socket: Socket
  receivedEvents: Map<string, any[]>
  connect(): Promise<void>
  disconnect(): void
  waitForEvent(event: string, timeout?: number): Promise<any>
  getEvents(event: string): any[]
  clearEvents(): void
}

/**
 * Create a test Socket.IO client with event capture
 *
 * Features:
 * - Captures all events received for later assertion
 * - Promisified connect and waitForEvent methods
 * - Configurable timeouts
 * - Cleanup helpers
 *
 * Usage:
 * ```ts
 * const client = createTestSocketClient(serverUrl, { token: jwt });
 * await client.connect();
 *
 * // Wait for specific event
 * const event = await client.waitForEvent('new_message', 2000);
 * expect(event.content).toBe('Hello');
 *
 * // Check all captured events
 * expect(client.getEvents('conversation:updated')).toHaveLength(2);
 *
 * client.disconnect();
 * ```
 */
export function createTestSocketClient(serverUrl: string, auth: { token: string }): TestSocketClient {
  const receivedEvents = new Map<string, any[]>()

  const socket = io(serverUrl, {
    auth,
    autoConnect: false,
    transports: ['websocket'],
    reconnection: false,
  })

  // Capture all events using onAny
  socket.onAny((event: string, ...args: any[]) => {
    if (!receivedEvents.has(event)) {
      receivedEvents.set(event, [])
    }
    receivedEvents.get(event)!.push(args[0])
  })

  return {
    socket,
    receivedEvents,

    /**
     * Connect to the WebSocket server
     * Rejects on connection error or timeout
     */
    connect: () =>
      new Promise<void>((resolve, reject) => {
        socket.connect()

        socket.once('connect', () => {
          resolve()
        })

        socket.once('connect_error', (error) => {
          reject(error)
        })

        // 10 second timeout for connection (increased for CI reliability)
        setTimeout(() => {
          reject(new Error('Connection timeout'))
        }, 10000)
      }),

    /**
     * Disconnect from the WebSocket server
     */
    disconnect: () => {
      socket.disconnect()
    },

    /**
     * Wait for a specific event to be received
     * Rejects on timeout (increased default to 10s for CI reliability)
     */
    waitForEvent: (event: string, timeout = 10000) =>
      new Promise<any>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Timeout waiting for event: ${event}`))
        }, timeout)

        socket.once(event, (data: any) => {
          clearTimeout(timer)
          resolve(data)
        })
      }),

    /**
     * Get all captured events of a specific type
     * Returns empty array if no events captured
     */
    getEvents: (event: string) => {
      return receivedEvents.get(event) || []
    },

    /**
     * Clear all captured events
     * Useful between test cases
     */
    clearEvents: () => {
      receivedEvents.clear()
    },
  }
}
