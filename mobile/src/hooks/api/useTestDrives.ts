import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { TestDrive, ApiResponse } from '@/types/api'

// Query keys
export const testDriveKeys = {
  all: ['test-drives'] as const,
  lists: () => [...testDriveKeys.all, 'list'] as const,
  list: (params: TestDriveListParams) => [...testDriveKeys.lists(), params] as const,
  details: () => [...testDriveKeys.all, 'detail'] as const,
  detail: (id: string) => [...testDriveKeys.details(), id] as const,
  today: () => [...testDriveKeys.all, 'today'] as const,
}

export interface TestDriveListParams {
  search?: string
  status?: TestDriveStatus | TestDriveStatus[]
  vehicleId?: string
  contactId?: string
  salesRepId?: string
  startDate?: string
  endDate?: string
  limit?: number
  page?: number
}

export type TestDriveStatus = 'SCHEDULED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'RESCHEDULED'

// API response structure
interface TestDrivesApiResponse {
  success: boolean
  data: TestDrive[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

interface TestDriveApiResponse {
  success: boolean
  data: {
    testDrive: TestDrive
  }
}

interface TodayTestDrivesResponse {
  success: boolean
  data: {
    testDrives: TestDrive[]
  }
}

export function useTestDrives(params?: TestDriveListParams) {
  return useQuery({
    queryKey: testDriveKeys.list(params || {}),
    queryFn: async () => {
      const response = await api.get<TestDrivesApiResponse>('/automotive/test-drives', { params })
      return {
        data: response.data.data,
        pagination: {
          offset: (response.data.meta.page - 1) * response.data.meta.limit,
          limit: response.data.meta.limit,
          total: response.data.meta.total,
          hasMore: response.data.meta.page < response.data.meta.totalPages,
        },
      }
    },
  })
}

export function useTestDrive(id: string) {
  return useQuery({
    queryKey: testDriveKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<TestDriveApiResponse>(`/automotive/test-drives/${id}`)
      return response.data.data.testDrive
    },
    enabled: !!id,
  })
}

export function useTodaysTestDrives() {
  return useQuery({
    queryKey: testDriveKeys.today(),
    queryFn: async () => {
      const response = await api.get<TodayTestDrivesResponse>('/automotive/test-drives/today')
      return response.data.data.testDrives
    },
  })
}

interface CreateTestDriveData {
  vehicleId: string
  contactId?: string
  guestName: string
  guestEmail: string
  guestPhone?: string
  startTime: string
  duration?: number
  guestNotes?: string
  internalNotes?: string
  salesRepId?: string
}

export function useCreateTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateTestDriveData) => {
      const response = await api.post<TestDriveApiResponse>('/automotive/test-drives', data)
      return response.data.data.testDrive
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
    },
  })
}

interface UpdateTestDriveData {
  vehicleId?: string
  guestName?: string
  guestEmail?: string
  guestPhone?: string
  startTime?: string
  duration?: number
  guestNotes?: string
  internalNotes?: string
  salesRepId?: string
  status?: TestDriveStatus
  outcome?: string
}

export function useUpdateTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTestDriveData }) => {
      const response = await api.patch<TestDriveApiResponse>(`/automotive/test-drives/${id}`, data)
      return response.data.data.testDrive
    },
    onSuccess: (testDrive) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.setQueryData(testDriveKeys.detail(testDrive.id), testDrive)
    },
  })
}

interface CompleteTestDriveData {
  outcome?: string
  createDeal?: boolean
}

export function useCompleteTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data?: CompleteTestDriveData }) => {
      const response = await api.post<TestDriveApiResponse>(`/automotive/test-drives/${id}/complete`, data || {})
      return response.data.data.testDrive
    },
    onSuccess: (testDrive) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.setQueryData(testDriveKeys.detail(testDrive.id), testDrive)
      queryClient.invalidateQueries({ queryKey: ['deals'] })
    },
  })
}

export function useMarkNoShow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<TestDriveApiResponse>(`/automotive/test-drives/${id}/no-show`)
      return response.data.data.testDrive
    },
    onSuccess: (testDrive) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.setQueryData(testDriveKeys.detail(testDrive.id), testDrive)
    },
  })
}

interface CancelTestDriveData {
  reason: string
}

export function useCancelTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CancelTestDriveData }) => {
      const response = await api.post<TestDriveApiResponse>(`/automotive/test-drives/${id}/cancel`, data)
      return response.data.data.testDrive
    },
    onSuccess: (testDrive) => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.setQueryData(testDriveKeys.detail(testDrive.id), testDrive)
    },
  })
}

export function useDeleteTestDrive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/test-drives/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
    },
  })
}
