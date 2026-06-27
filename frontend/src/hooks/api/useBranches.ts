import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Branch,
  BranchStaff,
  UserBranch,
  CreateBranchInput,
  UpdateBranchInput,
  BranchListParams,
  AutomotiveDepartment,
} from '@/types/branch'
import type { PaginatedResponse } from '@/types/api'

// Query keys
export const branchKeys = {
  all: ['branches'] as const,
  lists: () => [...branchKeys.all, 'list'] as const,
  list: (params: BranchListParams) => [...branchKeys.lists(), params] as const,
  details: () => [...branchKeys.all, 'detail'] as const,
  detail: (id: string) => [...branchKeys.details(), id] as const,
  staff: (branchId: string) => [...branchKeys.detail(branchId), 'staff'] as const,
}

export const departmentKeys = {
  all: ['departments'] as const,
}

export const userBranchKeys = {
  all: ['userBranches'] as const,
  user: (userId: string) => [...userBranchKeys.all, userId] as const,
}

// Backend response shape for branches list (uses paginated() helper)
interface BranchesListResponse {
  success: boolean
  data: Branch[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

// List branches
export function useBranches(params: BranchListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: branchKeys.list(params),
    queryFn: async () => {
      const response = await api.get<BranchesListResponse>('/automotive/branches', { params })
      // Transform backend response to match PaginatedResponse<Branch>
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta, // Transform meta → pagination
      } as PaginatedResponse<Branch>
    },
    enabled: options.enabled ?? true,
  })
}

// Get single branch
export function useBranch(id: string) {
  return useQuery({
    queryKey: branchKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { branch: Branch } }>(`/automotive/branches/${id}`)
      return response.data.data.branch
    },
    enabled: !!id,
  })
}

// Create branch
export function useCreateBranch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateBranchInput) => {
      const response = await api.post<{ success: boolean; data: { branch: Branch } }>('/automotive/branches', data)
      return response.data.data.branch
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() })
    },
  })
}

// Update branch
export function useUpdateBranch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBranchInput }) => {
      const response = await api.patch<{ success: boolean; data: { branch: Branch } }>(
        `/automotive/branches/${id}`,
        data
      )
      return response.data.data.branch
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() })
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(data.id) })
    },
  })
}

// Delete branch
export function useDeleteBranch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/branches/${id}`)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() })
    },
  })
}

// Backend response shape for branch staff list
interface BranchStaffListResponse {
  success: boolean
  data: BranchStaff[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

// Get branch staff
export function useBranchStaff(branchId: string, params: { page?: number; limit?: number } = {}) {
  return useQuery({
    queryKey: branchKeys.staff(branchId),
    queryFn: async () => {
      const response = await api.get<BranchStaffListResponse>(`/automotive/branches/${branchId}/staff`, { params })
      // Transform backend response to match PaginatedResponse<BranchStaff>
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<BranchStaff>
    },
    enabled: !!branchId,
  })
}

// Fetch departments with positions (for staff assignment dropdowns)
export function useDepartments() {
  return useQuery({
    queryKey: departmentKeys.all,
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { departments: AutomotiveDepartment[] } }>(
        '/automotive/departments'
      )
      return response.data.data.departments
    },
    staleTime: 1000 * 60 * 30, // Cache for 30 min (system-defined, rarely changes)
  })
}

// Assign user to branch
export function useAssignBranchStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      branchId,
      userId,
      positionId,
      isPrimary,
    }: {
      branchId: string
      userId: string
      positionId: string
      isPrimary?: boolean
    }) => {
      const response = await api.post<{ success: boolean; data: { staff: BranchStaff } }>(
        `/automotive/branches/${branchId}/staff`,
        { userId, positionId, isPrimary }
      )
      return response.data.data.staff
    },
    onSuccess: (_, { branchId }) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.staff(branchId) })
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(branchId) })
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() })
    },
  })
}

// Remove user from branch
export function useRemoveBranchStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ branchId, userId }: { branchId: string; userId: string }) => {
      await api.delete(`/automotive/branches/${branchId}/staff/${userId}`)
      return { branchId, userId }
    },
    onSuccess: (_, { branchId }) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.staff(branchId) })
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(branchId) })
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() })
    },
  })
}

// Update branch staff (position, primary, endDate)
export function useUpdateBranchStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      branchId,
      userId,
      data,
    }: {
      branchId: string
      userId: string
      data: { positionId?: string; isPrimary?: boolean; endDate?: string | null }
    }) => {
      const response = await api.patch<{ success: boolean; data: { staff: BranchStaff } }>(
        `/automotive/branches/${branchId}/staff/${userId}`,
        data
      )
      return response.data.data.staff
    },
    onSuccess: (_, { branchId, userId }) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.staff(branchId) })
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(branchId) })
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() }) // Manager may have changed
      queryClient.invalidateQueries({ queryKey: userBranchKeys.user(userId) })
    },
  })
}

// Get current user's branches
export function useUserBranches(userId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: userBranchKeys.user(userId),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { branches: UserBranch[] } }>(
        `/automotive/users/${userId}/branches`
      )
      return response.data.data.branches
    },
    enabled: options?.enabled !== false && !!userId,
  })
}

// Set primary branch
export function useSetPrimaryBranch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, branchId }: { userId: string; branchId: string }) => {
      await api.post(`/automotive/users/${userId}/branches/${branchId}/primary`)
      return { userId, branchId }
    },
    onSuccess: (_, { userId }) => {
      queryClient.invalidateQueries({ queryKey: userBranchKeys.user(userId) })
    },
  })
}

// Query key for multi-branch staff
export const multiBranchStaffKeys = {
  all: ['multiBranchStaff'] as const,
  byBranches: (branchIds: string[]) => [...multiBranchStaffKeys.all, 'branches', ...branchIds.sort()] as const,
}

/**
 * Fetch staff from multiple branches in parallel
 * Used by MultiAssigneeSelector to filter assignees by user's accessible branches
 */
export function useMultipleBranchesStaff(branchIds: string[], options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: multiBranchStaffKeys.byBranches(branchIds),
    queryFn: async () => {
      if (branchIds.length === 0) {
        return [] as BranchStaff[]
      }

      // Fetch staff from all branches in parallel
      const responses = await Promise.all(
        branchIds.map((branchId) =>
          api
            .get<BranchStaffListResponse>(`/automotive/branches/${branchId}/staff`, {
              params: { limit: 100 }, // Get all staff per branch
            })
            .then((res) => res.data.data)
        )
      )

      // Flatten and deduplicate by userId (a user might be in multiple branches)
      const allStaff = responses.flat()
      const uniqueByUserId = new Map<string, BranchStaff>()
      allStaff.forEach((staff) => {
        // Keep the first occurrence (or prefer primary branch assignment)
        if (!uniqueByUserId.has(staff.userId) || staff.isPrimary) {
          uniqueByUserId.set(staff.userId, staff)
        }
      })

      return Array.from(uniqueByUserId.values())
    },
    enabled: options?.enabled !== false && branchIds.length > 0,
    staleTime: 60000, // Cache for 1 minute
  })
}
