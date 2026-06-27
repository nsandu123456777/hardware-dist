import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

/**
 * Email connection provider types
 */
export type EmailProvider = 'gmail' | 'outlook' | 'imap'

/**
 * Channel scope for communication channels
 * - personal: Only the owner can access
 * - department: All staff in the specified department at the specified branch
 * - branch: All staff at the specified branch
 * - workspace: All users in the tenant
 */
export type ChannelScope = 'personal' | 'department' | 'branch' | 'workspace'

/**
 * Email connection data from API
 */
export interface EmailConnection {
  id: string
  provider: EmailProvider
  email: string
  displayName: string | null
  isDefault: boolean
  isActive: boolean
  isPersonal: boolean // Deprecated - use scope instead
  scope: ChannelScope
  branchId: string | null
  departmentId: string | null
  lastSyncAt: string | null
  createdAt: string
  updatedAt: string
}

/**
 * Input for creating IMAP/SMTP connection
 */
export interface CreateImapConnectionInput {
  email: string
  displayName?: string
  imapHost: string
  imapPort: number
  smtpHost: string
  smtpPort: number
  password: string
  useTls?: boolean
  isPersonal?: boolean // Deprecated - use scope instead
  scope?: ChannelScope
  branchId?: string | null
  departmentId?: string | null
}

/**
 * Input for updating email connection
 */
export interface UpdateEmailConnectionInput {
  displayName?: string
  isDefault?: boolean
  isActive?: boolean
}

/**
 * Connection test result
 */
export interface TestConnectionResult {
  success: boolean
  email?: string
  error?: string
}

/**
 * Sync result
 *
 * Supports both async (queued) and sync (immediate) responses:
 * - Async: { status: 'queued', taskName, message }
 * - Sync: { success: true, messagesSynced: 5 }
 */
export interface SyncResult {
  // Async queued response
  status?: 'queued' | 'completed'
  taskName?: string
  message?: string
  // Sync completed response (immediate mode)
  success?: boolean
  messagesSynced?: number
  error?: string
}

/**
 * Available OAuth providers info
 */
export interface OAuthProviderInfo {
  provider: EmailProvider
  name: string
  configured: boolean
}

// Query keys for cache management
export const emailConnectionKeys = {
  all: ['email-connections'] as const,
  list: () => [...emailConnectionKeys.all, 'list'] as const,
  detail: (id: string) => [...emailConnectionKeys.all, 'detail', id] as const,
  providers: () => [...emailConnectionKeys.all, 'providers'] as const,
}

/**
 * Fetch all email connections for current tenant
 */
export function useEmailConnections() {
  return useQuery({
    queryKey: emailConnectionKeys.list(),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: EmailConnection[] }>('/email/connections')
      return response.data.data
    },
  })
}

/**
 * Fetch single email connection
 */
export function useEmailConnection(id: string) {
  return useQuery({
    queryKey: emailConnectionKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: EmailConnection }>(`/email/connections/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

/**
 * Fetch available OAuth providers
 */
export function useEmailProviders() {
  return useQuery({
    queryKey: emailConnectionKeys.providers(),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: OAuthProviderInfo[] }>('/email/providers')
      return response.data.data
    },
  })
}

/**
 * Backend payload for IMAP connection
 * Maps frontend field names to backend expected field names
 */
interface ImapConnectionPayload {
  name: string
  emailAddress: string
  username: string
  imapHost: string
  imapPort: number
  smtpHost: string
  smtpPort: number
  password: string
  useTls: boolean
  isDefault: boolean
  isPersonal?: boolean
}

/**
 * Create IMAP/SMTP email connection
 *
 * Maps frontend field names to backend expected names:
 * - email -> emailAddress
 * - displayName -> name (falls back to email if not provided)
 * - email -> username (IMAP username is typically the email address)
 */
export function useCreateImapConnection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: CreateImapConnectionInput) => {
      // Map frontend field names to backend expected field names
      const payload: ImapConnectionPayload = {
        name: input.displayName || input.email,
        emailAddress: input.email,
        username: input.email, // IMAP username is typically the email address
        imapHost: input.imapHost,
        imapPort: input.imapPort,
        smtpHost: input.smtpHost,
        smtpPort: input.smtpPort,
        password: input.password,
        useTls: input.useTls ?? true,
        isDefault: false,
        isPersonal: input.isPersonal,
      }

      const response = await api.post<{ success: boolean; data: EmailConnection }>('/email/connections/imap', payload)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailConnectionKeys.list() })
    },
  })
}

/**
 * Update email connection
 */
export function useUpdateEmailConnection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateEmailConnectionInput }) => {
      const response = await api.patch<{ success: boolean; data: EmailConnection }>(`/email/connections/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: emailConnectionKeys.list() })
      queryClient.invalidateQueries({ queryKey: emailConnectionKeys.detail(id) })
    },
  })
}

/**
 * Delete email connection
 */
export function useDeleteEmailConnection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/email/connections/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailConnectionKeys.list() })
    },
  })
}

