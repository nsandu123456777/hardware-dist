import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Deal,
  CreateDealData,
  UpdateDealData,
  DealListParams,
  KanbanResponse,
  KanbanColumn,
  StageHistory,
  PaginatedResponse,
  ApiResponse,
  TimelineResponse,
} from '@/types/api'
import { pipelineKeys } from './usePipelines'
import { contactKeys } from './useContacts'
import { dashboardKeys } from './useDashboard'

// Kanban query params
export interface KanbanParams {
  pipelineId: string
  search?: string
  branchId?: string
}

// Query keys
export const dealKeys = {
  all: ['deals'] as const,
  lists: () => [...dealKeys.all, 'list'] as const,
  list: (params: DealListParams) => [...dealKeys.lists(), params] as const,
  details: () => [...dealKeys.all, 'detail'] as const,
  detail: (id: string) => [...dealKeys.details(), id] as const,
  history: (id: string) => [...dealKeys.detail(id), 'history'] as const,
  timeline: (id: string) => [...dealKeys.detail(id), 'timeline'] as const,
  // Kanban keys - use kanbanBase for invalidation, kanban for specific queries
  kanbanBase: (pipelineId: string) => [...dealKeys.all, 'kanban', pipelineId] as const,
  kanban: (params: KanbanParams) =>
    [...dealKeys.kanbanBase(params.pipelineId), { search: params.search, branchId: params.branchId }] as const,
}

// Backend response shape for deals list (uses paginated() helper)
interface DealsListResponse {
  success: boolean
  data: Deal[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

/**
 * Fetch deals data (shared between query and prefetch)
 */
async function fetchDeals(params?: DealListParams): Promise<PaginatedResponse<Deal>> {
  const response = await api.get<DealsListResponse>('/deals', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<Deal>
}

// Fetch deals list
export function useDeals(params?: DealListParams) {
  return useQuery({
    queryKey: dealKeys.list(params || {}),
    queryFn: () => fetchDeals(params),
  })
}

/**
 * prefetchDeals - Prefetch deals list for smoother pagination
 *
 * @param queryClient - React Query client instance
 * @param params - Same parameters as useDeals
 */
export async function prefetchDeals(queryClient: QueryClient, params?: DealListParams): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: dealKeys.list(params || {}),
    queryFn: () => fetchDeals(params),
  })
}

// Fetch single deal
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

// Fetch deal stage history
export function useDealHistory(id: string) {
  return useQuery({
    queryKey: dealKeys.history(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<StageHistory[]>>(`/deals/${id}/history`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// Fetch deal timeline (unified activities, stage changes, quote events)
export function useDealTimeline(id: string, limit?: number) {
  return useQuery({
    queryKey: dealKeys.timeline(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<TimelineResponse>>(`/deals/${id}/timeline`, {
        params: limit ? { limit } : undefined,
      })
      return response.data.data
    },
    enabled: !!id,
  })
}

// Fetch kanban view
export function useKanban(pipelineId: string, options?: { search?: string; branchId?: string }) {
  const params: KanbanParams = {
    pipelineId,
    search: options?.search,
    branchId: options?.branchId,
  }

  return useQuery({
    queryKey: dealKeys.kanban(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<KanbanResponse>>('/deals/kanban', {
        params: {
          pipelineId,
          ...(options?.search && { search: options.search }),
          ...(options?.branchId && { branchId: options.branchId }),
        },
      })
      return response.data.data
    },
    enabled: !!pipelineId,
  })
}

// Create deal
export function useCreateDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDealData) => {
      const response = await api.post<ApiResponse<Deal>>('/deals', data)
      return response.data.data
    },
    onSuccess: (deal) => {
      // Invalidate deal queries
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanbanBase(deal.pipelineId) })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      // Dashboard v2 shows deals closing soon and pipeline pulse
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })

      // Invalidate related contact (to update deals shown on contact detail)
      if (deal.contactId) {
        queryClient.invalidateQueries({ queryKey: contactKeys.detail(deal.contactId) })
      }
    },
  })
}

// Update deal
export function useUpdateDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateDealData }) => {
      const response = await api.patch<ApiResponse<Deal>>(`/deals/${id}`, data)
      return response.data.data
    },
    onSuccess: (deal, { id }) => {
      // Invalidate deal queries
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanbanBase(deal.pipelineId) })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      // Dashboard v2 shows deals closing soon and pipeline pulse
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })

      // Invalidate related contact
      if (deal.contactId) {
        queryClient.invalidateQueries({ queryKey: contactKeys.detail(deal.contactId) })
      }
    },
  })
}

