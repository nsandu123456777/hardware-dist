import { useQuery } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { DashboardSummary, ApiResponse, ActionItem, ScheduleItem } from '@/types/api'

// Query keys
export const dashboardKeys = {
  all: ['dashboard'] as const,
  v2: () => [...dashboardKeys.all, 'v2'] as const,
}

// Types for v2 dashboard response
interface DashboardV2Response {
  greeting: {
    name: string
    timeOfDay: 'morning' | 'afternoon' | 'evening'
  }
  summary: {
    overdueCount: number
    todayCount: number
    meetingsToday: number
    unreadInbox?: number
  }
  actionItems: ActionItem[]
  pipelinePulse?: {
    closingThisMonth: number
    stalledDeals: number
    activeDeals: number
  }
  todaySchedule?: ScheduleItem[]
}

export function useDashboard() {
  return useQuery({
    queryKey: dashboardKeys.v2(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ dashboard: DashboardV2Response }>>('/dashboard/v2')
      return response.data.data.dashboard
    },
    staleTime: 1000 * 60, // 1 minute
    refetchOnWindowFocus: true,
  })
}

// Export type for consumers
export type { DashboardV2Response }
