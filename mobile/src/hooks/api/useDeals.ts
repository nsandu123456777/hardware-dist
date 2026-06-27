import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { Deal, Pipeline, PipelineStage, ApiResponse, PaginatedResponse } from '@/types/api'

// Query keys
export const dealKeys = {
  all: ['deals'] as const,
  lists: () => [...dealKeys.all, 'list'] as const,
  list: (params: DealListParams) => [...dealKeys.lists(), params] as const,
  details: () => [...dealKeys.all, 'detail'] as const,
  detail: (id: string) => [...dealKeys.details(), id] as const,
  kanban: () => [...dealKeys.all, 'kanban'] as const,
  pipelines: () => [...dealKeys.all, 'pipelines'] as const,
}

export interface DealListParams {
  search?: string
  stageId?: string
  pipelineId?: string
  assignedToId?: string
  status?: 'open' | 'won' | 'lost'
  limit?: number
  offset?: number
}

interface KanbanResponse {
  pipeline: Pipeline
  stages: (PipelineStage & {
    deals: Deal[]
    totalValue: number
    dealCount: number
  })[]
}

export function useDeals(params?: DealListParams) {
  return useQuery({
    queryKey: dealKeys.list(params || {}),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Deal>>('/deals', { params })
      return response.data
    },
  })
}

export function useDeal(id: string) {
  return useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Deal>>(`/deals/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useDealsKanban(pipelineId?: string) {
  return useQuery({
    queryKey: [...dealKeys.kanban(), pipelineId || 'default'],
    queryFn: async () => {
      // If no pipelineId provided, fetch the default pipeline first
      let resolvedPipelineId = pipelineId
      if (!resolvedPipelineId) {
        const pipelinesResponse = await api.get<ApiResponse<Pipeline[]>>('/pipelines')
        const defaultPipeline = pipelinesResponse.data.data.find((p) => p.isDefault) || pipelinesResponse.data.data[0]
        if (!defaultPipeline) {
          throw new Error('No pipelines found')
        }
        resolvedPipelineId = defaultPipeline.id
      }

      const response = await api.get<ApiResponse<KanbanResponse>>('/deals/kanban', {
        params: { pipelineId: resolvedPipelineId },
      })
      return response.data.data
    },
  })
}

export function usePipelines() {
  return useQuery({
    queryKey: dealKeys.pipelines(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Pipeline[]>>('/pipelines')
      return response.data.data
    },
  })
}

interface CreateDealData {
  name: string
  amount: number
  contactId: string
  pipelineId?: string
  stageId?: string
  probability?: number
  expectedCloseDate?: string
  vehicleId?: string
  notes?: string
}

export function useCreateDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDealData) => {
      const response = await api.post<ApiResponse<Deal>>('/deals', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban() })
    },
  })
}

interface UpdateDealData {
  name?: string
  amount?: number
  probability?: number
  expectedCloseDate?: string
  notes?: string
}

export function useUpdateDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateDealData }) => {
      const response = await api.patch<ApiResponse<Deal>>(`/deals/${id}`, data)
      return response.data.data
    },
    onSuccess: (deal) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban() })
      queryClient.setQueryData(dealKeys.detail(deal.id), deal)
    },
  })
}

export function useMoveDealStage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, stageId, reason }: { id: string; stageId: string; reason?: string }) => {
      const response = await api.patch<ApiResponse<Deal>>(`/deals/${id}/stage`, { stageId, reason })
      return response.data.data
    },
    onSuccess: (deal) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban() })
      queryClient.setQueryData(dealKeys.detail(deal.id), deal)
    },
  })
}

export function useMarkDealOutcome() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      outcome,
      reason,
    }: {
      id: string
      outcome: 'won' | 'lost'
      reason?: string
    }) => {
      const response = await api.patch<ApiResponse<Deal>>(`/deals/${id}/outcome`, { outcome, reason })
      return response.data.data
    },
    onSuccess: (deal) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban() })
      queryClient.setQueryData(dealKeys.detail(deal.id), deal)
    },
  })
}

export function useDeleteDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/deals/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban() })
    },
  })
}
