import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  AgentMetadata,
  AgentRun,
  ResearchStats,
  Insight,
  InsightFilter,
  InsightStats,
  Promotion,
  PromotionFilter,
  CreatePromotionInput,
  Inquiry,
  InquiryFilter,
  InquiryStats,
  ApprovalItem,
  ApprovalStats,
  CampaignAnalyticsMetrics,
  InquiryAnalyticsMetrics,
  InsightAnalyticsMetrics,
  AIUsageMetrics,
  FunnelAnalysis,
  ROIMetrics,
  ChannelROI,
  SalesRepPerformance,
  ExecutiveDashboard,
  Recommendation,
  ReportTemplate,
  GeneratedReport,
  ReportSchedule,
  CreateScheduleInput,
  DateRange,
  Granularity,
  Dimension,
  PaginationMeta,
  VehicleMarketComparison,
  MarketStats,
} from '@/types/marketing-hub'

// ============================================
// Query Keys
// ============================================

export const marketingHubKeys = {
  // Research Agents
  research: ['marketing-hub', 'research'] as const,
  agents: () => [...marketingHubKeys.research, 'agents'] as const,
  agentRuns: (params?: { agentId?: string; status?: string; limit?: number }) =>
    [...marketingHubKeys.research, 'runs', params] as const,
  researchStats: () => [...marketingHubKeys.research, 'stats'] as const,

  // Insights
  insights: ['marketing-hub', 'insights'] as const,
  insightsList: (params?: InsightFilter) => [...marketingHubKeys.insights, 'list', params] as const,
  insightDetail: (id: string) => [...marketingHubKeys.insights, 'detail', id] as const,
  insightStats: () => [...marketingHubKeys.insights, 'stats'] as const,

  // Promotions
  promotions: ['marketing-hub', 'promotions'] as const,
  promotionsList: (params?: PromotionFilter) => [...marketingHubKeys.promotions, 'list', params] as const,
  promotionDetail: (id: string) => [...marketingHubKeys.promotions, 'detail', id] as const,

  // Inquiries
  inquiries: ['marketing-hub', 'inquiries'] as const,
  inquiriesList: (params?: InquiryFilter) => [...marketingHubKeys.inquiries, 'list', params] as const,
  inquiryDetail: (id: string) => [...marketingHubKeys.inquiries, 'detail', id] as const,
  inquiryStats: () => [...marketingHubKeys.inquiries, 'stats'] as const,
  approvals: () => [...marketingHubKeys.inquiries, 'approvals'] as const,
  approvalStats: () => [...marketingHubKeys.inquiries, 'approval-stats'] as const,

  // Analytics
  analytics: ['marketing-hub', 'analytics'] as const,
  campaignMetrics: (params?: { dateRange?: DateRange; granularity?: Granularity; dimensions?: Dimension[] }) =>
    [...marketingHubKeys.analytics, 'campaigns', params] as const,
  inquiryMetrics: (params?: { dateRange?: DateRange; granularity?: Granularity; dimensions?: Dimension[] }) =>
    [...marketingHubKeys.analytics, 'inquiries', params] as const,
  insightMetrics: (params?: { dateRange?: DateRange }) => [...marketingHubKeys.analytics, 'insights', params] as const,
  aiUsage: (params?: { dateRange?: DateRange }) => [...marketingHubKeys.analytics, 'ai-usage', params] as const,
  funnel: (params?: { dateRange?: DateRange; source?: string }) =>
    [...marketingHubKeys.analytics, 'funnel', params] as const,
  roi: (params?: { dateRange?: DateRange }) => [...marketingHubKeys.analytics, 'roi', params] as const,
  channelRoi: (params?: { dateRange?: DateRange }) => [...marketingHubKeys.analytics, 'channel-roi', params] as const,
  repPerformance: (params?: { dateRange?: DateRange }) =>
    [...marketingHubKeys.analytics, 'rep-performance', params] as const,
  executiveDashboard: (params?: { dateRange?: DateRange }) =>
    [...marketingHubKeys.analytics, 'executive', params] as const,
  recommendations: () => [...marketingHubKeys.analytics, 'recommendations'] as const,

  // Reports
  reports: ['marketing-hub', 'reports'] as const,
  reportTemplates: () => [...marketingHubKeys.reports, 'templates'] as const,
  generatedReports: () => [...marketingHubKeys.reports, 'generated'] as const,
  reportDetail: (id: string) => [...marketingHubKeys.reports, 'detail', id] as const,
  reportSchedules: () => [...marketingHubKeys.reports, 'schedules'] as const,

  // Market Intelligence
  market: ['marketing-hub', 'market'] as const,
  vehicleComparison: (vehicleId: string) => [...marketingHubKeys.market, 'comparison', vehicleId] as const,
  vehicleComparisonHistory: (vehicleId: string) =>
    [...marketingHubKeys.market, 'comparison-history', vehicleId] as const,
  marketStats: () => [...marketingHubKeys.market, 'stats'] as const,
}

