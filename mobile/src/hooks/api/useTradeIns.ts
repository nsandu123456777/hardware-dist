import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { TradeIn, ApiResponse } from '@/types/api'

// Query keys
export const tradeInKeys = {
  all: ['trade-ins'] as const,
  lists: () => [...tradeInKeys.all, 'list'] as const,
  list: (params: TradeInListParams) => [...tradeInKeys.lists(), params] as const,
  details: () => [...tradeInKeys.all, 'detail'] as const,
  detail: (id: string) => [...tradeInKeys.details(), id] as const,
}

export interface TradeInListParams {
  search?: string
  status?: TradeInStatusType | TradeInStatusType[]
  contactId?: string
  branchId?: string
  limit?: number
  page?: number
}

export type TradeInStatusType =
  | 'PENDING'
  | 'APPRAISED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELLED'

export type ConditionRating = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR'

// API response structure
interface TradeInsApiResponse {
  success: boolean
  data: TradeIn[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

interface TradeInApiResponse {
  success: boolean
  data: {
    tradeIn: TradeIn
  }
}

export function useTradeIns(params?: TradeInListParams) {
  return useQuery({
    queryKey: tradeInKeys.list(params || {}),
    queryFn: async () => {
      const response = await api.get<TradeInsApiResponse>('/automotive/trade-ins', { params })
      return {
        data: response.data.data,
        pagination: {
          offset: (response.data.meta.page - 1) * response.data.meta.limit,
          limit: response.data.meta.limit,
          total: response.data.meta.total,
          hasMore: response.data.meta.page < response.data.meta.totalPages,
        },
      }
    },
  })
}

export function useTradeIn(id: string) {
  return useQuery({
    queryKey: tradeInKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<TradeInApiResponse>(`/automotive/trade-ins/${id}`)
      return response.data.data.tradeIn
    },
    enabled: !!id,
  })
}

interface CreateTradeInData {
  contactId?: string
  make: string
  model: string
  year: number
  variant?: string
  mileage: number
  vin?: string
  registrationNo?: string
  exteriorColor?: string
  exteriorCondition?: ConditionRating
  interiorCondition?: ConditionRating
  mechanicalCondition?: ConditionRating
  hasDamage?: boolean
  damageDescription?: string
  notes?: string
}

export function useCreateTradeIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateTradeInData) => {
      const response = await api.post<TradeInApiResponse>('/automotive/trade-ins', data)
      return response.data.data.tradeIn
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
    },
  })
}

interface UpdateTradeInData {
  make?: string
  model?: string
  year?: number
  variant?: string
  mileage?: number
  vin?: string
  registrationNo?: string
  exteriorColor?: string
  exteriorCondition?: ConditionRating
  interiorCondition?: ConditionRating
  mechanicalCondition?: ConditionRating
  hasDamage?: boolean
  damageDescription?: string
  notes?: string
  offeredValue?: number
  acceptedValue?: number
}

export function useUpdateTradeIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTradeInData }) => {
      const response = await api.patch<TradeInApiResponse>(`/automotive/trade-ins/${id}`, data)
      return response.data.data.tradeIn
    },
    onSuccess: (tradeIn) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.setQueryData(tradeInKeys.detail(tradeIn.id), tradeIn)
    },
  })
}

export function useUpdateTradeInStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: TradeInStatusType; notes?: string }) => {
      const response = await api.patch<TradeInApiResponse>(`/automotive/trade-ins/${id}/status`, { status, notes })
      return response.data.data.tradeIn
    },
    onSuccess: (tradeIn) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.setQueryData(tradeInKeys.detail(tradeIn.id), tradeIn)
    },
  })
}

export function useApproveTradeIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const response = await api.post<TradeInApiResponse>(`/automotive/trade-ins/${id}/approve`, { notes })
      return response.data.data.tradeIn
    },
    onSuccess: (tradeIn) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.setQueryData(tradeInKeys.detail(tradeIn.id), tradeIn)
    },
  })
}

export function useRejectTradeIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api.post<TradeInApiResponse>(`/automotive/trade-ins/${id}/reject`, { reason })
      return response.data.data.tradeIn
    },
    onSuccess: (tradeIn) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
      queryClient.setQueryData(tradeInKeys.detail(tradeIn.id), tradeIn)
    },
  })
}

export function useDeleteTradeIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/trade-ins/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() })
    },
  })
}
