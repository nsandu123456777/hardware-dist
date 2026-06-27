import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Contractor,
  CreateContractorInput,
  UpdateContractorInput,
  ContractorListParams,
  ContractorStatusInfo,
  ContractorAssignmentsResponse,
} from '@/types/contractor'
import type { PaginatedResponse } from '@/types/api'

// Query keys
export const contractorKeys = {
  all: ['contractors'] as const,
  lists: () => [...contractorKeys.all, 'list'] as const,
  list: (params: ContractorListParams) => [...contractorKeys.lists(), params] as const,
  details: () => [...contractorKeys.all, 'detail'] as const,
  detail: (id: string) => [...contractorKeys.details(), id] as const,
  // Phase 8.5
  status: (id: string) => [...contractorKeys.detail(id), 'status'] as const,
  assignments: (id: string, page: number, limit: number) =>
    [...contractorKeys.detail(id), 'assignments', page, limit] as const,
}

// Backend list response: paginated() helper shape — has `meta`, frontend
// transforms to `pagination` for PaginatedResponse compatibility.
interface ContractorsListResponse {
  success: boolean
  data: Contractor[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface ContractorEnvelope {
  success: boolean
  data: { contractor: Contractor }
}

export function useContractors(params: ContractorListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: contractorKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ContractorsListResponse>('/security/contractors', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<Contractor>
    },
    enabled: options.enabled ?? true,
    // Keep the current roster on screen while a filter/page change refetches —
    // avoids the list blanking to a skeleton on every interaction.
    placeholderData: keepPreviousData,
  })
}

export function useContractor(id: string) {
  return useQuery({
    queryKey: contractorKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ContractorEnvelope>(`/security/contractors/${id}`)
      return response.data.data.contractor
    },
    enabled: !!id,
  })
}

export function useCreateContractor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateContractorInput) => {
      const response = await api.post<ContractorEnvelope>('/security/contractors', data)
      return response.data.data.contractor
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contractorKeys.lists() })
    },
  })
}

export function useUpdateContractor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateContractorInput }) => {
      const response = await api.patch<ContractorEnvelope>(`/security/contractors/${id}`, data)
      return response.data.data.contractor
    },
    onSuccess: (contractor) => {
      queryClient.invalidateQueries({ queryKey: contractorKeys.lists() })
      queryClient.invalidateQueries({ queryKey: contractorKeys.detail(contractor.id) })
    },
  })
}

export function useDeleteContractor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/security/contractors/${id}`)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contractorKeys.lists() })
    },
  })
}

// Phase 8.5 — calculated operational status. Stays separately cacheable from
// the full contractor row so the detail-header badge can stale-revalidate
// independently of editing the profile.
interface StatusEnvelope {
  success: boolean
  data: ContractorStatusInfo
}
export function useContractorStatus(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: contractorKeys.status(id),
    queryFn: async () => {
      const response = await api.get<StatusEnvelope>(`/security/contractors/${id}/status`)
      return response.data.data
    },
    enabled: (options.enabled ?? true) && !!id,
  })
}

interface AssignmentsEnvelope {
  success: boolean
  data: ContractorAssignmentsResponse
}
export function useContractorAssignments(
  id: string,
  params: { page?: number; limit?: number } = {},
  options: { enabled?: boolean } = {}
) {
  const page = params.page ?? 1
  const limit = params.limit ?? 20
  return useQuery({
    queryKey: contractorKeys.assignments(id, page, limit),
    queryFn: async () => {
      const response = await api.get<AssignmentsEnvelope>(
        `/security/contractors/${id}/assignments`,
        { params: { page, limit } }
      )
      return response.data.data
    },
    enabled: (options.enabled ?? true) && !!id,
  })
}