// ============================================
// Research Agents Hooks
// ============================================

interface AgentsResponse {
  success: boolean
  data: { agents: AgentMetadata[] }
}

// Legacy response shape fallback (some endpoints may return agents at root level)
interface LegacyAgentsResponse extends AgentsResponse {
  agents?: AgentMetadata[]
}

interface AgentRunsResponse {
  success: boolean
  data: { runs: AgentRun[]; count: number }
}

interface ResearchStatsResponse {
  success: boolean
  data: { stats: ResearchStats }
}

interface TriggerAgentResponse {
  success: boolean
  data: { runId: string; status: string; message: string }
}

export function useResearchAgents() {
  return useQuery({
    queryKey: marketingHubKeys.agents(),
    queryFn: async () => {
      const response = await api.get<LegacyAgentsResponse>('/automotive/marketing-hub/research/agents')
      // Response structure: { success: true, data: { agents: [...] } }
      // Fallback for legacy response shape that may have agents at root level
      return response.data.data?.agents || response.data.agents || []
    },
  })
}

export function useAgentRuns(params?: { agentId?: string; status?: string; limit?: number }) {
  return useQuery({
    queryKey: marketingHubKeys.agentRuns(params),
    queryFn: async () => {
      const response = await api.get<AgentRunsResponse>('/automotive/marketing-hub/research/runs', { params })
      return { runs: response.data.data.runs || [], meta: { total: response.data.data.count || 0 } }
    },
  })
}

export function useResearchStats() {
  return useQuery({
    queryKey: marketingHubKeys.researchStats(),
    queryFn: async () => {
      const response = await api.get<ResearchStatsResponse>('/automotive/marketing-hub/research/stats')
      return response.data.data.stats
    },
  })
}

export function useTriggerAgent() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (agentId: string) => {
      const response = await api.post<TriggerAgentResponse>(`/automotive/marketing-hub/research/agents/${agentId}/run`)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.agentRuns() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.researchStats() })
    },
  })
}

export function useTriggerAllAgents() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const response = await api.post<{ success: boolean; data: { runs: Array<{ agentId: string; runId: string }> } }>(
        '/automotive/marketing-hub/research/run-all'
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.agentRuns() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.researchStats() })
    },
  })
}

// ============================================
// Insights Hooks
// ============================================

interface InsightsListResponse {
  success: boolean
  data: { insights: Insight[]; total: number; limit?: number; offset?: number }
}

interface InsightDetailResponse {
  success: boolean
  data: { insight: Insight }
}

interface InsightStatsResponse {
  success: boolean
  data: { stats: InsightStats }
}

export function useInsights(params?: InsightFilter) {
  return useQuery({
    queryKey: marketingHubKeys.insightsList(params),
    queryFn: async () => {
      const response = await api.get<InsightsListResponse>('/automotive/marketing-hub/insights', { params })
      const data = response.data.data
      return { insights: data.insights || [], meta: { total: data.total || 0 } }
    },
  })
}

