/**
 * Group Automations API Hooks
 *
 * React Query hooks for group-based automation management.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

// ============================================================================
// Types
// ============================================================================

export type AutomationTrigger = 'on_group_enter' | 'on_group_leave'
export type AutomationAction = 'start_sequence' | 'send_notification' | 'update_field' | 'webhook'
export type AutomationExecutionStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped'

export interface StartSequenceConfig {
  sequenceId: string
  skipIfEnrolled: boolean
}

export interface SendNotificationConfig {
  userIds: string[]
  message: string
  channel: 'in_app'
}

export interface UpdateFieldConfig {
  field: string
  value: string | number | boolean
}

export interface WebhookConfig {
  url: string
  method: 'POST' | 'PUT'
  headers: Record<string, string>
  includeContactData: boolean
}

export type ActionConfig = StartSequenceConfig | SendNotificationConfig | UpdateFieldConfig | WebhookConfig

export interface GroupAutomation {
  id: string
  groupId: string
  name: string
  description: string | null
  isActive: boolean
  triggerType: AutomationTrigger
  actionType: AutomationAction
  actionConfig: ActionConfig
  createdBy: string
  createdAt: string
  updatedAt: string
  group?: {
    id: string
    name: string
    color: string
    type: 'static' | 'smart'
  }
  _count?: {
    executions: number
  }
}

export interface AutomationExecution {
  id: string
  automationId: string
  contactId: string
  status: AutomationExecutionStatus
  errorMessage: string | null
  executedAt: string
  completedAt: string | null
  metadata: Record<string, unknown> | null
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface AutomationStats {
  total: number
  active: number
  inactive: number
  byTrigger: Record<AutomationTrigger, number>
  byAction: Record<AutomationAction, number>
  executions: {
    total: number
    success: number
    failed: number
    pending: number
    skipped: number
  }
}

export interface CreateGroupAutomationData {
  groupId: string
  name: string
  description?: string | null
  isActive?: boolean
  triggerType: AutomationTrigger
  actionType: AutomationAction
  actionConfig: Record<string, unknown>
}

export interface UpdateGroupAutomationData {
  name?: string
  description?: string | null
  isActive?: boolean
  triggerType?: AutomationTrigger
  actionType?: AutomationAction
  actionConfig?: Record<string, unknown>
}

export interface ListAutomationsParams {
  groupId?: string
  isActive?: boolean
  triggerType?: AutomationTrigger
  actionType?: AutomationAction
  page?: number
  limit?: number
}

export interface ListExecutionsParams {
  status?: AutomationExecutionStatus
  contactId?: string
  page?: number
  limit?: number
}

// ============================================================================
// Query Keys
// ============================================================================

export const groupAutomationKeys = {
  all: ['group-automations'] as const,
  lists: () => [...groupAutomationKeys.all, 'list'] as const,
  list: (params?: ListAutomationsParams) => [...groupAutomationKeys.lists(), params] as const,
  details: () => [...groupAutomationKeys.all, 'detail'] as const,
  detail: (id: string) => [...groupAutomationKeys.details(), id] as const,
  executions: (id: string) => [...groupAutomationKeys.detail(id), 'executions'] as const,
  executionsList: (id: string, params?: ListExecutionsParams) =>
    [...groupAutomationKeys.executions(id), params] as const,
  stats: (groupId?: string) => [...groupAutomationKeys.all, 'stats', groupId] as const,
}

// ============================================================================
// Response Types
// ============================================================================

interface AutomationsListResponse {
  success: boolean
  data: GroupAutomation[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface AutomationResponse {
  success: boolean
  data: {
    automation: GroupAutomation
  }
}

interface ExecutionsListResponse {
  success: boolean
  data: AutomationExecution[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface StatsResponse {
  success: boolean
  data: {
    stats: AutomationStats
  }
}

// ============================================================================
// Hooks - Queries
// ============================================================================

/**
 * List automations with optional filters
 */
export function useGroupAutomations(params?: ListAutomationsParams) {
  return useQuery({
    queryKey: groupAutomationKeys.list(params),
    queryFn: async () => {
      const response = await api.get<AutomationsListResponse>('/group-automations', { params })
      return {
        automations: response.data.data,
        pagination: response.data.meta,
      }
    },
  })
}

/**
 * Get a single automation by ID
 */
export function useGroupAutomation(id: string) {
  return useQuery({
    queryKey: groupAutomationKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<AutomationResponse>(`/group-automations/${id}`)
      return response.data.data.automation
    },
    enabled: !!id,
  })
}

/**
 * List execution logs for an automation
 */
export function useAutomationExecutions(automationId: string, params?: ListExecutionsParams) {
  return useQuery({
    queryKey: groupAutomationKeys.executionsList(automationId, params),
    queryFn: async () => {
      const response = await api.get<ExecutionsListResponse>(`/group-automations/${automationId}/executions`, {
        params,
      })
      return {
        executions: response.data.data,
        pagination: response.data.meta,
      }
    },
    enabled: !!automationId,
  })
}

/**
 * Get automation stats (optionally for a specific group)
 */
export function useAutomationStats(groupId?: string) {
  return useQuery({
    queryKey: groupAutomationKeys.stats(groupId),
    queryFn: async () => {
      const response = await api.get<StatsResponse>('/group-automations/stats', {
        params: groupId ? { groupId } : undefined,
      })
      return response.data.data.stats
    },
  })
}

// ============================================================================
// Hooks - Mutations
// ============================================================================

/**
 * Create a new automation
 */
export function useCreateGroupAutomation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateGroupAutomationData) => {
      const response = await api.post<AutomationResponse>('/group-automations', data)
      return response.data.data.automation
    },
    onSuccess: (automation) => {
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.lists() })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.stats(automation.groupId) })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.stats() })
    },
  })
}

/**
 * Update an existing automation
 */
export function useUpdateGroupAutomation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateGroupAutomationData }) => {
      const response = await api.patch<AutomationResponse>(`/group-automations/${id}`, data)
      return response.data.data.automation
    },
    onSuccess: (automation, { id }) => {
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.lists() })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.stats(automation.groupId) })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.stats() })
    },
  })
}

/**
 * Delete an automation
 */
export function useDeleteGroupAutomation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, groupId }: { id: string; groupId: string }) => {
      await api.delete(`/group-automations/${id}`)
      return { id, groupId }
    },
    onSuccess: ({ groupId }) => {
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.lists() })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.stats(groupId) })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.stats() })
    },
  })
}

/**
 * Toggle automation active state
 */
export function useToggleGroupAutomation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await api.patch<AutomationResponse>(`/group-automations/${id}`, { isActive })
      return response.data.data.automation
    },
    onSuccess: (automation, { id }) => {
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.lists() })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: groupAutomationKeys.stats(automation.groupId) })
    },
  })
}
