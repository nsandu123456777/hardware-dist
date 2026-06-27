import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'

// ============================================
// TYPES
// ============================================

export interface ChannelPreference {
  email: boolean
  inApp: boolean
}

export interface NotificationPreferences {
  id: string
  userId: string
  tenantId: string
  emailEnabled: boolean
  inAppEnabled: boolean
  dealCreated: ChannelPreference
  dealStageChanged: ChannelPreference
  dealWon: ChannelPreference
  dealLost: ChannelPreference
  taskAssigned: ChannelPreference
  taskDueSoon: ChannelPreference
  taskOverdue: ChannelPreference
  taskCompleted: ChannelPreference
  contactCreated: ChannelPreference
  contactUpdated: ChannelPreference
  teamMemberJoined: ChannelPreference
  teamMemberLeft: ChannelPreference
  sequenceCompleted: ChannelPreference
  sequenceError: ChannelPreference
  sequenceReply: ChannelPreference
  invoicePaid: ChannelPreference
  invoiceOverdue: ChannelPreference
  quoteViewed: ChannelPreference
  quoteAccepted: ChannelPreference
  quoteRejected: ChannelPreference
  quoteExpired: ChannelPreference
  meetingBooked: ChannelPreference
  meetingCancelled: ChannelPreference
  meetingRescheduled: ChannelPreference
  meetingReminder: ChannelPreference
  emailReceived: ChannelPreference
  conversationAssigned: ChannelPreference
  mention: ChannelPreference
  dailyDigest: boolean
  weeklyDigest: boolean
  digestTime: string
  digestTimezone: string
}

export interface UserPreferences {
  timezone: string
  language: string
  dateFormat: string
  timeFormat: string
  theme: string
  fontSize: string
  density: string
  reducedMotion: boolean
  highContrast: boolean
}

export interface ApiKey {
  id: string
  name: string
  environment: 'test' | 'live'
  keyPrefix: string
  lastUsedAt: string | null
  expiresAt: string | null
  revokedAt: string | null
  createdAt: string
}

export interface ApiKeyWithSecret extends ApiKey {
  key: string // Full key shown only on creation
}

export interface TwoFactorStatus {
  isEnabled: boolean
  enabledAt: string | null
  backupCodesRemaining: number
}

export interface TwoFactorSetup {
  secret: string
  otpAuthUrl: string
}

export interface Session {
  id: string
  deviceType: string
  browser: string
  os: string
  ipAddress: string
  lastActiveAt: string
  createdAt: string
  location: string | null
}

export interface LoginHistoryEntry {
  id: string
  success: boolean
  method: string
  ipAddress: string
  deviceType: string
  browser: string
  os: string
  location: string | null
  createdAt: string
  failReason: string | null
}

export interface ExportJob {
  jobId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  totalRecords: number | null
  processedRecords?: number
  progress?: number
  downloadUrl?: string
  error?: string
  expiresAt?: string
}

export interface DataImportResult {
  success: boolean
  totalRows: number
  imported: number
  skipped: number
  errors: Array<{ row: number; error: string }>
}

export interface DataRetentionStats {
  totalContacts: number
  deletedContacts: number
  inactiveContacts30d: number
  inactiveContacts90d: number
  oldContacts1y: number
}

export interface TimezoneOption {
  value: string
  label: string
  offset: string
}

export interface DateFormatOption {
  value: string
  label: string
  example: string
}

export interface WebhookEndpoint {
  id: string
  url: string
  description: string | null
  events: string[]
  secret: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface WebhookDelivery {
  id: string
  eventType: string
  status: 'pending' | 'success' | 'failed'
  attempts: number
  responseCode: number | null
  responseTime: number | null
  errorMessage: string | null
  createdAt: string
  completedAt: string | null
  payload: Record<string, unknown>
}

// ============================================
// QUERY KEYS
// ============================================

export const settingsKeys = {
  all: ['settings'] as const,
  notificationPreferences: () => [...settingsKeys.all, 'notification-preferences'] as const,
  userPreferences: () => [...settingsKeys.all, 'preferences'] as const,
  timezones: () => [...settingsKeys.all, 'timezones'] as const,
  dateFormats: () => [...settingsKeys.all, 'date-formats'] as const,
  apiKeys: (environment?: 'test' | 'live') => [...settingsKeys.all, 'api-keys', environment] as const,
  webhooks: () => [...settingsKeys.all, 'webhooks'] as const,
  webhookDeliveries: (id: string) => [...settingsKeys.all, 'webhooks', id, 'deliveries'] as const,
  twoFactorStatus: () => [...settingsKeys.all, 'security', '2fa-status'] as const,
  sessions: () => [...settingsKeys.all, 'security', 'sessions'] as const,
  loginHistory: () => [...settingsKeys.all, 'security', 'login-history'] as const,
  retentionStats: () => [...settingsKeys.all, 'data', 'retention-stats'] as const,
  exportJob: (jobId: string) => [...settingsKeys.all, 'export-job', jobId] as const,
}

// ============================================
// NOTIFICATION PREFERENCES
// ============================================

export function useNotificationPreferences() {
  return useQuery({
    queryKey: settingsKeys.notificationPreferences(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<NotificationPreferences>>('/settings/notification-preferences')
      return response.data.data
    },
  })
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: Partial<NotificationPreferences>) => {
      const response = await api.patch<ApiResponse<NotificationPreferences>>('/settings/notification-preferences', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.notificationPreferences() })
    },
  })
}