export function useInsight(id: string) {
  return useQuery({
    queryKey: marketingHubKeys.insightDetail(id),
    queryFn: async () => {
      const response = await api.get<InsightDetailResponse>(`/automotive/marketing-hub/insights/${id}`)
      return response.data.data.insight
    },
    enabled: !!id,
  })
}

export function useInsightStats() {
  return useQuery({
    queryKey: marketingHubKeys.insightStats(),
    queryFn: async () => {
      const response = await api.get<InsightStatsResponse>('/automotive/marketing-hub/insights/stats')
      return response.data.data.stats
    },
  })
}

export function useReviewInsight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<InsightDetailResponse>(`/automotive/marketing-hub/insights/${id}/review`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightStats() })
    },
  })
}

export function useActionInsight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action?: Record<string, unknown> }) => {
      const response = await api.post<InsightDetailResponse>(`/automotive/marketing-hub/insights/${id}/action`, action)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightStats() })
    },
  })
}

export function useDismissInsight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const response = await api.post<InsightDetailResponse>(`/automotive/marketing-hub/insights/${id}/dismiss`, {
        reason,
      })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightStats() })
    },
  })
}

// ============================================
// Promotions Hooks
// ============================================

interface PromotionsListResponse {
  success: boolean
  data: Promotion[]
  meta: PaginationMeta
}

interface PromotionDetailResponse {
  success: boolean
  data: Promotion
}

export function usePromotions(params?: PromotionFilter) {
  return useQuery({
    queryKey: marketingHubKeys.promotionsList(params),
    queryFn: async () => {
      const response = await api.get<PromotionsListResponse>('/automotive/marketing-hub/promotions', { params })
      return { promotions: response.data.data, meta: response.data.meta }
    },
  })
}

export function usePromotion(id: string) {
  return useQuery({
    queryKey: marketingHubKeys.promotionDetail(id),
    queryFn: async () => {
      const response = await api.get<PromotionDetailResponse>(`/automotive/marketing-hub/promotions/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useCreatePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreatePromotionInput) => {
      const response = await api.post<PromotionDetailResponse>('/automotive/marketing-hub/promotions', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
    },
  })
}

export function useUpdatePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreatePromotionInput> }) => {
      const response = await api.put<PromotionDetailResponse>(`/automotive/marketing-hub/promotions/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionDetail(id) })
    },
  })
}

export function useDeletePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/marketing-hub/promotions/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
    },
  })
}

export function useSubmitPromotionForApproval() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<PromotionDetailResponse>(
        `/automotive/marketing-hub/promotions/${id}/submit-for-approval`
      )
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionDetail(id) })
    },
  })
}

export function useApprovePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<PromotionDetailResponse>(`/automotive/marketing-hub/promotions/${id}/approve`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionDetail(id) })
    },
  })
}

export function useRejectPromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api.post<PromotionDetailResponse>(`/automotive/marketing-hub/promotions/${id}/reject`, {
        reason,
      })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionDetail(id) })
    },
  })
}

export function useActivatePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<PromotionDetailResponse>(`/automotive/marketing-hub/promotions/${id}/activate`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionDetail(id) })
    },
  })
}

export function usePausePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<PromotionDetailResponse>(`/automotive/marketing-hub/promotions/${id}/pause`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionDetail(id) })
    },
  })
}

export function useResumePromotion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<PromotionDetailResponse>(`/automotive/marketing-hub/promotions/${id}/resume`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionsList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.promotionDetail(id) })
    },
  })
}

// ============================================
// Inquiries Hooks
// ============================================

// Inquiry endpoints return data directly (no success wrapper)
interface InquiriesListResponse {
  inquiries: Inquiry[]
  total: number
}

interface InquiryDetailResponse {
  inquiry: Inquiry
}

interface InquiryStatsResponse {
  stats: InquiryStats
}

interface ApprovalsListResponse {
  success: boolean
  data: ApprovalItem[]
  meta: PaginationMeta
}

interface ApprovalStatsResponse {
  success: boolean
  data: ApprovalStats
}

