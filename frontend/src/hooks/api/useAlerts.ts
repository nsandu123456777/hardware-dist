import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { ApiResponse } from '@/types/api'
import type { AlertRule, CreateAlertRuleInput } from '@/types/alert'

// Alert RULE config only. Alert notifications are delivered through the core
// notification system + existing TopBar bell (see hooks/api/useNotifications).
export const alertKeys = {
  rules: ['alert-rules'] as const,
}

// ---- rules ----
export function useAlertRules() {
  return useQuery({
    queryKey: alertKeys.rules,
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ rules: AlertRule[] }>>('/alerts/rules')
      return res.data.data.rules
    },
  })
}

export function useCreateAlertRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateAlertRuleInput) => {
      const res = await api.post<ApiResponse<{ rule: AlertRule }>>('/alerts/rules', data)
      return res.data.data.rule
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: alertKeys.rules })
      toast.success('Alert rule created')
    },
    onError: (e) => toast.error('Failed to create rule', { description: getApiErrorMessage(e) }),
  })
}

export function useUpdateAlertRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreateAlertRuleInput> }) => {
      const res = await api.patch<ApiResponse<{ rule: AlertRule }>>(`/alerts/rules/${id}`, data)
      return res.data.data.rule
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: alertKeys.rules }),
    onError: (e) => toast.error('Failed to update rule', { description: getApiErrorMessage(e) }),
  })
}

export function useDeleteAlertRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/alerts/rules/${id}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: alertKeys.rules })
      toast.success('Alert rule deleted')
    },
    onError: (e) => toast.error('Failed to delete rule', { description: getApiErrorMessage(e) }),
  })
}

// Manual evaluator trigger (used by the alerts settings page for demo/testing).
export function useEvaluateAlerts() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiResponse<{ created: number; checked: number }>>('/alerts/evaluate')
      return res.data.data
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      toast.success(`Evaluated ${r.checked} rules`, { description: `${r.created} new notification(s) created.` })
    },
    onError: (e) => toast.error('Failed to evaluate alerts', { description: getApiErrorMessage(e) }),
  })
}
