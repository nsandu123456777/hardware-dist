import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { Contact, ApiResponse } from '@/types/api'

// API response structure for list endpoints
interface ContactsApiResponse {
  success: boolean
  data: Contact[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface ContactListParams {
  search?: string
  status?: string
  tags?: string[]
  assignedToId?: string
  minLeadScore?: number
  maxLeadScore?: number
  branchId?: string
  offset?: number
  limit?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface CreateContactInput {
  firstName: string
  lastName: string
  email?: string
  phone?: string
  mobile?: string
  status?: string
  source?: string
  companyId?: string
  tags?: string[]
  notes?: string
}

// Query keys
export const contactKeys = {
  all: ['contacts'] as const,
  lists: () => [...contactKeys.all, 'list'] as const,
  list: (params: ContactListParams) => [...contactKeys.lists(), params] as const,
  details: () => [...contactKeys.all, 'detail'] as const,
  detail: (id: string) => [...contactKeys.details(), id] as const,
}

// List contacts
export function useContacts(params: ContactListParams = {}) {
  return useQuery({
    queryKey: contactKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ContactsApiResponse>('/contacts', { params })
      // Transform to expected format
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

// Get single contact
export function useContact(id: string) {
  return useQuery({
    queryKey: contactKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Contact>>(`/contacts/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// Create contact
export function useCreateContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateContactInput) => {
      const response = await api.post<ApiResponse<Contact>>('/contacts', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}

// Update contact
export function useUpdateContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreateContactInput> }) => {
      const response = await api.patch<ApiResponse<Contact>>(`/contacts/${id}`, data)
      return response.data.data
    },
    onSuccess: (data, { id }) => {
      queryClient.setQueryData(contactKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}

// Delete contact
export function useDeleteContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/contacts/${id}`)
      return id
    },
    onSuccess: (id) => {
      queryClient.removeQueries({ queryKey: contactKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}