export function useInquiries(params?: InquiryFilter) {
  return useQuery({
    queryKey: marketingHubKeys.inquiriesList(params),
    queryFn: async () => {
      const response = await api.get<InquiriesListResponse>('/automotive/marketing-hub/inquiries', { params })
      return { inquiries: response.data.inquiries || [], meta: { total: response.data.total || 0 } }
    },
  })
}

export function useInquiry(id: string) {
  return useQuery({
    queryKey: marketingHubKeys.inquiryDetail(id),
    queryFn: async () => {
      const response = await api.get<InquiryDetailResponse>(`/automotive/marketing-hub/inquiries/${id}`)
      return response.data.inquiry || response.data
    },
    enabled: !!id,
  })
}

export function useInquiryStats() {
  return useQuery({
    queryKey: marketingHubKeys.inquiryStats(),
    queryFn: async () => {
      const response = await api.get<InquiryStatsResponse>('/automotive/marketing-hub/inquiries/stats')
      // Stats returned directly (no wrapper)
      return response.data.stats || response.data
    },
  })
}

export function useProcessInquiry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<InquiryDetailResponse>(`/automotive/marketing-hub/inquiries/${id}/process`)
      return response.data.inquiry || response.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiriesList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryStats() })
    },
  })
}

export function useAssignInquiry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, assigneeId }: { id: string; assigneeId: string }) => {
      const response = await api.post<InquiryDetailResponse>(`/automotive/marketing-hub/inquiries/${id}/assign`, {
        assigneeId,
      })
      return response.data.inquiry || response.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiriesList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryStats() })
    },
  })
}

export function useRespondToInquiry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      response: responseData,
    }: {
      id: string
      response: { subject: string; body: string; channel?: string }
    }) => {
      const response = await api.post<InquiryDetailResponse>(
        `/automotive/marketing-hub/inquiries/${id}/respond`,
        responseData
      )
      return response.data.inquiry || response.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiriesList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryStats() })
    },
  })
}

export function useConvertInquiry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      dealData,
    }: {
      id: string
      dealData?: { name?: string; pipelineId?: string; stageId?: string }
    }) => {
      const response = await api.post<InquiryDetailResponse>(
        `/automotive/marketing-hub/inquiries/${id}/convert`,
        dealData
      )
      return response.data.inquiry || response.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiriesList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryStats() })
    },
  })
}

export function useCloseInquiry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, resolution }: { id: string; resolution?: string }) => {
      const response = await api.post<InquiryDetailResponse>(`/automotive/marketing-hub/inquiries/${id}/close`, {
        resolution,
      })
      return response.data.inquiry || response.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiriesList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryStats() })
    },
  })
}

export function useMarkInquiryAsSpam() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<InquiryDetailResponse>(`/automotive/marketing-hub/inquiries/${id}/spam`)
      return response.data.inquiry || response.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiriesList() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryDetail(id) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiryStats() })
    },
  })
}

// Approvals
export function useInquiryApprovals(params?: { status?: string; limit?: number; offset?: number }) {
  return useQuery({
    queryKey: marketingHubKeys.approvals(),
    queryFn: async () => {
      const response = await api.get<ApprovalsListResponse>('/automotive/marketing-hub/inquiries/approvals', { params })
      return { approvals: response.data.data, meta: response.data.meta }
    },
  })
}

export function useApprovalStats() {
  return useQuery({
    queryKey: marketingHubKeys.approvalStats(),
    queryFn: async () => {
      const response = await api.get<ApprovalStatsResponse>('/automotive/marketing-hub/inquiries/approvals/stats')
      return response.data.data
    },
  })
}

export function useApproveResponse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (approvalId: string) => {
      await api.post(`/automotive/marketing-hub/inquiries/approvals/${approvalId}/approve`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.approvals() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.approvalStats() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.inquiriesList() })
    },
  })
}

export function useRejectResponse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ approvalId, reason }: { approvalId: string; reason?: string }) => {
      await api.post(`/automotive/marketing-hub/inquiries/approvals/${approvalId}/reject`, { reason })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.approvals() })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.approvalStats() })
    },
  })
}

// ============================================
// Analytics Hooks
// ============================================

