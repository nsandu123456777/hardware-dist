import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Pipeline,
  PipelineStage,
  CreatePipelineData,
  UpdatePipelineData,
  CreateStageData,
  UpdateStageData,
  ApiResponse,
} from '@/types/api'

// Query keys
export const pipelineKeys = {
  all: ['pipelines'] as const,
  lists: () => [...pipelineKeys.all, 'list'] as const,
  details: () => [...pipelineKeys.all, 'detail'] as const,
  detail: (id: string) => [...pipelineKeys.details(), id] as const,
}

// Fetch pipelines list
export function usePipelines() {
  return useQuery({
    queryKey: pipelineKeys.lists(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Pipeline[]>>('/pipelines')
      return response.data.data
    },
  })
}

// Fetch single pipeline with stats
export function usePipeline(id: string) {
  return useQuery({
    queryKey: pipelineKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<
        ApiResponse<{
          pipeline: Pipeline
          stages: PipelineStage[]
          summary: { totalDeals: number; totalValue: number; weightedValue: number }
        }>
      >(`/pipelines/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// Create pipeline
export function useCreatePipeline() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreatePipelineData) => {
      const response = await api.post<ApiResponse<Pipeline>>('/pipelines', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
    },
  })
}

// Update pipeline
export function useUpdatePipeline() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdatePipelineData }) => {
      const response = await api.patch<ApiResponse<Pipeline>>(`/pipelines/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.detail(id) })
    },
  })
}

// Delete pipeline
export function useDeletePipeline() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/pipelines/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
    },
  })
}

// Add stage to pipeline
export function useAddStage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ pipelineId, data }: { pipelineId: string; data: CreateStageData }) => {
      const response = await api.post<ApiResponse<PipelineStage>>(`/pipelines/${pipelineId}/stages`, data)
      return response.data.data
    },
    onSuccess: (_, { pipelineId }) => {
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.detail(pipelineId) })
    },
  })
}

// Update stage
export function useUpdateStage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      pipelineId,
      stageId,
      data,
    }: {
      pipelineId: string
      stageId: string
      data: UpdateStageData
    }) => {
      const response = await api.patch<ApiResponse<PipelineStage>>(`/pipelines/${pipelineId}/stages/${stageId}`, data)
      return response.data.data
    },
    onSuccess: (_, { pipelineId }) => {
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.detail(pipelineId) })
    },
  })
}

// Delete stage
export function useDeleteStage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ pipelineId, stageId }: { pipelineId: string; stageId: string }) => {
      await api.delete(`/pipelines/${pipelineId}/stages/${stageId}`)
    },
    onSuccess: (_, { pipelineId }) => {
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.detail(pipelineId) })
    },
  })
}

// Reorder stages
export function useReorderStages() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ pipelineId, stageIds }: { pipelineId: string; stageIds: string[] }) => {
      const response = await api.put<ApiResponse<PipelineStage[]>>(`/pipelines/${pipelineId}/stages/reorder`, {
        stageIds,
      })
      return response.data.data
    },
    onSuccess: (_, { pipelineId }) => {
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.detail(pipelineId) })
    },
  })
}
