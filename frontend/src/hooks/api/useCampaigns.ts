import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { Campaign, CampaignStats } from '@/types/campaign'

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'completed' | 'paused' | 'failed'

export type CampaignType =
  | 'service_reminder'
  | 'inventory_alert'
  | 'promotional'
  | 'lease_maturity'
  | 'deal_followup'
  | 'recall_notification'
  | 'seasonal'

export type CampaignChannel = 'email' | 'facebook' | 'instagram'

export interface CampaignSegmentation {
  vehicleMake?: string[]
  vehicleModel?: string[]
  vehicleYearMin?: number
  vehicleYearMax?: number
  mileageMin?: number
  mileageMax?: number
  lifecycleStage?: string[]
  tags?: string[]
  branchIds?: string[]
  purchaseDateAfter?: string
  purchaseDateBefore?: string
  lastServiceDaysAgo?: number
}

export interface SocialContentData {
  caption: string
  imageUrl?: string
  linkUrl?: string
  accountId: string
}

export interface CreateCampaignData {
  name: string
  description?: string
  templateId?: string
  type: CampaignType
  channels: CampaignChannel[]
  metadata?: Record<string, unknown>
  segmentation?: CampaignSegmentation
  branchId?: string
  departmentId?: string
  scheduledFor?: Date | string
  // Social-specific fields
  socialContent?: {
    facebook?: SocialContentData
    instagram?: SocialContentData
  }
}

export interface UpdateCampaignData {
  name?: string
  description?: string
  templateId?: string
  segmentation?: CampaignSegmentation
  scheduledFor?: Date
  status?: CampaignStatus
}

export interface CampaignListParams {
  page?: number
  limit?: number
  search?: string
  status?: CampaignStatus
  type?: CampaignType
  branchId?: string
  departmentId?: string
}

export const campaignKeys = {
  all: ['campaigns'] as const,
  lists: () => [...campaignKeys.all, 'list'] as const,
  list: (params: CampaignListParams) => [...campaignKeys.lists(), params] as const,
  details: () => [...campaignKeys.all, 'detail'] as const,
  detail: (id: string) => [...campaignKeys.details(), id] as const,
  stats: (id: string) => [...campaignKeys.all, 'stats', id] as const,
  progress: (id: string) => [...campaignKeys.all, 'progress', id] as const,
  previewRecipients: (segmentation: CampaignSegmentation | undefined) =>
    [...campaignKeys.all, 'preview-recipients', segmentation] as const,
}

interface CampaignsListResponse {
  success: boolean
  data: Campaign[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface CampaignDetailResponse {
  success: boolean
  data: Campaign
}

interface CampaignStatsResponse {
  success: boolean
  data: CampaignStats
}

export interface CampaignProgress {
  status: string
  totalBatches: number
  completedBatches: number
  batchProgress: number
  sentCount: number
  totalRecipients: number
  emailProgress: number
}

interface CampaignProgressResponse {
  success: boolean
  data: CampaignProgress
}

async function fetchCampaigns(params?: CampaignListParams) {
  const response = await api.get<CampaignsListResponse>('/campaigns', { params })
  return {
    campaigns: response.data.data,
    meta: response.data.meta,
  }
}

export function useCampaigns(params?: CampaignListParams) {
  return useQuery({
    queryKey: campaignKeys.list(params || {}),
    queryFn: () => fetchCampaigns(params),
  })
}

export async function prefetchCampaigns(queryClient: QueryClient, params?: CampaignListParams): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: campaignKeys.list(params || {}),
    queryFn: () => fetchCampaigns(params),
  })
}

export function useCampaign(id: string, options?: { refetchInterval?: number | false }) {
  return useQuery({
    queryKey: campaignKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<CampaignDetailResponse>(`/campaigns/${id}`)
      return response.data.data
    },
    enabled: !!id,
    refetchInterval: options?.refetchInterval,
    refetchIntervalInBackground: false,
  })
}

export function useCampaignStats(id: string) {
  return useQuery({
    queryKey: campaignKeys.stats(id),
    queryFn: async () => {
      const response = await api.get<CampaignStatsResponse>(`/campaigns/${id}/stats`)
      return response.data.data
    },
    enabled: !!id,
  })
}

/**
 * Hook for getting real-time campaign progress
 *
 * Automatically polls every 2 seconds when the campaign is sending.
 * Stops polling when campaign completes, fails, or is paused.
 */
export function useCampaignProgress(id: string, status?: string) {
  const isSending = status === 'sending'

  return useQuery({
    queryKey: campaignKeys.progress(id),
    queryFn: async () => {
      const response = await api.get<CampaignProgressResponse>(`/campaigns/${id}/progress`)
      return response.data.data
    },
    enabled: !!id && isSending,
    refetchInterval: isSending ? 2000 : false, // Poll every 2 seconds while sending
    refetchIntervalInBackground: false, // Don't poll when tab is not focused
  })
}

export function useCreateCampaign() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateCampaignData) => {
      // Convert Date to ISO string for backend
      const payload = {
        ...data,
        scheduledFor: data.scheduledFor instanceof Date ? data.scheduledFor.toISOString() : data.scheduledFor,
      }
      const response = await api.post<CampaignDetailResponse>('/campaigns', payload)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() })
    },
  })
}

export function useUpdateCampaign() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateCampaignData }) => {
      const response = await api.put<CampaignDetailResponse>(`/campaigns/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() })
      queryClient.invalidateQueries({ queryKey: campaignKeys.detail(id) })
    },
  })
}

export function useDeleteCampaign() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/campaigns/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() })
    },
  })
}

export function useExecuteCampaign() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<CampaignDetailResponse>(`/campaigns/${id}/execute`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() })
      queryClient.invalidateQueries({ queryKey: campaignKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: campaignKeys.stats(id) })
    },
  })
}

export function usePauseCampaign() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<CampaignDetailResponse>(`/campaigns/${id}/pause`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() })
      queryClient.invalidateQueries({ queryKey: campaignKeys.detail(id) })
    },
  })
}

export function useResumeCampaign() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<CampaignDetailResponse>(`/campaigns/${id}/resume`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() })
      queryClient.invalidateQueries({ queryKey: campaignKeys.detail(id) })
    },
  })
}

interface PreviewRecipientsResponse {
  success: boolean
  data: {
    count: number
    sample: Array<{
      id: string
      email: string
      firstName: string
      lastName: string
    }>
  }
}

interface PreviewRecipientsParams {
  segmentation?: CampaignSegmentation
  branchId?: string
  departmentId?: string
}

export function usePreviewRecipients(params: PreviewRecipientsParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: campaignKeys.previewRecipients(params.segmentation),
    queryFn: async () => {
      const response = await api.post<PreviewRecipientsResponse>('/campaigns/preview-recipients', params)
      return response.data.data
    },
    enabled: options?.enabled ?? true,
    staleTime: 30000, // Cache for 30 seconds to avoid excessive API calls
  })
}
