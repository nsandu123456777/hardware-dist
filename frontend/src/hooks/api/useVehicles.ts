import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { Vehicle, VehicleListParams, CreateVehicleInput, UpdateVehicleInput, VehicleStatus } from '@/types/vehicle'
import type { PaginatedResponse } from '@/types/api'

const VEHICLES_KEY = 'vehicles'

// Query keys factory for vehicles
export const vehicleKeys = {
  all: [VEHICLES_KEY] as const,
  lists: () => [...vehicleKeys.all, 'list'] as const,
  list: (params: VehicleListParams) => [...vehicleKeys.lists(), params] as const,
  details: () => [...vehicleKeys.all, 'detail'] as const,
  detail: (id: string) => [...vehicleKeys.details(), id] as const,
}

// Backend response shape for vehicles list (uses paginated() helper)
interface VehiclesListResponse {
  success: boolean
  data: Vehicle[]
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
 * Fetch vehicles data (shared between query and prefetch)
 */
async function fetchVehicles(params: VehicleListParams = {}): Promise<PaginatedResponse<Vehicle>> {
  const response = await api.get<VehiclesListResponse>('/automotive/vehicles', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<Vehicle>
}

export function useVehicles(params: VehicleListParams = {}) {
  return useQuery({
    queryKey: vehicleKeys.list(params),
    queryFn: () => fetchVehicles(params),
  })
}

/**
 * prefetchVehicles - Prefetch vehicles list for smoother pagination
 *
 * @param queryClient - React Query client instance
 * @param params - Same parameters as useVehicles
 */
export async function prefetchVehicles(queryClient: QueryClient, params: VehicleListParams = {}): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: vehicleKeys.list(params),
    queryFn: () => fetchVehicles(params),
  })
}

export function useVehicle(id: string) {
  return useQuery({
    queryKey: vehicleKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { vehicle: Vehicle } }>(`/automotive/vehicles/${id}`)
      return response.data.data.vehicle
    },
    enabled: !!id,
  })
}

export function useVehicleMakes() {
  return useQuery({
    queryKey: [VEHICLES_KEY, 'makes'],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { makes: string[] } }>('/automotive/vehicles/makes')
      return response.data.data.makes
    },
  })
}

export function useVehicleModels(make: string) {
  return useQuery({
    queryKey: [VEHICLES_KEY, 'models', make],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { models: string[] } }>(
        `/automotive/vehicles/makes/${make}/models`
      )
      return response.data.data.models
    },
    enabled: !!make,
  })
}

export function useCreateVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateVehicleInput) => {
      const response = await api.post<{ success: boolean; data: { vehicle: Vehicle } }>('/automotive/vehicles', data)
      return response.data.data.vehicle
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] })
    },
  })
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateVehicleInput }) => {
      const response = await api.patch<{ success: boolean; data: { vehicle: Vehicle } }>(
        `/automotive/vehicles/${id}`,
        data
      )
      return response.data.data.vehicle
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] })
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY, id] })
    },
  })
}

export function useUpdateVehicleStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: VehicleStatus; notes?: string }) => {
      const response = await api.patch<{ success: boolean; data: { vehicle: Vehicle } }>(
        `/automotive/vehicles/${id}/status`,
        { status, notes }
      )
      return response.data.data.vehicle
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] })
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY, id] })
    },
  })
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/vehicles/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] })
    },
  })
}
