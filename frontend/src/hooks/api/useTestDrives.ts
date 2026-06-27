import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  TestDrive,
  TestDriveListParams,
  CreateTestDriveInput,
  UpdateTestDriveInput,
  CompleteTestDriveInput,
  CancelTestDriveInput,
  TimeSlot,
} from '@/types/test-drive'
import type { PaginatedResponse } from '@/types/api'

export const testDriveKeys = {
  all: ['test-drives'] as const,
  lists: () => [...testDriveKeys.all, 'list'] as const,
  list: (params: TestDriveListParams) => [...testDriveKeys.lists(), params] as const,
  details: () => [...testDriveKeys.all, 'detail'] as const,
  detail: (id: string) => [...testDriveKeys.details(), id] as const,
  today: (branchId?: string) => [...testDriveKeys.all, 'today', branchId] as const,
  vehicle: (vehicleId: string) => [...testDriveKeys.all, 'vehicle', vehicleId] as const,
  slots: (vehicleId: string, date: string) => [...testDriveKeys.all, 'slots', vehicleId, date] as const,
}

// Response types
interface TestDrivesListResponse {
  success: boolean
  data: TestDrive[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

interface TestDriveResponse {
  success: boolean
  data: { testDrive: TestDrive }
}

interface TestDrivesResponse {
  success: boolean
  data: { testDrives: TestDrive[] }
}

interface SlotsResponse {
  success: boolean
  data: { slots: TimeSlot[] }
}

interface CompleteResponse {
  success: boolean
  data: {
    testDrive: TestDrive
    deal: { id: string; name: string } | null
  }
}

async function fetchTestDrives(params: TestDriveListParams = {}): Promise<PaginatedResponse<TestDrive>> {
  const response = await api.get<TestDrivesListResponse>('/automotive/test-drives', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<TestDrive>
}

/**
 * List test drives with pagination and filters
 */
export function useTestDrives(params: TestDriveListParams = {}) {
  return useQuery({
    queryKey: testDriveKeys.list(params),
    queryFn: () => fetchTestDrives(params),
  })
}

export async function prefetchTestDrives(queryClient: QueryClient, params: TestDriveListParams = {}): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: testDriveKeys.list(params),
    queryFn: () => fetchTestDrives(params),
  })
}

/**
 * Get a single test drive by ID
 */
export function useTestDrive(id: string | undefined) {
  return useQuery({
    queryKey: testDriveKeys.detail(id || ''),
    queryFn: async () => {
      const response = await api.get<TestDriveResponse>(`/automotive/test-drives/${id}`)
      return response.data.data.testDrive
    },
    enabled: !!id,
  })
}

/**
 * Get today's test drives
 */
export function useTodaysTestDrives(branchId?: string) {
  return useQuery({
    queryKey: testDriveKeys.today(branchId),
    queryFn: async () => {
      const params = branchId ? { branchId } : {}
      const response = await api.get<TestDrivesResponse>('/automotive/test-drives/today', {
        params,
      })
      return response.data.data.testDrives
    },
  })
}

/**
 * Get test drives for a specific vehicle
 */
export function useVehicleTestDrives(vehicleId: string | undefined) {
  return useQuery({
    queryKey: testDriveKeys.vehicle(vehicleId || ''),
    queryFn: async () => {
      const response = await api.get<TestDrivesResponse>(`/automotive/test-drives/vehicle/${vehicleId}`)
      return response.data.data.testDrives
    },
    enabled: !!vehicleId,
  })
}

/**
 * Get available time slots for a vehicle on a given date
 */
export function useAvailableSlots(vehicleId: string | undefined, date: string | undefined, duration: number = 60) {
  return useQuery({
    queryKey: testDriveKeys.slots(vehicleId || '', date || ''),
    queryFn: async () => {
      const response = await api.get<SlotsResponse>(`/automotive/test-drives/vehicle/${vehicleId}/slots`, {
        params: { date, duration },
      })
      return response.data.data.slots
    },
    enabled: !!vehicleId && !!date,
    staleTime: 30000, // 30 seconds
  })
}

/**
 * Create a new test drive booking
 */
export function useCreateTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateTestDriveInput) => {
      const response = await api.post<TestDriveResponse>('/automotive/test-drives', data)
      return response.data.data.testDrive
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.vehicle(result.vehicleId) })
    },
  })
}

/**
 * Update a test drive
 */
export function useUpdateTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTestDriveInput }) => {
      const response = await api.patch<TestDriveResponse>(`/automotive/test-drives/${id}`, data)
      return response.data.data.testDrive
    },
    onSuccess: (result, { id }) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.vehicle(result.vehicleId) })
    },
  })
}

/**
 * Complete a test drive
 */
export function useCompleteTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data?: CompleteTestDriveInput }) => {
      const response = await api.post<CompleteResponse>(`/automotive/test-drives/${id}/complete`, data || {})
      return response.data.data
    },
    onSuccess: (result, { id }) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.vehicle(result.testDrive.vehicleId) })
      if (result.deal) {
        queryClient.invalidateQueries({ queryKey: ['deals'] })
      }
    },
  })
}

/**
 * Mark a test drive as no-show
 */
export function useMarkNoShow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<TestDriveResponse>(`/automotive/test-drives/${id}/no-show`)
      return response.data.data.testDrive
    },
    onSuccess: (result, id) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.vehicle(result.vehicleId) })
    },
  })
}

/**
 * Cancel a test drive
 */
export function useCancelTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CancelTestDriveInput }) => {
      const response = await api.post<TestDriveResponse>(`/automotive/test-drives/${id}/cancel`, data)
      return response.data.data.testDrive
    },
    onSuccess: (result, { id }) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.vehicle(result.vehicleId) })
    },
  })
}

/**
 * Delete a test drive
 */
export function useDeleteTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, vehicleId }: { id: string; vehicleId: string }) => {
      await api.delete(`/automotive/test-drives/${id}`)
      return { id, vehicleId }
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.vehicle(vehicleId) })
    },
  })
}
