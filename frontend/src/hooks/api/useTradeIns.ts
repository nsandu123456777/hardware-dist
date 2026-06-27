import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/api'
import type {
  TradeIn,
  TradeInListParams,
  CreateTradeInInput,
  UpdateTradeInInput,
  TradeInStatus,
  UpdateFinanceInfoInput,
  UpdateSettlementInfoInput,
  RequestClearanceInput,
  ReceiveClearanceInput,
  TradeInActivity,
  TradeInOverviewResponse,
} from '@/types/trade-in'
import type { PaginatedResponse } from '@/types/api'
import type { Vehicle } from '@/types/vehicle'

// Response type for update with auto-progression info
interface TradeInUpdateResponse extends TradeIn {
  autoProgressed?: boolean
  previousStatus?: string | null
  progressionReason?: string | null
}

// Response type for request-approval endpoint
interface RequestApprovalResponse {
  tradeIn: TradeIn
  autoApproved: boolean
}

// Status labels for toast notifications
const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  APPRAISED: 'Appraised',
  PENDING_APPROVAL: 'Pending Approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export const tradeInKeys = {
  all: ['trade-ins'] as const,
  lists: () => [...tradeInKeys.all, 'list'] as const,
  list: (params: TradeInListParams) => [...tradeInKeys.lists(), params] as const,
  details: () => [...tradeInKeys.all, 'detail'] as const,
  detail: (id: string) => [...tradeInKeys.details(), id] as const,
  overview: (branchId?: string) => [...tradeInKeys.all, 'overview', { branchId }] as const,
}

// Response types (following API_PATTERNS.md)
interface TradeInsListResponse {
  success: boolean
  data: TradeIn[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

async function fetchTradeIns(params: TradeInListParams = {}): Promise<PaginatedResponse<TradeIn>> {
  const response = await api.get<TradeInsListResponse>('/automotive/trade-ins', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<TradeIn>
}

export function useTradeIns(params: TradeInListParams = {}) {
  return useQuery({
    queryKey: tradeInKeys.list(params),
    queryFn: () => fetchTradeIns(params),
  })
}

export async function prefetchTradeIns(queryClient: QueryClient, params: TradeInListParams = {}): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: tradeInKeys.list(params),
    queryFn: () => fetchTradeIns(params),
  })
}

export function useTradeIn(id: string) {
  return useQuery({
    queryKey: tradeInKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { tradeIn: TradeIn } }>(`/automotive/trade-ins/${id}`)
      // Single item: response.data.data.tradeIn (API_PATTERNS.md Section 5)
      return response.data.data.tradeIn
    },
    enabled: !!id,
  })
}

export function useCreateTradeIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateTradeInInput) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>('/automotive/trade-ins', data)
      return response.data.data.tradeIn
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
    },
  })
}

export function useUpdateTradeIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTradeInInput }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeInUpdateResponse } }>(
        `/automotive/trade-ins/${id}`,
        data
      )
      return response.data.data.tradeIn
    },
    onSuccess: (tradeIn, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })

      // Show toast notification if auto-progression occurred
      if (tradeIn.autoProgressed && tradeIn.status) {
        const statusLabel = STATUS_LABELS[tradeIn.status] || tradeIn.status
        toast.success(`Trade-in progressed to ${statusLabel}`, {
          description: tradeIn.progressionReason || undefined,
        })
      }
    },
  })
}

export function useUpdateTradeInStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: TradeInStatus; notes?: string }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/status`,
        { status, notes }
      )
      return response.data.data.tradeIn
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useRequestApproval() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<{ success: boolean; data: RequestApprovalResponse }>(
        `/automotive/trade-ins/${id}/request-approval`
      )
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useApproveTradeIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/approve`,
        { notes }
      )
      return response.data.data.tradeIn
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useRejectTradeIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/reject`,
        { reason }
      )
      return response.data.data.tradeIn
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useConvertTradeIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn; vehicle: Vehicle } }>(
        `/automotive/trade-ins/${id}/convert`
      )
      return response.data.data
    },
    onSuccess: ({ tradeIn }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(tradeIn.id) })
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
    },
  })
}

export function useDeleteTradeIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/trade-ins/${id}`)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
    },
  })
}

export function useAvailableTradeIns(filters: {
  search?: string
  contactId?: string
  excludeDealId?: string
  enabled?: boolean
}) {
  const { search, contactId, excludeDealId, enabled = true } = filters

  return useQuery({
    queryKey: ['trade-ins', 'available', { search, contactId, excludeDealId }],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      if (contactId) params.append('contactId', contactId)
      if (excludeDealId) params.append('excludeDealId', excludeDealId)

      const response = await api.get<{ success: boolean; data: { tradeIns: TradeIn[] } }>(
        `/automotive/trade-ins/available?${params}`
      )
      return response.data.data.tradeIns
    },
    enabled,
    staleTime: 30000,
  })
}

// ============================================
// Finance/Settlement Hooks (Phase 1)
// ============================================

export function useUpdateFinanceInfo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFinanceInfoInput }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/finance`,
        data
      )
      return response.data.data.tradeIn
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useUpdateSettlementInfo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateSettlementInfoInput }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/settlement`,
        data
      )
      return response.data.data.tradeIn
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useRequestClearance() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data?: RequestClearanceInput }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn; message: string } }>(
        `/automotive/trade-ins/${id}/clearance/request`,
        data || {}
      )
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useReceiveClearance() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data?: ReceiveClearanceInput }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn; message: string } }>(
        `/automotive/trade-ins/${id}/clearance/receive`,
        data || {}
      )
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

export function useCompleteClearance() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn; message: string } }>(
        `/automotive/trade-ins/${id}/clearance/complete`
      )
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
    },
  })
}

// ============================================
// Activity Hooks (Phase 2)
// ============================================

export function useAddTradeInComment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment: string }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/comments`,
        { comment }
      )
      return response.data.data.tradeIn
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: ['trade-ins', 'activities', id] })
    },
  })
}

export function useTradeInActivities(id: string, options?: { limit?: number; offset?: number; enabled?: boolean }) {
  const { limit = 50, offset = 0, enabled = true } = options || {}

  return useQuery({
    queryKey: ['trade-ins', 'activities', id, { limit, offset }],
    queryFn: async () => {
      const response = await api.get<{
        success: boolean
        data: { items: TradeInActivity[]; total: number }
      }>(`/automotive/trade-ins/${id}/activities`, { params: { limit, offset } })
      return response.data.data
    },
    enabled: enabled && !!id,
  })
}

// ============================================
// Overview Hook (Action-Based Dashboard)
// ============================================

export function useTradeInOverview(options?: { branchId?: string }) {
  const branchId = options?.branchId

  return useQuery({
    queryKey: tradeInKeys.overview(branchId),
    queryFn: async () => {
      const params = branchId ? { branchId } : undefined
      const response = await api.get<{ success: boolean; data: TradeInOverviewResponse }>(
        '/automotive/trade-ins/overview',
        { params }
      )
      return response.data.data
    },
  })
}
