/**
 * A/B Testing Hooks
 * React Query hooks for email campaign A/B testing
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ABTest, ABTestResults, ABTestStatus, CreateABTestInput, UpdateABTestInput } from '@/types/ab-test'

// =====================================================
// QUERY KEYS
// =====================================================

export const abTestKeys = {
  all: ['ab-tests'] as const,
  lists: () => [...abTestKeys.all, 'list'] as const,
  list: (filters?: { campaignId?: string; status?: ABTestStatus }) => [...abTestKeys.lists(), filters] as const,
  details: () => [...abTestKeys.all, 'detail'] as const,
  detail: (id: string) => [...abTestKeys.details(), id] as const,
  results: (id: string) => [...abTestKeys.all, 'results', id] as const,
}

// =====================================================
// RESPONSE TYPES
// =====================================================

interface ListResponse {
  success: boolean
  data: ABTest[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface DetailResponse {
  success: boolean
  data: ABTest
}

interface ResultsResponse {
  success: boolean
  data: ABTestResults
}

// =====================================================
// LIST PARAMS
// =====================================================

export interface ABTestListParams {
  page?: number
  limit?: number
  campaignId?: string
  status?: ABTestStatus
}

// =====================================================
// QUERIES
// =====================================================

export function useABTests(params?: ABTestListParams) {
  return useQuery({
    queryKey: abTestKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ListResponse>('/ab-tests', { params })
      return {
        tests: response.data.data,
        meta: response.data.meta,
      }
    },
  })
}

export function useABTest(id: string) {
  return useQuery({
    queryKey: abTestKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<DetailResponse>(`/ab-tests/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useABTestResults(id: string) {
  return useQuery({
    queryKey: abTestKeys.results(id),
    queryFn: async () => {
      const response = await api.get<ResultsResponse>(`/ab-tests/${id}/results`)
      return response.data.data
    },
    enabled: !!id,
    refetchInterval: (query) => {
      // Auto-refresh while test is running
      return query.state.data?.status === 'running' ? 30000 : false
    },
  })
}

// =====================================================
// MUTATIONS
// =====================================================

export function useCreateABTest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateABTestInput) => {
      const response = await api.post<DetailResponse>('/ab-tests', data)
      return response.data.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: abTestKeys.lists() })
      // Also invalidate campaign detail as it may show test info
      if (data.campaignId) {
        queryClient.invalidateQueries({ queryKey: ['campaigns', 'detail', data.campaignId] })
      }
    },
  })
}

export function useUpdateABTest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateABTestInput }) => {
      const response = await api.put<DetailResponse>(`/ab-tests/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: abTestKeys.lists() })
      queryClient.invalidateQueries({ queryKey: abTestKeys.detail(id) })
    },
  })
}

export function useDeleteABTest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/ab-tests/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: abTestKeys.lists() })
    },
  })
}

export function useStartABTest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<DetailResponse>(`/ab-tests/${id}/start`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: abTestKeys.lists() })
      queryClient.invalidateQueries({ queryKey: abTestKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: abTestKeys.results(id) })
    },
  })
}

export function useStopABTest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<DetailResponse>(`/ab-tests/${id}/stop`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: abTestKeys.lists() })
      queryClient.invalidateQueries({ queryKey: abTestKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: abTestKeys.results(id) })
    },
  })
}

export function useSelectWinner() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ testId, variantId }: { testId: string; variantId: string }) => {
      const response = await api.post<DetailResponse>(`/ab-tests/${testId}/select-winner`, {
        variantId,
      })
      return response.data.data
    },
    onSuccess: (_, { testId }) => {
      queryClient.invalidateQueries({ queryKey: abTestKeys.lists() })
      queryClient.invalidateQueries({ queryKey: abTestKeys.detail(testId) })
      queryClient.invalidateQueries({ queryKey: abTestKeys.results(testId) })
    },
  })
}

interface SendWinnerToRemainingResponse {
  success: boolean
  data: { queuedRecipients: number }
  message: string
}

export function useSendWinnerToRemaining() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (testId: string) => {
      const response = await api.post<SendWinnerToRemainingResponse>(`/ab-tests/${testId}/send-winner-to-remaining`)
      return response.data
    },
    onSuccess: (_, testId) => {
      queryClient.invalidateQueries({ queryKey: abTestKeys.lists() })
      queryClient.invalidateQueries({ queryKey: abTestKeys.detail(testId) })
      queryClient.invalidateQueries({ queryKey: abTestKeys.results(testId) })
      // Also invalidate campaigns as the campaign status may have changed
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
    },
  })
}