interface CampaignMetricsResponse {
  success: boolean
  data: {
    metrics: CampaignAnalyticsMetrics
    timeSeries: Array<{ period: string } & Partial<CampaignAnalyticsMetrics>>
    breakdown?: Record<string, CampaignAnalyticsMetrics>
  }
}

interface InquiryMetricsResponse {
  success: boolean
  data: {
    metrics: InquiryAnalyticsMetrics
    timeSeries: Array<{ period: string } & Partial<InquiryAnalyticsMetrics>>
    breakdown?: Record<string, InquiryAnalyticsMetrics>
  }
}

interface InsightMetricsResponse {
  success: boolean
  data: InsightAnalyticsMetrics
}

interface AIUsageResponse {
  success: boolean
  data: AIUsageMetrics
}

interface FunnelResponse {
  success: boolean
  data: FunnelAnalysis
}

interface ROIResponse {
  success: boolean
  data: ROIMetrics
}

interface ChannelROIResponse {
  success: boolean
  data: ChannelROI[]
}

interface RepPerformanceResponse {
  success: boolean
  data: SalesRepPerformance[]
}

interface ExecutiveDashboardResponse {
  success: boolean
  data: ExecutiveDashboard
}

interface RecommendationsResponse {
  success: boolean
  data: Recommendation[]
}

export function useCampaignAnalytics(params?: {
  dateRange?: DateRange
  granularity?: Granularity
  dimensions?: Dimension[]
}) {
  return useQuery({
    queryKey: marketingHubKeys.campaignMetrics(params),
    queryFn: async () => {
      const response = await api.get<CampaignMetricsResponse>('/automotive/marketing-hub/analytics/campaigns/metrics', {
        params,
      })
      return response.data.data
    },
  })
}

export function useInquiryAnalytics(params?: {
  dateRange?: DateRange
  granularity?: Granularity
  dimensions?: Dimension[]
}) {
  return useQuery({
    queryKey: marketingHubKeys.inquiryMetrics(params),
    queryFn: async () => {
      const response = await api.get<InquiryMetricsResponse>('/automotive/marketing-hub/analytics/inquiries/metrics', {
        params,
      })
      return response.data.data
    },
  })
}

export function useInsightAnalytics(params?: { dateRange?: DateRange }) {
  return useQuery({
    queryKey: marketingHubKeys.insightMetrics(params),
    queryFn: async () => {
      const response = await api.get<InsightMetricsResponse>('/automotive/marketing-hub/analytics/insights/metrics', {
        params,
      })
      return response.data.data
    },
  })
}

export function useAIUsageAnalytics(params?: { dateRange?: DateRange }) {
  return useQuery({
    queryKey: marketingHubKeys.aiUsage(params),
    queryFn: async () => {
      const response = await api.get<AIUsageResponse>('/automotive/marketing-hub/analytics/ai-usage', { params })
      return response.data.data
    },
  })
}

export function useFunnelAnalysis(params?: { dateRange?: DateRange; source?: string }) {
  return useQuery({
    queryKey: marketingHubKeys.funnel(params),
    queryFn: async () => {
      const response = await api.get<FunnelResponse>('/automotive/marketing-hub/analytics/funnel', { params })
      return response.data.data
    },
  })
}

export function useROIMetrics(params?: { dateRange?: DateRange }) {
  return useQuery({
    queryKey: marketingHubKeys.roi(params),
    queryFn: async () => {
      const response = await api.get<ROIResponse>('/automotive/marketing-hub/analytics/roi', { params })
      return response.data.data
    },
  })
}

export function useChannelROI(params?: { dateRange?: DateRange }) {
  return useQuery({
    queryKey: marketingHubKeys.channelRoi(params),
    queryFn: async () => {
      const response = await api.get<ChannelROIResponse>('/automotive/marketing-hub/analytics/channel-roi', { params })
      return response.data.data
    },
  })
}

