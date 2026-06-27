import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { Vehicle, PaginatedResponse, ApiResponse } from '@/types/api'

// Extended Vehicle type with full details from backend
export interface VehicleDetail extends Vehicle {
  branchId: string
  registrationNo?: string
  bodyType?: string
  engineSize?: string
  engineCode?: string
  drivetrain?: string
  seats?: number
  doors?: number
  mileageUnit: string
  exteriorColor?: string
  interiorColor?: string
  costPrice?: number
  listPrice?: number
  salePrice?: number
  currency: string
  condition?: string
  features: string[]
  accessories: {
    exterior?: string[]
    interior?: string[]
  }
  description?: string
  hasServiceHistory: boolean
  purchaseDate?: string
  soldDate?: string
  arrivalDate?: string
  source?: string
  branch?: {
    id: string
    name: string
    code: string
  }
  primaryImage?: {
    id: string
    url: string
    thumbnailUrl?: string
  }
  createdAt: string
  updatedAt: string
}

export interface VehicleListParams {
  search?: string
  status?: string
  make?: string
  model?: string
  minPrice?: number
  maxPrice?: number
  minYear?: number
  maxYear?: number
  branchId?: string
  offset?: number
  limit?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

// Query keys
export const vehicleKeys = {
  all: ['vehicles'] as const,
  lists: () => [...vehicleKeys.all, 'list'] as const,
  list: (params: VehicleListParams) => [...vehicleKeys.lists(), params] as const,
  details: () => [...vehicleKeys.all, 'detail'] as const,
  detail: (id: string) => [...vehicleKeys.details(), id] as const,
  makes: () => [...vehicleKeys.all, 'makes'] as const,
  models: (make: string) => [...vehicleKeys.all, 'models', make] as const,
}

// API response structure for vehicles list
interface VehiclesApiResponse {
  success: boolean
  data: VehicleDetail[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

// List vehicles
export function useVehicles(params: VehicleListParams = {}) {
  return useQuery({
    queryKey: vehicleKeys.list(params),
    queryFn: async () => {
      const response = await api.get<VehiclesApiResponse>('/automotive/vehicles', { params })
      // Transform to expected format
      return {
        data: response.data.data,
        pagination: {
          offset: (response.data.meta.page - 1) * response.data.meta.limit,
          limit: response.data.meta.limit,
          total: response.data.meta.total,
          hasMore: response.data.meta.hasNextPage,
        },
      }
    },
  })
}

// Get single vehicle
export function useVehicle(id: string) {
  return useQuery({
    queryKey: vehicleKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<VehicleDetail>>(`/automotive/vehicles/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// Get available makes (for filters)
export function useVehicleMakes() {
  return useQuery({
    queryKey: vehicleKeys.makes(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<string[]>>('/automotive/vehicles/makes')
      return response.data.data
    },
  })
}

// Get models for a make (for filters)
export function useVehicleModels(make: string) {
  return useQuery({
    queryKey: vehicleKeys.models(make),
    queryFn: async () => {
      const response = await api.get<ApiResponse<string[]>>(`/automotive/vehicles/makes/${encodeURIComponent(make)}/models`)
      return response.data.data
    },
    enabled: !!make,
  })
}

// Update vehicle status
export function useUpdateVehicleStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await api.patch<ApiResponse<VehicleDetail>>(`/automotive/vehicles/${id}/status`, { status })
      return response.data.data
    },
    onSuccess: (data, { id }) => {
      queryClient.setQueryData(vehicleKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: vehicleKeys.lists() })
    },
  })
}