// Move deal to stage with optimistic update for instant UI feedback
export function useMoveDealStage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      stageId,
      order,
    }: {
      id: string
      stageId: string
      pipelineId: string // Required for optimistic update cache key
      order?: number // Position within the stage (0-based)
    }) => {
      const response = await api.patch<ApiResponse<Deal>>(`/deals/${id}/stage`, { stageId, order })
      return response.data.data
    },

    // Optimistic update - runs BEFORE API call for instant UI feedback
    onMutate: async ({ id, stageId, pipelineId, order }) => {
      // Cancel any outgoing refetches to prevent overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: dealKeys.kanbanBase(pipelineId) })

      // Snapshot previous kanban states for rollback on error (all search variants)
      const previousKanbanQueries = queryClient.getQueriesData<KanbanResponse>({
        queryKey: dealKeys.kanbanBase(pipelineId),
      })

      // Optimistically update ALL kanban caches for this pipeline (handles different search params)
      queryClient.setQueriesData<KanbanResponse>({ queryKey: dealKeys.kanbanBase(pipelineId) }, (old) => {
        if (!old?.stages) return old

        // Find the target stage to get its metadata
        const targetStage = old.stages.find((s) => s.id === stageId)
        if (!targetStage) return old

        // Find the deal in the kanban stages
        let foundDeal: Deal | undefined
        let sourceStageId: string | undefined
        let sourceIndex: number | undefined

        for (const stage of old.stages) {
          const dealIdx = stage.deals.findIndex((d) => d.id === id)
          if (dealIdx >= 0) {
            foundDeal = stage.deals[dealIdx]
            sourceStageId = stage.id
            sourceIndex = dealIdx
            break
          }
        }

        // If we didn't find the deal, return unchanged
        if (!foundDeal) return old

        // Same stage reorder - use arrayMove logic
        if (sourceStageId === stageId && order !== undefined) {
          const finalStages = old.stages.map((stage): KanbanColumn => {
            if (stage.id !== stageId) return stage
            const deals = [...stage.deals]
            const [moved] = deals.splice(sourceIndex!, 1)
            deals.splice(order, 0, moved)
            return { ...stage, deals }
          })
          return { ...old, stages: finalStages }
        }

        // If moving to same stage without order, no change needed
        if (sourceStageId === stageId) return old

        // Capture the deal for use in updates (TypeScript now knows it's defined)
        const movedDeal = foundDeal

        // Remove deal from source stage and update counts
        const stagesWithDealRemoved = old.stages.map((stage): KanbanColumn => {
          if (stage.id === sourceStageId) {
            const updatedDeals = stage.deals.filter((d) => d.id !== id)
            return {
              ...stage,
              deals: updatedDeals,
              dealsCount: updatedDeals.length,
              totalValue: updatedDeals.reduce((sum, d) => sum + d.value, 0),
            }
          }
          return stage
        })

        // Update the moved deal with new stage info
        const updatedDeal: Deal = {
          ...movedDeal,
          stageId,
          stageEnteredAt: new Date().toISOString(),
          stage: {
            id: targetStage.id,
            name: targetStage.name,
            color: targetStage.color,
            probability: targetStage.probability,
          },
        }

        // Add deal to target stage at correct position
        const finalStages = stagesWithDealRemoved.map((stage): KanbanColumn => {
          if (stage.id === stageId) {
            const deals = [...stage.deals]
            // Insert at specified order or append to end
            if (order !== undefined && order >= 0 && order <= deals.length) {
              deals.splice(order, 0, updatedDeal)
            } else {
              deals.push(updatedDeal)
            }
            return {
              ...stage,
              deals,
              dealsCount: deals.length,
              totalValue: deals.reduce((sum, d) => sum + d.value, 0),
            }
          }
          return stage
        })

        // Recalculate summary
        const totalDeals = finalStages.reduce((sum, s) => sum + s.dealsCount, 0)
        const totalValue = finalStages.reduce((sum, s) => sum + s.totalValue, 0)
        const weightedValue = finalStages.reduce((sum, s) => sum + (s.totalValue * s.probability) / 100, 0)

        return {
          ...old,
          stages: finalStages,
          summary: { totalDeals, totalValue, weightedValue },
        }
      })

      // Return context for rollback
      return { previousKanbanQueries, pipelineId }
    },

    // Rollback on error
    onError: (_err, _variables, context) => {
      if (context?.previousKanbanQueries && context?.pipelineId) {
        // Restore all previous kanban states
        for (const [queryKey, data] of context.previousKanbanQueries) {
          if (data) {
            queryClient.setQueryData(queryKey, data)
          }
        }
      }
    },

    // Background refetch for data consistency after mutation settles
    onSettled: (_data, _error, { id, pipelineId }) => {
      // Invalidate kanban to sync with server state
      queryClient.invalidateQueries({ queryKey: dealKeys.kanbanBase(pipelineId) })
      // Invalidate deal detail if it's cached
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(id) })
    },
  })
}

// Mark deal as won/lost
export function useMarkDealOutcome() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      isWon,
      isLost,
      lostReason,
    }: {
      id: string
      isWon?: boolean
      isLost?: boolean
      lostReason?: string
    }) => {
      const response = await api.patch<ApiResponse<Deal>>(`/deals/${id}/outcome`, {
        isWon,
        isLost,
        lostReason,
      })
      return response.data.data
    },
    onSuccess: (deal, { id }) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanbanBase(deal.pipelineId) })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      // Dashboard v2 shows deals and pipeline pulse
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    },
  })
}