export function useRepPerformance(params?: { dateRange?: DateRange }) {
  return useQuery({
    queryKey: marketingHubKeys.repPerformance(params),
    queryFn: async () => {
      const response = await api.get<RepPerformanceResponse>('/automotive/marketing-hub/analytics/rep-performance', {
        params,
      })
      return response.data.data
    },
  })
}

export function useExecutiveDashboard(params?: { dateRange?: DateRange }) {
  return useQuery({
    queryKey: marketingHubKeys.executiveDashboard(params),
    queryFn: async () => {
      const response = await api.get<ExecutiveDashboardResponse>(
        '/automotive/marketing-hub/analytics/dashboard/executive',
        { params }
      )
      return response.data.data
    },
  })
}

export function useRecommendations() {
  return useQuery({
    queryKey: marketingHubKeys.recommendations(),
    queryFn: async () => {
      const response = await api.get<RecommendationsResponse>('/automotive/marketing-hub/analytics/recommendations')
      return response.data.data
    },
  })
}

// ============================================
// Reports Hooks
// ============================================

interface ReportTemplatesResponse {
  success: boolean
  data: ReportTemplate[]
}

interface GeneratedReportsResponse {
  success: boolean
  data: GeneratedReport[]
}

interface GeneratedReportResponse {
  success: boolean
  data: GeneratedReport
}

interface ReportSchedulesResponse {
  success: boolean
  data: ReportSchedule[]
}

interface ReportScheduleResponse {
  success: boolean
  data: ReportSchedule
}

export function useReportTemplates() {
  return useQuery({
    queryKey: marketingHubKeys.reportTemplates(),
    queryFn: async () => {
      const response = await api.get<ReportTemplatesResponse>('/automotive/marketing-hub/analytics/reports/templates')
      return response.data.data || response.data || []
    },
  })
}

export function useGeneratedReports() {
  return useQuery({
    queryKey: marketingHubKeys.generatedReports(),
    queryFn: async () => {
      const response = await api.get<GeneratedReportsResponse>('/automotive/marketing-hub/analytics/reports')
      return response.data.data || response.data || []
    },
  })
}

export function useGeneratedReport(id: string) {
  return useQuery({
    queryKey: marketingHubKeys.reportDetail(id),
    queryFn: async () => {
      const response = await api.get<GeneratedReportResponse>(`/automotive/marketing-hub/analytics/reports/${id}`)
      return response.data.data || response.data
    },
    enabled: !!id,
    refetchInterval: (query) => {
      // Poll while report is processing
      const status = query.state.data?.status
      return status === 'pending' || status === 'processing' ? 2000 : false
    },
  })
}

export function useGenerateReport() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      templateId,
      params,
    }: {
      templateId: string
      params?: { dateRange?: DateRange; branchId?: string }
    }) => {
      const response = await api.post<GeneratedReportResponse>('/automotive/marketing-hub/analytics/reports/generate', {
        templateId,
        ...params,
      })
      return response.data.data || response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.generatedReports() })
    },
  })
}

export function useReportSchedules() {
  return useQuery({
    queryKey: marketingHubKeys.reportSchedules(),
    queryFn: async () => {
      const response = await api.get<ReportSchedulesResponse>('/automotive/marketing-hub/analytics/schedules')
      return response.data.data || response.data || []
    },
  })
}

export function useCreateReportSchedule() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateScheduleInput) => {
      const response = await api.post<ReportScheduleResponse>('/automotive/marketing-hub/analytics/schedules', data)
      return response.data.data || response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.reportSchedules() })
    },
  })
}

export function useUpdateReportSchedule() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreateScheduleInput> & { isActive?: boolean } }) => {
      const response = await api.patch<ReportScheduleResponse>(
        `/automotive/marketing-hub/analytics/schedules/${id}`,
        data
      )
      return response.data.data || response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.reportSchedules() })
    },
  })
}

export function useDeleteReportSchedule() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/marketing-hub/analytics/schedules/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.reportSchedules() })
    },
  })
}

// ============================================
// Market Intelligence Hooks
// ============================================

interface VehicleComparisonResponse {
  success: boolean
  data: { comparison: VehicleMarketComparison | null; message?: string }
}