// ============================================
// USER PREFERENCES
// ============================================

export function useUserPreferences() {
  return useQuery({
    queryKey: settingsKeys.userPreferences(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<UserPreferences>>('/settings/preferences')
      return response.data.data
    },
  })
}

export function useUpdateUserPreferences() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: Partial<UserPreferences>) => {
      const response = await api.patch<ApiResponse<UserPreferences>>('/settings/preferences', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.userPreferences() })
    },
  })
}

export function useResetUserPreferences() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const response = await api.post<ApiResponse<UserPreferences>>('/settings/preferences/reset')
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.userPreferences() })
    },
  })
}

export function useTimezones() {
  return useQuery({
    queryKey: settingsKeys.timezones(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<TimezoneOption[]>>('/settings/preferences/timezones')
      return response.data.data
    },
    staleTime: Infinity, // Timezones don't change
  })
}

export function useDateFormats() {
  return useQuery({
    queryKey: settingsKeys.dateFormats(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<DateFormatOption[]>>('/settings/preferences/date-formats')
      return response.data.data
    },
    staleTime: Infinity, // Date formats don't change
  })
}

// ============================================
// API KEYS
// ============================================

export function useApiKeys(environment?: 'test' | 'live') {
  return useQuery({
    queryKey: settingsKeys.apiKeys(environment),
    queryFn: async () => {
      const params = environment ? { environment } : {}
      const response = await api.get<ApiResponse<ApiKey[]>>('/settings/api-keys', { params })
      return response.data.data
    },
  })
}

export function useCreateApiKey() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: { name: string; environment: 'test' | 'live'; expiresAt?: string }) => {
      const response = await api.post<ApiResponse<ApiKeyWithSecret>>('/settings/api-keys', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.apiKeys() })
    },
  })
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<ApiKey>>(`/settings/api-keys/${id}/revoke`)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.apiKeys() })
    },
  })
}

export function useDeleteApiKey() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/settings/api-keys/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.apiKeys() })
    },
  })
}

// ============================================
// WEBHOOKS
// ============================================

export function useWebhooks() {
  return useQuery({
    queryKey: settingsKeys.webhooks(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<WebhookEndpoint[]>>('/settings/webhooks')
      return response.data.data
    },
  })
}

export function useCreateWebhook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: { url: string; description?: string; events: string[] }) => {
      const response = await api.post<ApiResponse<WebhookEndpoint>>('/settings/webhooks', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.webhooks() })
    },
  })
}

export function useUpdateWebhook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string
      data: { url?: string; description?: string; events?: string[]; isActive?: boolean }
    }) => {
      const response = await api.patch<ApiResponse<WebhookEndpoint>>(`/settings/webhooks/${id}`, data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.webhooks() })
    },
  })
}

export function useDeleteWebhook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/settings/webhooks/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.webhooks() })
    },
  })
}

export function useRotateWebhookSecret() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<WebhookEndpoint>>(`/settings/webhooks/${id}/rotate-secret`)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.webhooks() })
    },
  })
}

export function useWebhookDeliveries(id: string) {
  return useQuery({
    queryKey: settingsKeys.webhookDeliveries(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<WebhookDelivery[]>>(`/settings/webhooks/${id}/deliveries`)
      return response.data.data
    },
  })
}

export function useTestWebhook() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ success: boolean; deliveryId: string }>>(
        `/settings/webhooks/${id}/test`
      )
      return response.data.data
    },
  })
}

// ============================================
// SECURITY - TWO-FACTOR AUTH
// ============================================

export function useTwoFactorStatus() {
  return useQuery({
    queryKey: settingsKeys.twoFactorStatus(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<TwoFactorStatus>>('/settings/security/2fa/status')
      return response.data.data
    },
  })
}

export function useSetupTwoFactor() {
  return useMutation({
    mutationFn: async () => {
      const response = await api.post<ApiResponse<TwoFactorSetup>>('/settings/security/2fa/setup')
      return response.data.data
    },
  })
}

