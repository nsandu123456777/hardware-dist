/**
 * usePOPIACompliance.ts - POPIA Compliance Dashboard Data & Actions
 *
 * Provides React Query hooks for:
 * - POPIA compliance dashboard analytics
 * - Data Subject Request (DSR) management
 * - Consent management operations
 * - Bulk compliance operations
 * - Compliance audit logs
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

// ============================================================================
// DASHBOARD TYPES
// ============================================================================

export interface POPIAOverviewMetrics {
  complianceScore: number
  consentScore: number
  dataQualityScore: number
  retentionScore: number
  securityScore: number
  totalContacts: number
  lastUpdated: string
}

export interface ConsentMetrics {
  totalContacts: number
  withEmailConsent: number
  withoutEmailConsent: number
  emailConsentRate: number
  doNotEmail: number
  doNotCall: number
  unsubscribed: number
  suppressed: number
  consentAgeBreakdown: {
    lessThan1Year: number
    oneToTwoYears: number
    twoToThreeYears: number
    moreThan3Years: number
    noConsentDate: number
  }
  recentConsentChanges: Array<{
    id: string
    contactId: string
    contactName: string
    action: string
    consentType: string
    source: string
    createdAt: string
  }>
}

export interface DataQualityMetrics {
  totalContacts: number
  missingEmail: number
  missingPhone: number
  missingName: number
  missingAddress: number
  invalidEmailFormat: number
  bouncedEmails: number
  duplicateEmails: number
  duplicatePhones: number
  completenessScore: number
  contactedLast30Days: number
  contactedLast90Days: number
  neverContacted: number
  fieldCompletionRates: {
    email: number
    phone: number
    mobile: number
    address: number
    company: number
  }
}

export interface RetentionMetrics {
  totalContacts: number
  activeLastMonth: number
  inactiveSixMonths: number
  inactiveOneYear: number
  inactiveTwoYears: number
  zombieRecords: number
  suggestedForReview: number
  suggestedForAnonymization: number
  byLifecycleStage: Array<{
    stage: string
    count: number
    avgDaysSinceActivity: number
  }>
  staleRecordsSample: Array<{
    id: string
    name: string
    email: string | null
    lastActivityAt: string | null
    lifecycleStage: string
    daysSinceActivity: number
  }>
}

export interface SpecialPIMetrics {
  withIdNumber: number
  withFinanceData: number
  withLicenseData: number
  withBankDetails: number
  totalWithSpecialPI: number
  specialPIRate: number
  financeApplications: {
    total: number
    withIdDocuments: number
    withBankStatements: number
    withPayslips: number
  }
  testDrivesWithLicenseData: number
  tradeInsWithFinanceInfo: number
}

export interface BranchComplianceData {
  id: string
  name: string
  totalContacts: number
  consentRate: number
  dataQualityScore: number
  staleRecordsPercent: number
  overallScore: number
}

export interface BranchComplianceComparison {
  branches: BranchComplianceData[]
}

export interface POPIADashboardResponse {
  overview: POPIAOverviewMetrics
  consent: ConsentMetrics
  dataQuality: DataQualityMetrics
  retention: RetentionMetrics
  specialPI: SpecialPIMetrics
  branchComparison?: BranchComplianceComparison
}

export interface ReviewContact {
  id: string
  name: string
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  emailConsent: boolean
  lastActivityAt: string | null
  lifecycleStage: string
  bounceCount: number
  createdAt: string
}

export interface ReviewContactsResponse {
  data: ReviewContact[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

// ============================================================================
// DSR (DATA SUBJECT REQUEST) TYPES
// ============================================================================

export type DSRType = 'access' | 'rectification' | 'deletion' | 'portability' | 'restriction' | 'objection'
export type DSRStatus = 'pending' | 'verifying' | 'processing' | 'completed' | 'rejected' | 'cancelled'
export type DSRPriority = 'low' | 'normal' | 'high' | 'urgent'

export interface DataSubjectRequest {
  id: string
  tenantId: string
  contactId: string
  requestType: DSRType
  status: DSRStatus
  priority: DSRPriority
  requestedAt: string
  requestSource: string
  requestMethod: string | null
  requesterName: string | null
  requesterEmail: string | null
  requesterPhone: string | null
  identityVerified: boolean
  identityVerifiedAt: string | null
  verificationMethod: string | null
  assignedTo: string | null
  dueAt: string
  respondedAt: string | null
  completedAt: string | null
  rejectedAt: string | null
  rejectionReason: string | null
  exportFormat: string | null
  exportUrl: string | null
  exportExpiresAt: string | null
  rectificationDetails: Record<string, { old: unknown; new: unknown }> | null
  deletionScope: Record<string, boolean> | null
  deletionDetails: string | null
  internalNotes: string | null
  responseNotes: string | null
  createdAt: string
  updatedAt: string
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
    mobile: string | null
  }
  assignee?: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  isOverdue?: boolean
  daysUntilDue?: number
}

export interface DSRListResponse {
  data: DataSubjectRequest[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface DSRMetrics {
  total: number
  byStatus: Record<DSRStatus, number>
  byType: Record<DSRType, number>
  pending: number
  overdue: number
  avgResponseDays: number
  completedLast30Days: number
}

export interface CreateDSRInput {
  contactId: string
  requestType: DSRType
  requestSource: string
  requestMethod?: string
  requesterName?: string
  requesterEmail?: string
  requesterPhone?: string
  priority?: DSRPriority
  internalNotes?: string
}

export interface UpdateDSRInput {
  status?: DSRStatus
  priority?: DSRPriority
  assignedTo?: string | null
  internalNotes?: string
  responseNotes?: string
  rejectionReason?: string
}

// ============================================================================
// CONSENT & BULK OPERATIONS TYPES
// ============================================================================

export interface BulkConsentInput {
  contactIds: string[]
  action: 'grant' | 'revoke'
  consentType: 'email' | 'sms' | 'call'
  source?: string
  reason?: string
}

export interface BulkAnonymizeInput {
  contactIds: string[]
  preserveDeals?: boolean
  reason: string
}

export interface BulkDeleteInput {
  contactIds: string[]
  deleteDeals?: boolean
  deleteActivities?: boolean
  reason: string
}

export interface BulkOperationResult {
  success: boolean
  processed: number
  failed: number
  errors: string[]
}

export interface ComplianceExportOptions {
  includeConsent?: boolean
  includeConsentLogs?: boolean
  includeDataQuality?: boolean
  includeRetention?: boolean
  includeSpecialPI?: boolean
  branchId?: string
  format?: 'json' | 'csv'
}

export interface ComplianceActionLog {
  id: string
  tenantId: string
  actionType: string
  entityType: string
  entityId: string | null
  details: Record<string, unknown> | null
  affectedCount: number | null
  performedBy: string | null
  performedAt: string
  user?: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
}

export interface AuditLogsResponse {
  data: ComplianceActionLog[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

// ============================================================================
// QUERY KEYS
// ============================================================================

// Base keys to avoid self-reference issues
const POPIA_BASE = ['popia'] as const
const DSR_BASE = [...POPIA_BASE, 'dsr'] as const
const CONSENT_BASE = [...POPIA_BASE, 'consent'] as const

export const popiaKeys = {
  all: POPIA_BASE,
  dashboard: (branchId?: string) => [...POPIA_BASE, 'dashboard', branchId] as const,
  review: (type: string, page: number, limit: number) => [...POPIA_BASE, 'review', type, page, limit] as const,
  dsr: {
    all: DSR_BASE,
    list: (params: Record<string, unknown>) => [...DSR_BASE, 'list', params] as const,
    detail: (id: string) => [...DSR_BASE, 'detail', id] as const,
    metrics: () => [...DSR_BASE, 'metrics'] as const,
    recent: (limit?: number) => [...DSR_BASE, 'recent', limit] as const,
  },
  consent: {
    all: CONSENT_BASE,
    stats: () => [...CONSENT_BASE, 'stats'] as const,
    history: (contactId: string) => [...CONSENT_BASE, 'history', contactId] as const,
    canSend: (contactId: string) => [...CONSENT_BASE, 'canSend', contactId] as const,
  },
  auditLogs: (params: Record<string, unknown>) => [...POPIA_BASE, 'auditLogs', params] as const,
}

// ============================================================================
// DASHBOARD HOOKS
// ============================================================================

interface UsePOPIADashboardOptions {
  branchId?: string
  enabled?: boolean
}

export function usePOPIADashboard(options: UsePOPIADashboardOptions = {}) {
  const { branchId, enabled = true } = options

  return useQuery({
    queryKey: popiaKeys.dashboard(branchId),
    queryFn: async () => {
      const params = branchId && branchId !== 'all' ? { branchId } : {}
      const response = await api.get<{ success: boolean; data: POPIADashboardResponse }>(
        '/compliance/popia/dashboard',
        {
          params,
        }
      )
      return response.data.data
    },
    enabled,
    staleTime: 2 * 60 * 1000,
  })
}

type ReviewType = 'stale' | 'no_consent' | 'duplicates' | 'bounced'

interface UseReviewContactsOptions {
  type: ReviewType
  page?: number
  limit?: number
  enabled?: boolean
}

export function useReviewContacts(options: UseReviewContactsOptions) {
  const { type, page = 1, limit = 20, enabled = true } = options

  return useQuery({
    queryKey: popiaKeys.review(type, page, limit),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: ReviewContactsResponse }>(
        `/compliance/popia/review/${type}`,
        {
          params: { page, limit },
        }
      )
      return response.data.data
    },
    enabled,
  })
}

// ============================================================================
// DATA SUBJECT REQUEST HOOKS
// ============================================================================

interface UseDSRListOptions {
  status?: DSRStatus
  requestType?: DSRType
  assignedTo?: string
  overdueOnly?: boolean
  page?: number
  limit?: number
  enabled?: boolean
}

export function useDSRList(options: UseDSRListOptions = {}) {
  const { enabled = true, ...params } = options

  return useQuery({
    queryKey: popiaKeys.dsr.list(params),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: DSRListResponse }>('/compliance/dsr', {
        params: {
          ...params,
          overdueOnly: params.overdueOnly ? 'true' : undefined,
        },
      })
      return response.data.data
    },
    enabled,
    staleTime: 30 * 1000,
  })
}

export function useDSRDetail(id: string, enabled = true) {
  return useQuery({
    queryKey: popiaKeys.dsr.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: DataSubjectRequest }>(`/compliance/dsr/${id}`)
      return response.data.data
    },
    enabled: enabled && !!id,
  })
}

export function useDSRMetrics(enabled = true) {
  return useQuery({
    queryKey: popiaKeys.dsr.metrics(),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: DSRMetrics }>('/compliance/dsr/metrics')
      return response.data.data
    },
    enabled,
    staleTime: 60 * 1000,
  })
}

export function useRecentDSRs(limit = 10) {
  return useQuery({
    queryKey: popiaKeys.dsr.recent(limit),
    queryFn: async () => {
      const response = await api.get<{
        success: boolean
        data: Array<{
          id: string
          contactName: string
          contactEmail: string | null
          requestType: DSRType
          status: DSRStatus
          requestedAt: string
          dueAt: string
          isOverdue: boolean
        }>
      }>('/compliance/dsr/recent', { params: { limit } })
      return response.data.data
    },
    staleTime: 30 * 1000,
  })
}

export function useCreateDSR() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: CreateDSRInput) => {
      const response = await api.post<{ success: boolean; data: DataSubjectRequest }>('/compliance/dsr', input)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.all })
    },
  })
}

export function useUpdateDSR() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateDSRInput & { id: string }) => {
      const response = await api.patch<{ success: boolean; data: DataSubjectRequest }>(`/compliance/dsr/${id}`, input)
      return response.data.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.all })
    },
  })
}

export function useVerifyDSRIdentity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, verificationMethod }: { id: string; verificationMethod: string }) => {
      const response = await api.post<{ success: boolean; data: DataSubjectRequest }>(`/compliance/dsr/${id}/verify`, {
        verificationMethod,
      })
      return response.data.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.all })
    },
  })
}

export function useCompleteDSRAccess() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      exportFormat,
      exportUrl,
      exportExpiresAt,
      responseNotes,
    }: {
      id: string
      exportFormat: 'json' | 'csv' | 'pdf'
      exportUrl: string
      exportExpiresAt: string
      responseNotes?: string
    }) => {
      const response = await api.post<{ success: boolean; data: DataSubjectRequest }>(
        `/compliance/dsr/${id}/complete-access`,
        {
          exportFormat,
          exportUrl,
          exportExpiresAt,
          responseNotes,
        }
      )
      return response.data.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.all })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.metrics() })
    },
  })
}

export function useCompleteDSRRectification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      rectificationDetails,
      responseNotes,
    }: {
      id: string
      rectificationDetails: Record<string, { old: unknown; new: unknown }>
      responseNotes?: string
    }) => {
      const response = await api.post<{ success: boolean; data: DataSubjectRequest }>(
        `/compliance/dsr/${id}/complete-rectification`,
        {
          rectificationDetails,
          responseNotes,
        }
      )
      return response.data.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.all })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.metrics() })
    },
  })
}

export function useCompleteDSRDeletion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      deletionScope,
      deletionDetails,
      responseNotes,
    }: {
      id: string
      deletionScope: {
        contacts?: boolean
        deals?: boolean
        activities?: boolean
        quotes?: boolean
        invoices?: boolean
        consentLogs?: boolean
        financeApplications?: boolean
        testDrives?: boolean
        tradeIns?: boolean
      }
      deletionDetails?: string
      responseNotes?: string
    }) => {
      const response = await api.post<{ success: boolean; data: DataSubjectRequest }>(
        `/compliance/dsr/${id}/complete-deletion`,
        {
          deletionScope,
          deletionDetails,
          responseNotes,
        }
      )
      return response.data.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.all })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.metrics() })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dashboard() })
    },
  })
}

export function useRejectDSR() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, rejectionReason }: { id: string; rejectionReason: string }) => {
      const response = await api.patch<{ success: boolean; data: DataSubjectRequest }>(`/compliance/dsr/${id}`, {
        status: 'rejected',
        rejectionReason,
      })
      return response.data.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.all })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dsr.metrics() })
    },
  })
}

export function useGenerateContactExport() {
  return useMutation({
    mutationFn: async ({ contactId, format = 'json' }: { contactId: string; format?: 'json' | 'csv' }) => {
      const response = await api.get<{ success: boolean; data: { data: string; format: string } }>(
        `/compliance/dsr/export/${contactId}`,
        { params: { format } }
      )
      return response.data.data
    },
  })
}

// ============================================================================
// CONSENT MANAGEMENT HOOKS
// ============================================================================

export function useConsentStats() {
  return useQuery({
    queryKey: popiaKeys.consent.stats(),
    queryFn: async () => {
      const response = await api.get<{
        success: boolean
        data: {
          total: number
          consented: number
          consentRate: string
          unsubscribed: number
          doNotEmail: number
        }
      }>('/compliance/consent/stats')
      return response.data.data
    },
    staleTime: 60 * 1000,
  })
}

export function useConsentHistory(contactId: string, enabled = true) {
  return useQuery({
    queryKey: popiaKeys.consent.history(contactId),
    queryFn: async () => {
      const response = await api.get<{
        success: boolean
        data: {
          history: Array<{
            id: string
            action: string
            consentType: string
            previousValue: boolean | null
            newValue: boolean
            source: string
            createdAt: string
          }>
        }
      }>(`/compliance/contacts/${contactId}/consent-history`)
      return response.data.data.history
    },
    enabled: enabled && !!contactId,
  })
}

export function useCanSendEmail(contactId: string, enabled = true) {
  return useQuery({
    queryKey: popiaKeys.consent.canSend(contactId),
    queryFn: async () => {
      const response = await api.get<{
        success: boolean
        data: { canSend: boolean; reason?: string }
      }>(`/compliance/contacts/${contactId}/can-send`)
      return response.data.data
    },
    enabled: enabled && !!contactId,
  })
}

export function useGrantConsent() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ contactId, source = 'admin' }: { contactId: string; source?: string }) => {
      const response = await api.post<{ success: boolean }>(`/compliance/contacts/${contactId}/consent`, { source })
      return response.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.consent.history(variables.contactId) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.consent.canSend(variables.contactId) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.consent.stats() })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dashboard() })
    },
  })
}

export function useRevokeConsent() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ contactId, reason }: { contactId: string; reason?: string }) => {
      const response = await api.delete<{ success: boolean }>(`/compliance/contacts/${contactId}/consent`, {
        data: { reason },
      })
      return response.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.consent.history(variables.contactId) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.consent.canSend(variables.contactId) })
      queryClient.invalidateQueries({ queryKey: popiaKeys.consent.stats() })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dashboard() })
    },
  })
}

export function useBulkConsent() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: BulkConsentInput) => {
      const response = await api.post<{ success: boolean; data: BulkOperationResult }>(
        '/compliance/consent/bulk',
        input
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.consent.all })
      queryClient.invalidateQueries({ queryKey: popiaKeys.dashboard() })
    },
  })
}

// ============================================================================
// BULK OPERATIONS HOOKS
// ============================================================================

export function useBulkAnonymize() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: BulkAnonymizeInput) => {
      const response = await api.post<{ success: boolean; data: BulkOperationResult }>(
        '/compliance/bulk/anonymize',
        input
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dashboard() })
      queryClient.invalidateQueries({ queryKey: ['contacts'] })
    },
  })
}

export function useBulkDelete() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: BulkDeleteInput) => {
      const response = await api.post<{ success: boolean; data: BulkOperationResult }>('/compliance/bulk/delete', input)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: popiaKeys.dashboard() })
      queryClient.invalidateQueries({ queryKey: ['contacts'] })
    },
  })
}

export function useExportComplianceReport() {
  return useMutation({
    mutationFn: async (options: ComplianceExportOptions = {}) => {
      const response = await api.post<{ success: boolean; data: Record<string, unknown> | { csv: string } }>(
        '/compliance/export/report',
        options
      )
      return response.data.data
    },
  })
}

// ============================================================================
// AUDIT LOGS HOOKS
// ============================================================================

interface UseAuditLogsOptions {
  actionType?: string
  entityType?: string
  performedBy?: string
  startDate?: string
  endDate?: string
  page?: number
  limit?: number
  enabled?: boolean
}

export function useAuditLogs(options: UseAuditLogsOptions = {}) {
  const { enabled = true, ...params } = options

  return useQuery({
    queryKey: popiaKeys.auditLogs(params),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: AuditLogsResponse }>('/compliance/audit-logs', {
        params,
      })
      return response.data.data
    },
    enabled,
  })
}