// Delete deal with optimistic update for instant kanban UI feedback
export function useDeleteDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id }: { id: string; pipelineId: string; productId?: string | null }) => {
      await api.delete(`/deals/${id}`)
    },

    // Optimistic update - immediately remove from kanban
    onMutate: async ({ id, pipelineId }) => {
      // Cancel outgoing refetches to prevent overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: dealKeys.kanbanBase(pipelineId) })

      // Snapshot previous kanban states for rollback on error (all search variants)
      const previousKanbanQueries = queryClient.getQueriesData<KanbanResponse>({
        queryKey: dealKeys.kanbanBase(pipelineId),
      })

      // Optimistically remove deal from ALL kanban caches for this pipeline
      queryClient.setQueriesData<KanbanResponse>({ queryKey: dealKeys.kanbanBase(pipelineId) }, (old) => {
        if (!old?.stages) return old

        // Find which stage contains the deal and remove it
        const updatedStages = old.stages.map((stage): KanbanColumn => {
          const dealIndex = stage.deals.findIndex((d) => d.id === id)
          if (dealIndex === -1) return stage

          // Found the deal in this stage - remove it
          const removedDeal = stage.deals[dealIndex]
          const updatedDeals = stage.deals.filter((d) => d.id !== id)

          return {
            ...stage,
            deals: updatedDeals,
            dealsCount: updatedDeals.length,
            totalValue: stage.totalValue - removedDeal.value,
          }
        })

        // Recalculate summary
        const totalDeals = updatedStages.reduce((sum, s) => sum + s.dealsCount, 0)
        const totalValue = updatedStages.reduce((sum, s) => sum + s.totalValue, 0)
        const weightedValue = updatedStages.reduce((sum, s) => sum + (s.totalValue * s.probability) / 100, 0)

        return {
          ...old,
          stages: updatedStages,
          summary: { totalDeals, totalValue, weightedValue },
        }
      })

      // Return context for rollback
      return { previousKanbanQueries, pipelineId }
    },

    // Rollback on error
    onError: (_err, _variables, context) => {
      if (context?.previousKanbanQueries && context?.pipelineId) {
        // Restore all previous kanban states
        for (const [queryKey, data] of context.previousKanbanQueries) {
          if (data) {
            queryClient.setQueryData(queryKey, data)
          }
        }
      }
    },

    // Background refetch for data consistency after mutation settles
    onSettled: (_data, _error, { pipelineId }) => {
      // Invalidate all deal-related queries to sync with server
      queryClient.invalidateQueries({ queryKey: dealKeys.kanbanBase(pipelineId) })
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      // Dashboard v2 shows deals and pipeline pulse
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    },
  })
}

/**
 * Convenience hook to fetch deals for a specific contact
 */
export function useContactDeals(contactId: string) {
  return useDeals(contactId ? { contactId, limit: 10 } : undefined)
}

/**
 * Convenience hook to fetch deals for a specific vehicle
 */
export function useVehicleDeals(vehicleId: string) {
  return useDeals(vehicleId ? { vehicleId, limit: 20 } : undefined)
}

/**
 * Link a vehicle to a deal
 */
export function useLinkVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ dealId, vehicleId }: { dealId: string; vehicleId: string }) => {
      const response = await api.post<ApiResponse<Deal>>(`/deals/${dealId}/vehicle`, { vehicleId })
      return response.data.data
    },
    onSuccess: (_data, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(dealId) })
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
    },
  })
}

/**
 * Unlink a vehicle from a deal
 */
export function useUnlinkVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (dealId: string) => {
      const response = await api.delete<ApiResponse<Deal>>(`/deals/${dealId}/vehicle`)
      return response.data.data
    },
    onSuccess: (_data, dealId) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(dealId) })
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
    },
  })
}

/**
 * Link a trade-in to a deal
 */
export function useLinkTradeIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      dealId,
      tradeInId,
      isPrimary,
    }: {
      dealId: string
      tradeInId: string
      isPrimary?: boolean
    }) => {
      const response = await api.post<ApiResponse<Deal>>(`/deals/${dealId}/trade-in`, { tradeInId, isPrimary })
      return response.data.data
    },
    onSuccess: (_data, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(dealId) })
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['trade-ins'] })
    },
  })
}

/**
 * Unlink a trade-in from a deal
 */
export function useUnlinkTradeIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ dealId, tradeInId }: { dealId: string; tradeInId: string }) => {
      const response = await api.delete<ApiResponse<Deal>>(`/deals/${dealId}/trade-in/${tradeInId}`)
      return response.data.data
    },
    onSuccess: (_data, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(dealId) })
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['trade-ins'] })
    },
  })
}