/**
 * Test email connection
 */
export function useTestEmailConnection() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<{ success: boolean; data: TestConnectionResult }>(`/email/connections/${id}/test`)
      return response.data.data
    },
  })
}

/**
 * Set connection as default
 */
export function useSetDefaultEmailConnection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.patch<{ success: boolean; data: EmailConnection }>(`/email/connections/${id}`, {
        isDefault: true,
      })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailConnectionKeys.list() })
    },
  })
}

/**
 * Sync emails for connection
 */
export function useSyncEmailConnection() {
  return useMutation({
    mutationFn: async ({ id, since }: { id: string; since?: Date }) => {
      const response = await api.post<{ success: boolean; data: SyncResult }>(`/email/connections/${id}/sync`, {
        since: since?.toISOString(),
      })
      return response.data.data
    },
  })
}

/**
 * OAuth authorization URL response
 */
interface OAuthUrlResponse {
  success: boolean
  data: {
    authUrl: string
    expiresIn: number
  }
}

/**
 * Hook to get OAuth authorization URL
 * Returns a mutation that fetches the OAuth URL from the backend
 */
export function useGetOAuthUrl() {
  return useMutation({
    mutationFn: async ({
      provider,
      name,
      isDefault,
      isPersonal,
      scope,
      branchId,
      departmentId,
    }: {
      provider: 'gmail' | 'outlook'
      name?: string
      isDefault?: boolean
      isPersonal?: boolean // Deprecated - use scope instead
      scope?: ChannelScope
      branchId?: string | null
      departmentId?: string | null
    }) => {
      const response = await api.post<OAuthUrlResponse>(`/email/oauth/${provider}/authorize`, {
        name,
        isDefault,
        isPersonal,
        scope,
        branchId,
        departmentId,
      })
      return response.data.data
    },
  })
}

/**
 * Start OAuth flow in popup window
 *
 * This function:
 * 1. Calls the authenticated backend endpoint to get the OAuth URL
 * 2. Opens the OAuth provider (Google/Microsoft) URL in a popup
 * 3. Monitors the popup for closure and triggers success callback
 *
 * The OAuth flow happens entirely on the OAuth provider's domain,
 * then redirects to our backend callback which redirects to frontend.
 */
export async function startOAuthFlow(
  provider: 'gmail' | 'outlook',
  options: {
    name?: string
    isDefault?: boolean
    isPersonal?: boolean // Deprecated - use scope instead
    scope?: ChannelScope
    branchId?: string | null
    departmentId?: string | null
    onSuccess?: () => void
    onError?: (error: string) => void
  } = {}
): Promise<void> {
  const { name, isDefault, isPersonal, scope, branchId, departmentId, onSuccess, onError } = options

  try {
    // Get the OAuth URL from our authenticated backend endpoint
    const response = await api.post<OAuthUrlResponse>(`/email/oauth/${provider}/authorize`, {
      name,
      isDefault,
      isPersonal,
      scope,
      branchId,
      departmentId,
    })

    const { authUrl } = response.data.data

    // Calculate popup position (centered)
    const width = 600
    const height = 700
    const left = window.screenX + (window.outerWidth - width) / 2
    const top = window.screenY + (window.outerHeight - height) / 2

    // Open the OAuth provider's authorization page in popup
    const popup = window.open(
      authUrl,
      `oauth-${provider}`,
      `width=${width},height=${height},left=${left},top=${top},popup=yes`
    )

    if (!popup) {
      onError?.('Popup blocked. Please allow popups for this site.')
      return
    }

    // Track if flow has completed to prevent double callbacks
    let flowCompleted = false
    let checkInterval: ReturnType<typeof setInterval> | null = null
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    const cleanup = () => {
      if (checkInterval) {
        clearInterval(checkInterval)
        checkInterval = null
      }
      if (timeoutId) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
    }

    // Poll for popup closure
    checkInterval = setInterval(() => {
      try {
        if (!popup || popup.closed) {
          if (!flowCompleted) {
            flowCompleted = true
            cleanup()
            // Trigger refetch - success will be handled by URL params in EmailIntegrations
            onSuccess?.()
          }
        }
      } catch {
        // Cross-origin error - popup is still on OAuth provider's domain
      }
    }, 500)

    // Cleanup after 10 minutes (matches state expiration)
    timeoutId = setTimeout(
      () => {
        if (!flowCompleted) {
          flowCompleted = true
          cleanup()
          if (popup && !popup.closed) {
            popup.close()
          }
          onError?.('OAuth session expired. Please try again.')
        }
      },
      10 * 60 * 1000
    )
  } catch (error) {
    // Handle API errors
    if (error && typeof error === 'object' && 'response' in error) {
      const axiosError = error as { response?: { data?: { error?: string; message?: string } } }
      const errorMessage =
        axiosError.response?.data?.message || axiosError.response?.data?.error || 'Failed to start OAuth flow'
      onError?.(errorMessage)
    } else {
      onError?.('Failed to start OAuth flow. Please try again.')
    }
  }
}
