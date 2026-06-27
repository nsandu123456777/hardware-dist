import { useEmailConnections, type EmailConnection } from './useEmailConnections'

/**
 * Hook to get the default email connection for the current tenant
 *
 * Returns the connection marked as isDefault, or null if none exists.
 * Also returns loading state and a hasConnections flag for UI decisions.
 */
export function useDefaultEmailConnection() {
  const { data: connections, isLoading, error } = useEmailConnections()

  const defaultConnection: EmailConnection | null = connections?.find((c) => c.isDefault && c.isActive) ?? null

  const hasConnections = (connections?.length ?? 0) > 0
  const hasActiveConnections = connections?.some((c) => c.isActive) ?? false

  return {
    defaultConnection,
    hasConnections,
    hasActiveConnections,
    isLoading,
    error,
  }
}
