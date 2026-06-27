/**
 * Marketing Analytics API Hooks
 * Hooks for fetching marketing hub analytics data
 */

import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

// ==========================================
// Types
// ==========================================

export interface DateRange {
  start: string
  end: string
}

export interface FunnelStageData {
  stage: string
  label: string
  count: number
  conversionRate: number
  dropoff: number
}

export interface FunnelAnalysis {
  stages: FunnelStageData[]
  overallConversionRate: number
  totalDropoff: number
  bottleneckStage: string | null
}

export interface CostBreakdown {
  aiCosts: number
  emailCosts: number
  campaignCosts: number
  totalCosts: number
}

export interface RevenueBreakdown {
  dealsFromMarketing: number
  totalDealValue: number
  averageDealValue: number
}

export interface ROIMetrics {
  costs: CostBreakdown
  revenue: RevenueBreakdown
  roi: number
  roiPercentage: number
  costPerLead: number
  costPerDeal: number
  revenuePerLead: number
  leadCount: number
  dealCount: number
}

export interface ChannelROI {
  channel: string
  leads: number
  deals: number
  revenue: number
  cost: number
  roi: number
  roiPercentage: number
  costPerLead: number
  costPerDeal: number
}

export interface CampaignMetrics {
  campaigns: number
  sent: number
  delivered: number
  opened: number
  clicked: number
  bounced: number
  unsubscribed: number
  deliveryRate: number
  openRate: number
  clickRate: number
  bounceRate: number
  unsubscribeRate: number
}

export interface InquiryMetrics {
  total: number
  responded: number
  converted: number
  spam: number
  pending: number
  avgResponseMinutes: number
  responseRate: number
  conversionRate: number
}

export interface InquiryBySource {
  source: string
  count: number
  converted: number
  conversionRate: number
  avgResponseMinutes: number
}

export interface ExecutiveDashboard {
  kpis: {
    totalInquiries: number
    inquiriesChange: number
    conversionRate: number
    conversionRateChange: number
    roiPercentage: number
    roiChange: number
    avgResponseMinutes: number
    responseTimeChange: number
    revenueFromMarketing: number
    revenueChange: number
    activeCampaigns: number
    campaignsChange: number
  }
  funnel: FunnelAnalysis
  topChannels: ChannelROI[]
  recentActivity: Array<{
    type: string
    title: string
    timestamp: string
    metadata?: Record<string, unknown>
  }>
}

// ==========================================
// Query Keys
// ==========================================

export const marketingAnalyticsKeys = {
  all: ['marketing-analytics'] as const,
  dashboard: (dateRange?: DateRange) => [...marketingAnalyticsKeys.all, 'dashboard', dateRange] as const,
  funnel: (dateRange?: DateRange) => [...marketingAnalyticsKeys.all, 'funnel', dateRange] as const,
  roi: (dateRange?: DateRange) => [...marketingAnalyticsKeys.all, 'roi', dateRange] as const,
  roiByChannel: (dateRange?: DateRange) => [...marketingAnalyticsKeys.all, 'roi-by-channel', dateRange] as const,
  campaigns: (dateRange?: DateRange) => [...marketingAnalyticsKeys.all, 'campaigns', dateRange] as const,
  inquiries: (dateRange?: DateRange) => [...marketingAnalyticsKeys.all, 'inquiries', dateRange] as const,
  inquiriesBySource: (dateRange?: DateRange) =>
    [...marketingAnalyticsKeys.all, 'inquiries-by-source', dateRange] as const,
}

// ==========================================
// Helper Functions
// ==========================================

function getDefaultDateRange(): DateRange {
  const end = new Date()
  const start = new Date()
  start.setDate(start.getDate() - 30)
  return {
    start: start.toISOString(),
    end: end.toISOString(),
  }
}

function buildQueryParams(dateRange?: DateRange): string {
  const range = dateRange || getDefaultDateRange()
  return `?start=${encodeURIComponent(range.start)}&end=${encodeURIComponent(range.end)}`
}