export function useVerifyTwoFactor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (token: string) => {
      const response = await api.post<ApiResponse<{ success: boolean; backupCodes: string[] }>>(
        '/settings/security/2fa/verify',
        { token }
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.twoFactorStatus() })
    },
  })
}

export function useDisableTwoFactor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (token: string) => {
      const response = await api.post<ApiResponse<{ success: boolean }>>('/settings/security/2fa/disable', { token })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.twoFactorStatus() })
    },
  })
}

export function useRegenerateBackupCodes() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (token: string) => {
      const response = await api.post<ApiResponse<{ backupCodes: string[] }>>('/settings/security/2fa/backup-codes', {
        token,
      })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.twoFactorStatus() })
    },
  })
}

// ============================================
// SECURITY - SESSIONS
// ============================================

export function useSessions() {
  return useQuery({
    queryKey: settingsKeys.sessions(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Session[]>>('/settings/security/sessions')
      return response.data.data
    },
  })
}

export function useRevokeSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (sessionId: string) => {
      await api.delete(`/settings/security/sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.sessions() })
    },
  })
}

export function useRevokeAllSessions() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await api.post('/settings/security/sessions/revoke-all')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.sessions() })
    },
  })
}

// ============================================
// SECURITY - LOGIN HISTORY
// ============================================

export function useLoginHistory(limit?: number) {
  return useQuery({
    queryKey: settingsKeys.loginHistory(),
    queryFn: async () => {
      const params = limit ? { limit } : {}
      const response = await api.get<ApiResponse<LoginHistoryEntry[]>>('/settings/security/login-history', { params })
      return response.data.data
    },
  })
}

// ============================================
// DATA MANAGEMENT - EXPORT
// ============================================

export function useCreateExport() {
  return useMutation({
    mutationFn: async (data: {
      entities: string[]
      format: 'json' | 'csv'
      dateRange?: { start: string; end: string }
      includeDeleted?: boolean
    }) => {
      const response = await api.post<ApiResponse<ExportJob>>('/settings/data/exports', data)
      return response.data.data
    },
  })
}

export function useExportJobStatus(jobId: string | null, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: settingsKeys.exportJob(jobId || ''),
    queryFn: async () => {
      if (!jobId) return null
      const response = await api.get<ApiResponse<ExportJob>>(`/settings/data/exports/${jobId}`)
      return response.data.data
    },
    enabled: Boolean(jobId) && options?.enabled !== false,
    refetchInterval: (query) => {
      const data = query.state.data
      // Poll every 2 seconds if pending or processing, otherwise stop
      if (data?.status === 'pending' || data?.status === 'processing') {
        return 2000
      }
      return false
    },
  })
}

// ============================================
// DATA MANAGEMENT - IMPORT
// ============================================

export function useImportData() {
  return useMutation({
    mutationFn: async (data: {
      entity: 'contacts' | 'companies' | 'products'
      data: Array<Record<string, unknown>>
    }) => {
      const response = await api.post<ApiResponse<DataImportResult>>('/settings/data/imports', data)
      return response.data.data
    },
  })
}

// ============================================
// DATA MANAGEMENT - GDPR
// ============================================

export function useGdprDataAccess() {
  return useMutation({
    mutationFn: async (email: string) => {
      const response = await api.post<ApiResponse<Record<string, unknown>>>('/settings/data/gdpr/access', { email })
      return response.data.data
    },
  })
}

export function useGdprDataDelete() {
  return useMutation({
    mutationFn: async (email: string) => {
      const response = await api.post<ApiResponse<{ message: string }>>('/settings/data/gdpr/delete', { email })
      return response.data
    },
  })
}

export function useDataRetentionStats() {
  return useQuery({
    queryKey: settingsKeys.retentionStats(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<DataRetentionStats>>('/settings/data/gdpr/retention-stats')
      return response.data.data
    },
  })
}

// ============================================
// ACCOUNT DELETION
// ============================================

export function useDeleteAccount() {
  return useMutation({
    mutationFn: async (data: { password: string; confirmEmail: string; twoFactorCode?: string }) => {
      const response = await api.post<
        ApiResponse<{
          message: string
          deletionDate: string
          gracePeriodDays: number
        }>
      >('/settings/account', data)
      return response.data.data
    },
  })
}

export function useCancelAccountDeletion() {
  return useMutation({
    mutationFn: async (password: string) => {
      const response = await api.post<ApiResponse<{ message: string }>>('/settings/account/cancel', { password })
      return response.data.data
    },
  })
}

export function useAccountDeletionStatus() {
  return useQuery({
    queryKey: ['accountDeletionStatus'],
    queryFn: async () => {
      const response = await api.get<
        ApiResponse<{
          scheduled: boolean
          deletionDate?: string
          requestedAt?: string
        }>
      >('/settings/account/status')
      return response.data.data
    },
  })
}
