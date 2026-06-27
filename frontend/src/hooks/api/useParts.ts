import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Part,
  PartListParams,
  CreatePartInput,
  UpdatePartInput,
  AdjustStockInput,
  PartListSummary,
  PartStatus,
} from '@/types/part'
import type { PaginatedResponse } from '@/types/api'

const PARTS_KEY = 'parts'

export const partKeys = {
  all: [PARTS_KEY] as const,
  lists: () => [...partKeys.all, 'list'] as const,
  list: (params: PartListParams) => [...partKeys.lists(), params] as const,
  details: () => [...partKeys.all, 'detail'] as const,
  detail: (id: string) => [...partKeys.details(), id] as const,
}

interface PartsListResponse {
  success: boolean
  data: Part[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

async function fetchParts(params: PartListParams = {}): Promise<PaginatedResponse<Part>> {
  const response = await api.get<PartsListResponse>('/automotive/parts', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<Part>
}

export function useParts(params: PartListParams = {}) {
  return useQuery({
    queryKey: partKeys.list(params),
    queryFn: () => fetchParts(params),
  })
}

export async function prefetchParts(queryClient: QueryClient, params: PartListParams = {}): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: partKeys.list(params),
    queryFn: () => fetchParts(params),
  })
}

export function usePart(id: string) {
  return useQuery({
    queryKey: [PARTS_KEY, id],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { part: Part } }>(`/automotive/parts/${id}`)
      return response.data.data.part
    },
    enabled: !!id,
  })
}

export function usePartBrands() {
  return useQuery({
    queryKey: [PARTS_KEY, 'brands'],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { brands: string[] } }>('/automotive/parts/brands')
      return response.data.data.brands
    },
  })
}

export function usePartTypes() {
  return useQuery({
    queryKey: [PARTS_KEY, 'types'],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { partTypes: string[] } }>('/automotive/parts/types')
      return response.data.data.partTypes
    },
  })
}

export function usePartModels(brand: string) {
  return useQuery({
    queryKey: [PARTS_KEY, 'models', brand],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { models: string[] } }>(
        `/automotive/parts/brands/${brand}/models`
      )
      return response.data.data.models
    },
    enabled: !!brand,
  })
}

export function usePartsSummary(branchId?: string) {
  return useQuery({
    queryKey: [PARTS_KEY, 'summary', branchId],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { summary: PartListSummary } }>(
        '/automotive/parts/summary',
        {
          params: branchId ? { branchId } : {},
        }
      )
      return response.data.data.summary
    },
  })
}

export function usePartsReorderList(branchId?: string) {
  return useQuery({
    queryKey: [PARTS_KEY, 'reorder', branchId],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { parts: Part[] } }>('/automotive/parts/reorder', {
        params: branchId ? { branchId } : {},
      })
      return response.data.data.parts
    },
  })
}

export function useCreatePart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreatePartInput) => {
      const response = await api.post<{ success: boolean; data: { part: Part } }>('/automotive/parts', data)
      return response.data.data.part
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY] })
    },
  })
}

export function useUpdatePart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdatePartInput }) => {
      const response = await api.patch<{ success: boolean; data: { part: Part } }>(`/automotive/parts/${id}`, data)
      return response.data.data.part
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY, id] })
    },
  })
}

export function useUpdatePartStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: PartStatus; notes?: string }) => {
      const response = await api.patch<{ success: boolean; data: { part: Part } }>(`/automotive/parts/${id}/status`, {
        status,
        notes,
      })
      return response.data.data.part
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY, id] })
    },
  })
}

export function useAdjustPartStock() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: AdjustStockInput }) => {
      const response = await api.post<{ success: boolean; data: { part: Part } }>(`/automotive/parts/${id}/stock`, data)
      return response.data.data.part
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY, id] })
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY, 'summary'] })
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY, 'reorder'] })
    },
  })
}

export function useDeletePart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/parts/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PARTS_KEY] })
    },
  })
}
