import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'

// CRM custom field types
export const CRM_CUSTOM_FIELD_TYPES = [
  'text',
  'long_text',
  'number',
  'currency',
  'date',
  'datetime',
  'single_select',
  'multi_select',
  'checkbox',
  'url',
  'email',
  'phone',
] as const

export type CrmCustomFieldType = (typeof CRM_CUSTOM_FIELD_TYPES)[number]

// CRM entity types that support custom fields
export const CRM_ENTITY_TYPES = ['contact', 'deal', 'company'] as const
export type CrmEntityType = (typeof CRM_ENTITY_TYPES)[number]

// Custom field definition interface
export interface CustomFieldDefinition {
  id: string
  tenantId: string
  entityType: CrmEntityType
  fieldKey: string
  name: string
  description: string | null
  fieldType: CrmCustomFieldType
  options: string[] | null
  isRequired: boolean
  minValue: number | null
  maxValue: number | null
  maxLength: number | null
  isActive: boolean
  order: number
  createdBy: string | null
  createdAt: string
  updatedAt: string
  creator?: {
    id: string
    firstName: string
    lastName: string
  } | null
}

// Create custom field input
export interface CreateCustomFieldInput {
  entityType: CrmEntityType
  fieldKey: string
  name: string
  description?: string | null
  fieldType: CrmCustomFieldType
  options?: string[] | null
  isRequired?: boolean
  minValue?: number | null
  maxValue?: number | null
  maxLength?: number | null
  order?: number
}

// Update custom field input
export interface UpdateCustomFieldInput {
  name?: string
  description?: string | null
  fieldType?: CrmCustomFieldType
  options?: string[] | null
  isRequired?: boolean
  minValue?: number | null
  maxValue?: number | null
  maxLength?: number | null
  isActive?: boolean
  order?: number
}

// Validation result
export interface CustomFieldValidationResult {
  valid: boolean
  errors: Record<string, string>
}

// Query keys
export const customFieldKeys = {
  all: ['custom-fields'] as const,
  lists: () => [...customFieldKeys.all, 'list'] as const,
  list: (entityType: CrmEntityType, includeInactive?: boolean) =>
    [...customFieldKeys.lists(), entityType, { includeInactive }] as const,
  details: () => [...customFieldKeys.all, 'detail'] as const,
  detail: (id: string) => [...customFieldKeys.details(), id] as const,
}

/**
 * Get all custom field definitions for an entity type
 */
export function useCrmCustomFields(entityType: CrmEntityType, includeInactive = false) {
  return useQuery({
    queryKey: customFieldKeys.list(entityType, includeInactive),
    queryFn: async () => {
      const response = await api.get<ApiResponse<CustomFieldDefinition[]>>(`/custom-fields`, {
        params: { entityType, includeInactive: includeInactive.toString() },
      })
      return response.data.data
    },
  })
}

/**
 * Get a single custom field definition
 */
export function useCustomField(id: string) {
  return useQuery({
    queryKey: customFieldKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<CustomFieldDefinition>>(`/custom-fields/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

/**
 * Create a new custom field definition
 */
export function useCreateCustomField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateCustomFieldInput) => {
      const response = await api.post<ApiResponse<CustomFieldDefinition>>('/custom-fields', data)
      return response.data.data
    },
    onSuccess: (field) => {
      // Invalidate list queries for this entity type
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(field.entityType) })
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(field.entityType, true) })
    },
  })
}

/**
 * Update a custom field definition
 */
export function useUpdateCustomField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateCustomFieldInput }) => {
      const response = await api.patch<ApiResponse<CustomFieldDefinition>>(`/custom-fields/${id}`, data)
      return response.data.data
    },
    onSuccess: (field) => {
      // Invalidate list queries for this entity type
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(field.entityType) })
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(field.entityType, true) })
      queryClient.invalidateQueries({ queryKey: customFieldKeys.detail(field.id) })
    },
  })
}

/**
 * Delete a custom field definition
 */
export function useDeleteCustomField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, entityType }: { id: string; entityType: CrmEntityType }) => {
      await api.delete(`/custom-fields/${id}`)
      return { id, entityType }
    },
    onSuccess: (_, { entityType }) => {
      // Invalidate list queries for this entity type
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(entityType) })
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(entityType, true) })
    },
  })
}

/**
 * Reorder custom fields for an entity type
 */
export function useReorderCustomFields() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ entityType, fieldIds }: { entityType: CrmEntityType; fieldIds: string[] }) => {
      const response = await api.post<ApiResponse<CustomFieldDefinition[]>>(
        `/custom-fields/reorder`,
        { fieldIds },
        { params: { entityType } }
      )
      return response.data.data
    },
    onSuccess: (_, { entityType }) => {
      // Invalidate list queries for this entity type
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(entityType) })
      queryClient.invalidateQueries({ queryKey: customFieldKeys.list(entityType, true) })
    },
  })
}

/**
 * Validate custom field values
 */
export function useValidateCustomFieldValues() {
  return useMutation({
    mutationFn: async ({ entityType, values }: { entityType: CrmEntityType; values: Record<string, unknown> }) => {
      const response = await api.post<ApiResponse<CustomFieldValidationResult>>(`/custom-fields/validate`, values, {
        params: { entityType },
      })
      return response.data.data
    },
  })
}
