import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  FinanceApplication,
  FinanceApplicationSummary,
  FinanceApplicationListParams,
  CreateFinanceApplicationInput,
  UpdateFinanceApplicationInput,
  UpdateFinanceApplicationStatusInput,
} from '@/types/finance-application'
import type { PaginatedResponse } from '@/types/api'

const FINANCE_APPLICATIONS_KEY = 'finance-applications'
const DEAL_FINANCE_APPLICATIONS_KEY = 'deal-finance-applications'

// Backend response shapes
interface FinanceApplicationsListResponse {
  success: boolean
  data: FinanceApplication[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface FinanceApplicationResponse {
  success: boolean
  data: { financeApplication: FinanceApplication }
}

interface DealFinanceApplicationsResponse {
  success: boolean
  data: { financeApplications: FinanceApplicationSummary[] }
}

interface ProvidersResponse {
  success: boolean
  data: { providers: string[] }
}

/**
 * List finance applications with pagination and filters
 */
export function useFinanceApplications(params: FinanceApplicationListParams = {}) {
  return useQuery({
    queryKey: [FINANCE_APPLICATIONS_KEY, params],
    queryFn: async () => {
      const response = await api.get<FinanceApplicationsListResponse>('/automotive/finance-applications', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<FinanceApplication>
    },
  })
}

/**
 * Get all finance applications for a specific deal (for deal sidebar)
 */
export function useDealFinanceApplications(dealId: string | undefined) {
  return useQuery({
    queryKey: [DEAL_FINANCE_APPLICATIONS_KEY, dealId],
    queryFn: async () => {
      const response = await api.get<DealFinanceApplicationsResponse>(`/automotive/finance-applications/deal/${dealId}`)
      return response.data.data.financeApplications
    },
    enabled: !!dealId,
  })
}

/**
 * Get a single finance application by ID
 */
export function useFinanceApplication(id: string | undefined) {
  return useQuery({
    queryKey: [FINANCE_APPLICATIONS_KEY, id],
    queryFn: async () => {
      const response = await api.get<FinanceApplicationResponse>(`/automotive/finance-applications/${id}`)
      return response.data.data.financeApplication
    },
    enabled: !!id,
  })
}

/**
 * Get list of finance providers
 */
export function useFinanceProviders() {
  return useQuery({
    queryKey: [FINANCE_APPLICATIONS_KEY, 'providers'],
    queryFn: async () => {
      const response = await api.get<ProvidersResponse>('/automotive/finance-applications/providers')
      return response.data.data.providers
    },
    staleTime: 1000 * 60 * 60, // Cache for 1 hour since providers rarely change
  })
}

/**
 * Create a new finance application
 */
export function useCreateFinanceApplication() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateFinanceApplicationInput) => {
      const response = await api.post<FinanceApplicationResponse>('/automotive/finance-applications', data)
      return response.data.data.financeApplication
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: [FINANCE_APPLICATIONS_KEY] })
      queryClient.invalidateQueries({ queryKey: [DEAL_FINANCE_APPLICATIONS_KEY, result.dealId] })
    },
  })
}

/**
 * Update an existing finance application
 */
export function useUpdateFinanceApplication() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFinanceApplicationInput }) => {
      const response = await api.patch<FinanceApplicationResponse>(`/automotive/finance-applications/${id}`, data)
      return response.data.data.financeApplication
    },
    onSuccess: (result, { id }) => {
      queryClient.invalidateQueries({ queryKey: [FINANCE_APPLICATIONS_KEY] })
      queryClient.invalidateQueries({ queryKey: [FINANCE_APPLICATIONS_KEY, id] })
      queryClient.invalidateQueries({ queryKey: [DEAL_FINANCE_APPLICATIONS_KEY, result.dealId] })
    },
  })
}

/**
 * Update finance application status (submit, approve, decline, select, cancel)
 */
export function useUpdateFinanceApplicationStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFinanceApplicationStatusInput }) => {
      const response = await api.patch<FinanceApplicationResponse>(
        `/automotive/finance-applications/${id}/status`,
        data
      )
      return response.data.data.financeApplication
    },
    onSuccess: (result, { id }) => {
      queryClient.invalidateQueries({ queryKey: [FINANCE_APPLICATIONS_KEY] })
      queryClient.invalidateQueries({ queryKey: [FINANCE_APPLICATIONS_KEY, id] })
      queryClient.invalidateQueries({ queryKey: [DEAL_FINANCE_APPLICATIONS_KEY, result.dealId] })
    },
  })
}

/**
 * Delete a finance application
 */
export function useDeleteFinanceApplication() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, dealId }: { id: string; dealId: string }) => {
      await api.delete(`/automotive/finance-applications/${id}`)
      return { id, dealId }
    },
    onSuccess: (_, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: [FINANCE_APPLICATIONS_KEY] })
      queryClient.invalidateQueries({ queryKey: [DEAL_FINANCE_APPLICATIONS_KEY, dealId] })
    },
  })
}
