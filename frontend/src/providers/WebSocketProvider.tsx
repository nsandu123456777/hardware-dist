/**
 * WebSocket Provider
 *
 * Global provider that initializes WebSocket connection for real-time updates.
 */

import { useWebSocket } from '@/hooks/useWebSocket'

interface WebSocketProviderProps {
  children: React.ReactNode
}

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  // Initialize WebSocket connection for real-time updates
  useWebSocket()

  return <>{children}</>
}