interface VehicleComparisonHistoryResponse {
  success: boolean
  data: { history: VehicleMarketComparison[]; count: number }
}

interface MarketStatsResponse {
  success: boolean
  data: { stats: MarketStats }
}

/**
 * Get the latest market comparison for a vehicle
 */
export function useVehicleMarketComparison(vehicleId: string) {
  return useQuery({
    queryKey: marketingHubKeys.vehicleComparison(vehicleId),
    queryFn: async () => {
      const response = await api.get<VehicleComparisonResponse>(
        `/automotive/marketing-hub/research/market/vehicles/${vehicleId}/comparison`
      )
      return response.data.data
    },
    enabled: !!vehicleId,
  })
}

/**
 * Get market comparison history for a vehicle
 */
export function useVehicleComparisonHistory(vehicleId: string, limit?: number) {
  return useQuery({
    queryKey: marketingHubKeys.vehicleComparisonHistory(vehicleId),
    queryFn: async () => {
      const response = await api.get<VehicleComparisonHistoryResponse>(
        `/automotive/marketing-hub/research/market/vehicles/${vehicleId}/comparison/history`,
        { params: { limit } }
      )
      return response.data.data
    },
    enabled: !!vehicleId,
  })
}

/**
 * Trigger a market scan for a specific vehicle
 */
export function useScanVehicleMarket() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (vehicleId: string) => {
      const response = await api.post<VehicleComparisonResponse>(
        `/automotive/marketing-hub/research/market/vehicles/${vehicleId}/scan`
      )
      return response.data.data
    },
    onSuccess: (_, vehicleId) => {
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.vehicleComparison(vehicleId) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.vehicleComparisonHistory(vehicleId) })
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.marketStats() })
      // Also invalidate insights as a new competitive_insight may have been generated
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightsList() })
    },
  })
}

/**
 * Get market intelligence statistics
 */
export function useMarketStats() {
  return useQuery({
    queryKey: marketingHubKeys.marketStats(),
    queryFn: async () => {
      const response = await api.get<MarketStatsResponse>('/automotive/marketing-hub/research/market/stats')
      return response.data.data.stats
    },
  })
}

// ============================================
// Marketing Workflow Hooks
// ============================================

import type {
  MarketingWorkflow,
  MarketingWorkflowExecution,
  CreateWorkflowInput,
  UpdateWorkflowInput,
  WorkflowListParams,
  ExecutionListParams,
} from '@/types/marketing-hub'

// Add workflow query keys to marketingHubKeys
export const workflowKeys = {
  all: ['marketing-hub', 'workflows'] as const,
  lists: () => [...workflowKeys.all, 'list'] as const,
  list: (params?: WorkflowListParams) => [...workflowKeys.lists(), params] as const,
  details: () => [...workflowKeys.all, 'detail'] as const,
  detail: (id: string) => [...workflowKeys.details(), id] as const,
  executions: () => [...workflowKeys.all, 'executions'] as const,
  executionList: (params?: ExecutionListParams) => [...workflowKeys.executions(), 'list', params] as const,
  executionDetail: (id: string) => [...workflowKeys.executions(), 'detail', id] as const,
}

interface WorkflowListResponse {
  success: boolean
  data: {
    workflows: MarketingWorkflow[]
    total: number
    pages: number
    page: number
    limit: number
  }
}

interface WorkflowDetailResponse {
  success: boolean
  data: { workflow: MarketingWorkflow }
}

interface ExecutionListResponse {
  success: boolean
  data: {
    executions: MarketingWorkflowExecution[]
    total: number
    pages: number
    page: number
    limit: number
  }
}

interface ExecutionDetailResponse {
  success: boolean
  data: { execution: MarketingWorkflowExecution }
}

/**
 * List marketing workflows with filtering and pagination
 */
export function useMarketingWorkflows(params?: WorkflowListParams) {
  return useQuery({
    queryKey: workflowKeys.list(params),
    queryFn: async () => {
      const response = await api.get<WorkflowListResponse>('/automotive/marketing-hub/workflows', { params })
      return {
        workflows: response.data.data.workflows,
        total: response.data.data.total,
        pages: response.data.data.pages,
        page: response.data.data.page,
        limit: response.data.data.limit,
      }
    },
  })
}

