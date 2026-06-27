/**
 * Campaign Intelligence Hooks
 * React Query hooks for campaign intelligence and optimization features
 */

import { useQuery, useMutation } from '@tanstack/react-query'
import api from '@/lib/api'

// =====================================================
// TYPES
// =====================================================

export interface OptimalSendTime {
  day: string
  time: string
  score: number
  reason: string
}

export interface SuggestedSegment {
  name: string
  description: string
  estimatedSize: number
  engagementScore: number
}

export interface PredictPerformanceRequest {
  campaignType?: string
  segmentation?: Record<string, unknown>
  sendTime?: {
    day: string
    time: string
  }
  subjectLine?: string
}

export interface PerformancePrediction {
  expectedOpenRate: number
  expectedClickRate: number
  expectedConversionRate: number
  confidence: number
  recommendations: string[]
}

interface OptimalSendTimesResponse {
  success: boolean
  data: OptimalSendTime[]
}

interface SuggestedSegmentsResponse {
  success: boolean
  data: SuggestedSegment[]
}

interface PerformancePredictionResponse {
  success: boolean
  data: PerformancePrediction
}

// =====================================================
// QUERY KEYS
// =====================================================

export const campaignIntelKeys = {
  all: ['campaign-intelligence'] as const,
  sendTimes: (campaignType?: string) => [...campaignIntelKeys.all, 'send-times', campaignType] as const,
  segments: (campaignType?: string) => [...campaignIntelKeys.all, 'segments', campaignType] as const,
}

// =====================================================
// QUERIES
// =====================================================

/**
 * Fetch optimal send times for a campaign type
 */
export function useOptimalSendTimes(campaignType?: string) {
  return useQuery({
    queryKey: campaignIntelKeys.sendTimes(campaignType),
    queryFn: async (): Promise<OptimalSendTime[]> => {
      const params = new URLSearchParams()
      if (campaignType) {
        params.append('campaignType', campaignType)
      }

      const response = await api.get<OptimalSendTimesResponse>(
        `/campaigns/intelligence/send-times?${params.toString()}`
      )
      return response.data.data
    },
  })
}

/**
 * Fetch suggested audience segments for a campaign type
 */
export function useSuggestedSegments(campaignType?: string) {
  return useQuery({
    queryKey: campaignIntelKeys.segments(campaignType),
    queryFn: async (): Promise<SuggestedSegment[]> => {
      const params = new URLSearchParams()
      if (campaignType) {
        params.append('campaignType', campaignType)
      }

      const response = await api.get<SuggestedSegmentsResponse>(`/campaigns/intelligence/segments?${params.toString()}`)
      return response.data.data
    },
  })
}

// =====================================================
// MUTATIONS
// =====================================================

/**
 * Predict campaign performance based on configuration
 */
export function usePredictPerformance() {
  return useMutation({
    mutationFn: async (params: PredictPerformanceRequest): Promise<PerformancePrediction> => {
      const response = await api.post<PerformancePredictionResponse>('/campaigns/intelligence/predict', params)
      return response.data.data
    },
  })
}
