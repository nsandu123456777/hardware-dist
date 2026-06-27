/**
 * WebSocket Provider for Mobile
 *
 * Global provider that initializes WebSocket connection for real-time updates.
 */

import { createContext, useContext, ReactNode } from 'react'
import { useWebSocket, useTypingIndicator } from '@/hooks/useWebSocket'

interface WebSocketContextValue {
  isConnected: boolean
  joinConversation: (conversationId: string) => void
  leaveConversation: (conversationId: string) => void
  emitTypingStart: (conversationId: string) => void
  emitTypingStop: (conversationId: string) => void
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null)

interface WebSocketProviderProps {
  children: ReactNode
}

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  const websocket = useWebSocket()

  return <WebSocketContext.Provider value={websocket}>{children}</WebSocketContext.Provider>
}

export function useWebSocketContext() {
  const context = useContext(WebSocketContext)
  if (!context) {
    throw new Error('useWebSocketContext must be used within a WebSocketProvider')
  }
  return context
}

// Re-export the typing indicator hook for convenience
export { useTypingIndicator }
