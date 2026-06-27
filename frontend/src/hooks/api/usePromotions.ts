import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type {
  Promotion,
  PromotionListParams,
  CreatePromotionData,
  UpdatePromotionData,
  ValidatePromotionCodeInput,
  ValidatePromotionResult,
  ApplyPromotionInput,
  PromotionUsage,
} from '@/types/api'

// ============================================
// Query Keys
// ============================================

export const promotionKeys = {
  all: ['promotions'] as const,
  lists: () => [...promotionKeys.all, 'list'] as const,
  list: (params: PromotionListParams) => [...promotionKeys.lists(), params] as const,
  details: () => [...promotionKeys.all, 'detail'] as const,
  detail: (id: string) => [...promotionKeys.details(), id] as const,
  usage: (id: string) => [...promotionKeys.all, 'usage', id] as const,
}

// ============================================
// API Response Types
// ============================================

interface ListPromotionsResponse {
  success: boolean
  data: Promotion[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface PromotionResponse {
  success: boolean
  data: {
    promotion: Promotion
  }
}

interface ValidatePromotionResponse {
  success: boolean
  data: ValidatePromotionResult
}

interface ApplyPromotionResponse {
  success: boolean
  data: {
    usage: PromotionUsage
  }
}

interface UsageHistoryResponse {
  success: boolean
  data: {
    usages: PromotionUsage[]
  }
}

// ============================================
// List Promotions
// ============================================

export function usePromotions(params: PromotionListParams = {}) {
  return useQuery({
    queryKey: promotionKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ListPromotionsResponse>('/promotions', { params })
      return {
        promotions: response.data.data,
        pagination: response.data.meta,
      }
    },
  })
}

// ============================================
// Get Single Promotion
// ============================================

export function usePromotion(id: string | undefined) {
  return useQuery({
    queryKey: promotionKeys.detail(id ?? ''),
    queryFn: async () => {
      const response = await api.get<PromotionResponse>(`/promotions/${id}`)
      return response.data.data.promotion
    },
    enabled: !!id,
  })
}

// ============================================
// Create Promotion
// ============================================

export function useCreatePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreatePromotionData) => {
      const response = await api.post<PromotionResponse>('/promotions', data)
      return response.data.data.promotion
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: promotionKeys.lists() })
    },
  })
}

// ============================================
// Update Promotion
// ============================================

export function useUpdatePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdatePromotionData }) => {
      const response = await api.patch<PromotionResponse>(`/promotions/${id}`, data)
      return response.data.data.promotion
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: promotionKeys.lists() })
      queryClient.invalidateQueries({ queryKey: promotionKeys.detail(variables.id) })
    },
  })
}

// ============================================
// Delete Promotion
// ============================================

export function useDeletePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/promotions/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: promotionKeys.lists() })
    },
  })
}

// ============================================
// Validate Promotion Code
// ============================================

export function useValidatePromotionCode() {
  return useMutation({
    mutationFn: async (input: ValidatePromotionCodeInput) => {
      const response = await api.post<ValidatePromotionResponse>('/promotions/validate', input)
      return response.data.data
    },
  })
}

// ============================================
// Apply Promotion (Record Usage)
// ============================================

export function useApplyPromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: ApplyPromotionInput) => {
      const response = await api.post<ApplyPromotionResponse>('/promotions/apply', input)
      return response.data.data.usage
    },
    onSuccess: () => {
      // Invalidate all promotion lists to update usage counts
      queryClient.invalidateQueries({ queryKey: promotionKeys.lists() })
    },
  })
}

// ============================================
// Get Promotion Usage History
// ============================================

export function usePromotionUsage(id: string | undefined) {
  return useQuery({
    queryKey: promotionKeys.usage(id ?? ''),
    queryFn: async () => {
      const response = await api.get<UsageHistoryResponse>(`/promotions/${id}/usage`)
      return response.data.data.usages
    },
    enabled: !!id,
  })
}