/**
 * Get a single marketing workflow by ID
 */
export function useMarketingWorkflow(id: string) {
  return useQuery({
    queryKey: workflowKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<WorkflowDetailResponse>(`/automotive/marketing-hub/workflows/${id}`)
      return response.data.data.workflow
    },
    enabled: !!id,
  })
}

/**
 * Create a new marketing workflow
 */
export function useCreateMarketingWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateWorkflowInput) => {
      const response = await api.post<WorkflowDetailResponse>('/automotive/marketing-hub/workflows', data)
      return response.data.data.workflow
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
    },
  })
}

/**
 * Update a marketing workflow
 */
export function useUpdateMarketingWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateWorkflowInput }) => {
      const response = await api.patch<WorkflowDetailResponse>(`/automotive/marketing-hub/workflows/${id}`, data)
      return response.data.data.workflow
    },
    onSuccess: (workflow) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(workflow.id) })
    },
  })
}

/**
 * Delete (archive) a marketing workflow
 */
export function useDeleteMarketingWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/marketing-hub/workflows/${id}`)
      return id
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(id) })
    },
  })
}

/**
 * Activate a marketing workflow
 */
export function useActivateMarketingWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<WorkflowDetailResponse>(`/automotive/marketing-hub/workflows/${id}/activate`)
      return response.data.data.workflow
    },
    onSuccess: (workflow) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(workflow.id) })
    },
  })
}

/**
 * Pause a marketing workflow
 */
export function usePauseMarketingWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<WorkflowDetailResponse>(`/automotive/marketing-hub/workflows/${id}/pause`)
      return response.data.data.workflow
    },
    onSuccess: (workflow) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(workflow.id) })
    },
  })
}

/**
 * Duplicate a marketing workflow
 */
export function useDuplicateMarketingWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name?: string }) => {
      const response = await api.post<WorkflowDetailResponse>(`/automotive/marketing-hub/workflows/${id}/duplicate`, {
        name,
      })
      return response.data.data.workflow
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
    },
  })
}

/**
 * Create a workflow from an insight's suggested action
 */
export function useCreateWorkflowFromInsight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (insightId: string) => {
      const response = await api.post<WorkflowDetailResponse>(
        `/automotive/marketing-hub/workflows/from-insight/${insightId}`
      )
      return response.data.data.workflow
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
      // Also invalidate insights as the insight status changes to actioned
      queryClient.invalidateQueries({ queryKey: marketingHubKeys.insightsList() })
    },
  })
}

/**
 * Execute a marketing workflow manually
 */
export function useExecuteMarketingWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      triggerData,
      dryRun,
    }: {
      id: string
      triggerData?: Record<string, unknown>
      dryRun?: boolean
    }) => {
      const response = await api.post(`/automotive/marketing-hub/workflows/${id}/execute`, { triggerData, dryRun })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: workflowKeys.executionList() })
    },
  })
}

/**
 * List workflow executions with filtering
 */
export function useWorkflowExecutions(params?: ExecutionListParams) {
  return useQuery({
    queryKey: workflowKeys.executionList(params),
    queryFn: async () => {
      const response = await api.get<ExecutionListResponse>('/automotive/marketing-hub/workflows/executions', {
        params,
      })
      return {
        executions: response.data.data.executions,
        total: response.data.data.total,
        pages: response.data.data.pages,
        page: response.data.data.page,
        limit: response.data.data.limit,
      }
    },
  })
}

/**
 * Get a single workflow execution by ID
 */
export function useWorkflowExecution(id: string) {
  return useQuery({
    queryKey: workflowKeys.executionDetail(id),
    queryFn: async () => {
      const response = await api.get<ExecutionDetailResponse>(`/automotive/marketing-hub/workflows/executions/${id}`)
      return response.data.data.execution
    },
    enabled: !!id,
  })
}
