// Shooting-range TanStack Query hooks — Phase R.5.
//
// CRUD over the assessment range partners. Soft-delete via PATCH active=false
// is exposed as useDeactivateRange (the dedicated DELETE endpoint does the
// same thing but PATCH keeps the surface symmetric with the edit dialog).

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { assessmentGroupKeys } from './useAssessmentGroups'
import type {
  CreateShootingRangeInput,
  ShootingRange,
  ShootingRangeListParams,
  ShootingRangeThreadsResponse,
  ShootingRangeWithStats,
  UpdateShootingRangeInput,
} from '@/types/shooting-ranges'

export const shootingRangeKeys = {
  all: ['shooting-ranges'] as const,
  lists: () => [...shootingRangeKeys.all, 'list'] as const,
  list: (params: ShootingRangeListParams) => [...shootingRangeKeys.lists(), params] as const,
  detail: (id: string) => [...shootingRangeKeys.all, 'detail', id] as const,
  threads: (id: string) => [...shootingRangeKeys.all, 'threads', id] as const,
}

interface ListEnvelope {
  success: boolean
  data: ShootingRange[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface DetailEnvelope {
  success: boolean
  data: { range: ShootingRangeWithStats }
}

interface CreateEnvelope {
  success: boolean
  data: { range: ShootingRange }
}

export function useShootingRanges(params: ShootingRangeListParams = {}) {
  return useQuery({
    queryKey: shootingRangeKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ListEnvelope>('/recruitment/ranges', { params })
      return {
        items: response.data.data,
        pagination: response.data.meta,
      }
    },
  })
}

export function useShootingRange(id: string) {
  return useQuery({
    queryKey: shootingRangeKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<DetailEnvelope>(`/recruitment/ranges/${id}`)
      return response.data.data.range
    },
    enabled: !!id,
  })
}

interface ThreadsEnvelope {
  success: boolean
  data: ShootingRangeThreadsResponse
}

export function useShootingRangeThreads(id: string) {
  return useQuery({
    queryKey: shootingRangeKeys.threads(id),
    queryFn: async () => {
      const response = await api.get<ThreadsEnvelope>(`/recruitment/ranges/${id}/threads`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useCreateRange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateShootingRangeInput) => {
      const response = await api.post<CreateEnvelope>('/recruitment/ranges', input)
      return response.data.data.range
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shootingRangeKeys.lists() })
    },
  })
}

export function useUpdateRange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; data: UpdateShootingRangeInput }) => {
      const response = await api.patch<CreateEnvelope>(`/recruitment/ranges/${input.id}`, input.data)
      return response.data.data.range
    },
    onSuccess: (range) => {
      queryClient.invalidateQueries({ queryKey: shootingRangeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: shootingRangeKeys.detail(range.id) })
      // Group rows include range name; if it changed, refresh group lists too.
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.lists() })
    },
  })
}

export function useDeactivateRange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      // Use the dedicated soft-delete endpoint (PATCH active=false also works
      // but DELETE matches the service intent and the contractor pattern).
      const response = await api.delete<CreateEnvelope>(`/recruitment/ranges/${id}`)
      return response.data.data.range
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shootingRangeKeys.lists() })
    },
  })
}
