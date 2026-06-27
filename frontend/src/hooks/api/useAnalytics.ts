import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'
import type { DashboardData, RevenueData, OperationsData, PeopleData, ComplianceData } from '@/types/analytics'

export const analyticsKeys = {
  all: ['analytics'] as const,
  dashboard: () => [...analyticsKeys.all, 'dashboard'] as const,
  tab: (tab: string, from?: string, to?: string) => [...analyticsKeys.all, tab, from ?? null, to ?? null] as const,
}

const FIVE_MIN = 5 * 60 * 1000

export function useDashboardAnalytics() {
  return useQuery({
    queryKey: analyticsKeys.dashboard(),
    queryFn: async () => {
      const res = await api.get<ApiResponse<DashboardData>>('/analytics/dashboard')
      return res.data.data
    },
    staleTime: FIVE_MIN,
  })
}

function rangeParams(from?: string, to?: string) {
  const params: Record<string, string> = {}
  if (from) params.from = from
  if (to) params.to = to
  return params
}

export function useRevenueAnalytics(from?: string, to?: string) {
  return useQuery({
    queryKey: analyticsKeys.tab('revenue', from, to),
    queryFn: async () => {
      const res = await api.get<ApiResponse<RevenueData>>('/analytics/revenue', { params: rangeParams(from, to) })
      return res.data.data
    },
    staleTime: FIVE_MIN,
  })
}

export function useOperationsAnalytics(from?: string, to?: string) {
  return useQuery({
    queryKey: analyticsKeys.tab('operations', from, to),
    queryFn: async () => {
      const res = await api.get<ApiResponse<OperationsData>>('/analytics/operations', { params: rangeParams(from, to) })
      return res.data.data
    },
    staleTime: FIVE_MIN,
  })
}

export function usePeopleAnalytics(from?: string, to?: string) {
  return useQuery({
    queryKey: analyticsKeys.tab('people', from, to),
    queryFn: async () => {
      const res = await api.get<ApiResponse<PeopleData>>('/analytics/people', { params: rangeParams(from, to) })
      return res.data.data
    },
    staleTime: FIVE_MIN,
  })
}

export function useComplianceAnalytics(from?: string, to?: string) {
  return useQuery({
    queryKey: analyticsKeys.tab('compliance', from, to),
    queryFn: async () => {
      const res = await api.get<ApiResponse<ComplianceData>>('/analytics/compliance', { params: rangeParams(from, to) })
      return res.data.data
    },
    staleTime: FIVE_MIN,
  })
}
