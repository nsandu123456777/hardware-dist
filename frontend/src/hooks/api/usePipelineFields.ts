import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'
import { pipelineKeys } from './usePipelines'

// Pipeline field types (matches CRM custom field types)
export const PIPELINE_FIELD_TYPES = [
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

export type PipelineFieldType = (typeof PIPELINE_FIELD_TYPES)[number]

// Pipeline field definition interface
export interface PipelineFieldDefinition {
  id: string
  pipelineId: string
  fieldKey: string
  name: string
  description: string | null
  fieldType: PipelineFieldType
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

// Create pipeline field input
export interface CreatePipelineFieldInput {
  fieldKey: string
  name: string
  description?: string | null
  fieldType: PipelineFieldType
  options?: string[] | null
  isRequired?: boolean
  minValue?: number | null
  maxValue?: number | null
  maxLength?: number | null
  order?: number
}

// Update pipeline field input
export interface UpdatePipelineFieldInput {
  name?: string
  description?: string | null
  fieldType?: PipelineFieldType
  options?: string[] | null
  isRequired?: boolean
  minValue?: number | null
  maxValue?: number | null
  maxLength?: number | null
  isActive?: boolean
  order?: number
}

// Validation result
export interface PipelineFieldValidationResult {
  valid: boolean
  errors: Record<string, string>
}

// Query keys
export const pipelineFieldKeys = {
  all: ['pipeline-fields'] as const,
  lists: () => [...pipelineFieldKeys.all, 'list'] as const,
  list: (pipelineId: string, includeInactive?: boolean) =>
    [...pipelineFieldKeys.lists(), pipelineId, { includeInactive }] as const,
  details: () => [...pipelineFieldKeys.all, 'detail'] as const,
  detail: (pipelineId: string, fieldId: string) => [...pipelineFieldKeys.details(), pipelineId, fieldId] as const,
}

/**
 * Get all pipeline field definitions for a pipeline
 */
export function usePipelineFields(pipelineId: string, includeInactive = false) {
  return useQuery({
    queryKey: pipelineFieldKeys.list(pipelineId, includeInactive),
    queryFn: async () => {
      const response = await api.get<ApiResponse<PipelineFieldDefinition[]>>(`/pipelines/${pipelineId}/fields`, {
        params: { includeInactive: includeInactive.toString() },
      })
      return response.data.data
    },
    enabled: !!pipelineId,
  })
}

/**
 * Get a single pipeline field definition
 */
export function usePipelineField(pipelineId: string, fieldId: string) {
  return useQuery({
    queryKey: pipelineFieldKeys.detail(pipelineId, fieldId),
    queryFn: async () => {
      const response = await api.get<ApiResponse<PipelineFieldDefinition>>(`/pipelines/${pipelineId}/fields/${fieldId}`)
      return response.data.data
    },
    enabled: !!pipelineId && !!fieldId,
  })
}

/**
 * Create a new pipeline field definition
 */
export function useCreatePipelineField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ pipelineId, data }: { pipelineId: string; data: CreatePipelineFieldInput }) => {
      const response = await api.post<ApiResponse<PipelineFieldDefinition>>(`/pipelines/${pipelineId}/fields`, data)
      return response.data.data
    },
    onSuccess: (field) => {
      // Invalidate list queries for this pipeline
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(field.pipelineId),
      })
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(field.pipelineId, true),
      })
      // Also invalidate pipeline details to refresh fieldDefinitions relation
      queryClient.invalidateQueries({
        queryKey: pipelineKeys.detail(field.pipelineId),
      })
    },
  })
}

/**
 * Update a pipeline field definition
 */
export function useUpdatePipelineField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      pipelineId,
      fieldId,
      data,
    }: {
      pipelineId: string
      fieldId: string
      data: UpdatePipelineFieldInput
    }) => {
      const response = await api.patch<ApiResponse<PipelineFieldDefinition>>(
        `/pipelines/${pipelineId}/fields/${fieldId}`,
        data
      )
      return response.data.data
    },
    onSuccess: (field) => {
      // Invalidate list queries for this pipeline
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(field.pipelineId),
      })
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(field.pipelineId, true),
      })
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.detail(field.pipelineId, field.id),
      })
    },
  })
}

/**
 * Delete a pipeline field definition
 */
export function useDeletePipelineField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ pipelineId, fieldId }: { pipelineId: string; fieldId: string }) => {
      await api.delete(`/pipelines/${pipelineId}/fields/${fieldId}`)
      return { pipelineId, fieldId }
    },
    onSuccess: (_, { pipelineId }) => {
      // Invalidate list queries for this pipeline
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(pipelineId),
      })
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(pipelineId, true),
      })
    },
  })
}

/**
 * Reorder pipeline fields
 */
export function useReorderPipelineFields() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ pipelineId, fieldIds }: { pipelineId: string; fieldIds: string[] }) => {
      const response = await api.put<ApiResponse<PipelineFieldDefinition[]>>(
        `/pipelines/${pipelineId}/fields/reorder`,
        { fieldIds }
      )
      return response.data.data
    },
    onSuccess: (_, { pipelineId }) => {
      // Invalidate list queries for this pipeline
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(pipelineId),
      })
      queryClient.invalidateQueries({
        queryKey: pipelineFieldKeys.list(pipelineId, true),
      })
    },
  })
}

/**
 * Validate pipeline field values for a deal
 */
export function useValidatePipelineFieldValues() {
  return useMutation({
    mutationFn: async ({ pipelineId, values }: { pipelineId: string; values: Record<string, unknown> }) => {
      const response = await api.post<ApiResponse<PipelineFieldValidationResult>>(
        `/pipelines/${pipelineId}/fields/validate`,
        values
      )
      return response.data.data
    },
  })
}