// ==========================================
// API Functions
// ==========================================

async function fetchExecutiveDashboard(dateRange?: DateRange): Promise<ExecutiveDashboard> {
  const params = buildQueryParams(dateRange)
  const response = await api.get(`/api/automotive/marketing-hub/analytics/dashboard${params}`)
  return response.data.data
}

async function fetchFunnelAnalysis(dateRange?: DateRange): Promise<FunnelAnalysis> {
  const params = buildQueryParams(dateRange)
  const response = await api.get(`/api/automotive/marketing-hub/analytics/funnel${params}`)
  return response.data.data
}

async function fetchROIMetrics(dateRange?: DateRange): Promise<ROIMetrics> {
  const params = buildQueryParams(dateRange)
  const response = await api.get(`/api/automotive/marketing-hub/analytics/roi${params}`)
  return response.data.data
}

async function fetchROIByChannel(dateRange?: DateRange): Promise<ChannelROI[]> {
  const params = buildQueryParams(dateRange)
  const response = await api.get(`/api/automotive/marketing-hub/analytics/roi/channels${params}`)
  return response.data.data
}

async function fetchCampaignMetrics(dateRange?: DateRange): Promise<CampaignMetrics> {
  const params = buildQueryParams(dateRange)
  const response = await api.get(`/api/automotive/marketing-hub/analytics/campaigns${params}`)
  return response.data.data
}

async function fetchInquiryMetrics(dateRange?: DateRange): Promise<InquiryMetrics> {
  const params = buildQueryParams(dateRange)
  const response = await api.get(`/api/automotive/marketing-hub/analytics/inquiries${params}`)
  return response.data.data
}

async function fetchInquiriesBySource(dateRange?: DateRange): Promise<InquiryBySource[]> {
  const params = buildQueryParams(dateRange)
  const response = await api.get(`/api/automotive/marketing-hub/analytics/inquiries/sources${params}`)
  return response.data.data
}

// ==========================================
// Hooks
// ==========================================

/**
 * Fetch executive dashboard with all key metrics
 */
export function useExecutiveDashboard(dateRange?: DateRange) {
  return useQuery({
    queryKey: marketingAnalyticsKeys.dashboard(dateRange),
    queryFn: () => fetchExecutiveDashboard(dateRange),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

/**
 * Fetch marketing funnel analysis
 */
export function useFunnelAnalysis(dateRange?: DateRange) {
  return useQuery({
    queryKey: marketingAnalyticsKeys.funnel(dateRange),
    queryFn: () => fetchFunnelAnalysis(dateRange),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch ROI metrics
 */
export function useROIMetrics(dateRange?: DateRange) {
  return useQuery({
    queryKey: marketingAnalyticsKeys.roi(dateRange),
    queryFn: () => fetchROIMetrics(dateRange),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch ROI by channel for attribution
 */
export function useROIByChannel(dateRange?: DateRange) {
  return useQuery({
    queryKey: marketingAnalyticsKeys.roiByChannel(dateRange),
    queryFn: () => fetchROIByChannel(dateRange),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch campaign performance metrics
 */
export function useCampaignMetrics(dateRange?: DateRange) {
  return useQuery({
    queryKey: marketingAnalyticsKeys.campaigns(dateRange),
    queryFn: () => fetchCampaignMetrics(dateRange),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch inquiry/lead metrics
 */
export function useInquiryMetrics(dateRange?: DateRange) {
  return useQuery({
    queryKey: marketingAnalyticsKeys.inquiries(dateRange),
    queryFn: () => fetchInquiryMetrics(dateRange),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch inquiries grouped by source
 */
export function useInquiriesBySource(dateRange?: DateRange) {
  return useQuery({
    queryKey: marketingAnalyticsKeys.inquiriesBySource(dateRange),
    queryFn: () => fetchInquiriesBySource(dateRange),
    staleTime: 5 * 60 * 1000,
  })
}
