import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { ApiResponse, PaginatedResponse } from '@/types/api'
import type {
  Firearm,
  FirearmDetail,
  FirearmAllocation,
  FirearmServiceEvent,
  FirearmListParams,
  CreateFirearmData,
  UpdateFirearmData,
} from '@/types/firearm'

export const firearmKeys = {
  all: ['firearms'] as const,
  lists: () => [...firearmKeys.all, 'list'] as const,
  list: (params: FirearmListParams) => [...firearmKeys.lists(), params] as const,
  details: () => [...firearmKeys.all, 'detail'] as const,
  detail: (id: string) => [...firearmKeys.details(), id] as const,
}

interface FirearmsListResponse {
  success: boolean
  data: Firearm[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

export function useFirearms(params?: FirearmListParams) {
  return useQuery({
    queryKey: firearmKeys.list(params || {}),
    queryFn: async (): Promise<PaginatedResponse<Firearm>> => {
      const response = await api.get<FirearmsListResponse>('/firearms', { params })
      return {
        success: true,
        data: response.data.data,
        pagination: {
          page: response.data.meta.page,
          limit: response.data.meta.limit,
          total: response.data.meta.total,
          totalPages: response.data.meta.totalPages,
          hasNextPage: response.data.meta.hasNextPage,
          hasPrevPage: response.data.meta.hasPrevPage,
        },
      }
    },
  })
}

export function useFirearm(id: string) {
  return useQuery({
    queryKey: firearmKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ firearm: FirearmDetail }>>(`/firearms/${id}`)
      return response.data.data.firearm
    },
    enabled: !!id,
  })
}

export function useCreateFirearm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateFirearmData) => {
      const response = await api.post<ApiResponse<{ firearm: Firearm }>>('/firearms', data)
      return response.data.data.firearm
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: firearmKeys.lists() })
      toast.success('Firearm added to registry')
    },
    onError: (error) => {
      toast.error('Failed to add firearm', { description: getApiErrorMessage(error) })
    },
  })
}

export function useUpdateFirearm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFirearmData }) => {
      const response = await api.patch<ApiResponse<{ firearm: Firearm }>>(`/firearms/${id}`, data)
      return response.data.data.firearm
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: firearmKeys.lists() })
      queryClient.invalidateQueries({ queryKey: firearmKeys.detail(id) })
      toast.success('Firearm updated')
    },
    onError: (error) => {
      toast.error('Failed to update firearm', { description: getApiErrorMessage(error) })
    },
  })
}

export function useAddFirearmServiceEvent(firearmId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (description: string) => {
      const response = await api.post<ApiResponse<{ event: FirearmServiceEvent }>>(
        `/firearms/${firearmId}/service-events`,
        { description }
      )
      return response.data.data.event
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: firearmKeys.detail(firearmId) })
      toast.success('Service event recorded')
    },
    onError: (error) => {
      toast.error('Failed to record service event', { description: getApiErrorMessage(error) })
    },
  })
}

// Allocate a firearm to an armed assignment (mounted under /security/deals/...)
export function useAllocateFirearm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      dealId: string
      assignmentId: string
      firearmId: string
      isOverride?: boolean
      overrideReason?: string
    }) => {
      const { dealId, assignmentId, ...body } = params
      const response = await api.post<ApiResponse<{ allocation: FirearmAllocation }>>(
        `/security/deals/${dealId}/assignments/${assignmentId}/allocate-firearm`,
        body
      )
      return response.data.data.allocation
    },
    onSuccess: (_, { dealId, firearmId }) => {
      queryClient.invalidateQueries({ queryKey: firearmKeys.all })
      queryClient.invalidateQueries({ queryKey: ['assignments', 'deal', dealId] })
      queryClient.invalidateQueries({ queryKey: firearmKeys.detail(firearmId) })
    },
    onError: (error) => {
      toast.error('Failed to allocate firearm', { description: getApiErrorMessage(error) })
    },
  })
}

export function useDeallocateFirearm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dealId, assignmentId }: { dealId: string; assignmentId: string }) => {
      await api.delete(`/security/deals/${dealId}/assignments/${assignmentId}/allocate-firearm`)
    },
    onSuccess: (_, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: firearmKeys.all })
      queryClient.invalidateQueries({ queryKey: ['assignments', 'deal', dealId] })
      toast.success('Firearm returned')
    },
    onError: (error) => {
      toast.error('Failed to return firearm', { description: getApiErrorMessage(error) })
    },
  })
}
