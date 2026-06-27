/**
 * AI Generation Hooks
 * React Query hooks for AI generation features
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

// =====================================================
// TYPES
// =====================================================

export interface GenerateImagesRequest {
  prompt: string
  negativePrompt?: string
  width?: number
  height?: number
  aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4'
  numberOfImages?: number
  style?: string
  seed?: number
  brandId?: string
}

export interface GeneratedImage {
  url: string
  width: number
  height: number
  seed?: number
}

export interface ImageGenerationResult {
  images: GeneratedImage[]
  promptUsed: string
  model: string
  provider: string
  cost: number
  brandScore?: number
  generationId: string
}

export interface GenerateCopyRequest {
  prompt: string
  context?: string
  format?: 'plain' | 'html' | 'markdown'
  length?: 'short' | 'medium' | 'long'
  tone?: string[]
  variations?: number
  maxTokens?: number
  temperature?: number
  brandId?: string
}

export interface CopyVariation {
  content: string
  format: string
}

export interface CopyGenerationResult {
  variations: CopyVariation[]
  promptUsed: string
  model: string
  provider: string
  tokensUsed: number
  cost: number
  brandScore?: number
  generationId: string
}

export interface GenerateSubjectLinesRequest {
  context: string
  brandId?: string
  count?: number
}

export interface GenerateVehicleDescriptionRequest {
  vehicleData: {
    make: string
    model: string
    year: number
    trim?: string
    color?: string
    price?: number
    mileage?: number
    features?: string[]
  }
  brandId?: string
  length?: 'short' | 'medium' | 'long'
}

export interface VehicleSpotlightRequest {
  vehicleId: string
  brandId: string
  requestedOutputs: ('hero_image' | 'feature_callout' | 'social_post' | 'email_banner' | 'listing_description')[]
  backgroundStyle?: string
  toneStyle?: string
  vehicleData: {
    make: string
    model: string
    year: number
    trim?: string
    color?: string
    price?: number
    mileage?: number
    features?: string[]
    images?: string[]
  }
}

export interface SpotlightAsset {
  type: string
  content?: string
  imageUrl?: string
  generationId: string
  brandScore?: number
}

export interface VehicleSpotlightResult {
  assets: SpotlightAsset[]
  totalCost: number
  brandScore: number
}

export interface BrandComplianceRequest {
  content: string
  brandId: string
}

export interface BrandComplianceResult {
  score: number
  passed: boolean
  issues: Array<{
    type: 'color' | 'tone' | 'terminology' | 'style'
    description: string
    severity: 'low' | 'medium' | 'high'
    suggestion?: string
  }>
  suggestions: string[]
}

export interface LogoAnalysisResult {
  dominantColors: string[]
  suggestedColors: {
    primary: string
    secondary?: string
    accent?: string
    background?: string
    text?: string
  }
  detectedText?: string
  style?: string
}

export interface GenerationHistoryItem {
  id: string
  type: string
  provider: string
  prompt: string
  status: string
  brandScore: number | null
  cost: number | null
  createdAt: string
}

export interface GeneratedAsset {
  id: string
  type: string
  content: string | null
  fileUrl: string | null
  metadata: Record<string, unknown> | null
  savedToLibrary: boolean
  createdAt: string
}

export interface UsageStats {
  currentPeriod: {
    imageGenerations: number
    copyGenerations: number
    agentMessages: number
    imageCost: number
    copyCost: number
    agentCost: number
    totalCost: number
  }
  allTime: {
    totalGenerations: number
    totalCost: number
  }
}

// =====================================================
// QUERY KEYS
// =====================================================

export const aiKeys = {
  all: ['ai'] as const,
  generations: () => [...aiKeys.all, 'generations'] as const,
  generationsList: (filters?: { type?: string; brandId?: string }) =>
    [...aiKeys.generations(), 'list', filters] as const,
  assets: () => [...aiKeys.all, 'assets'] as const,
  assetsList: (filters?: { type?: string; brandId?: string; savedToLibrary?: boolean }) =>
    [...aiKeys.assets(), 'list', filters] as const,
  usage: () => [...aiKeys.all, 'usage'] as const,
}

// =====================================================
// MUTATIONS
// =====================================================

export function useGenerateImages() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (request: GenerateImagesRequest): Promise<ImageGenerationResult> => {
      const response = await api.post('/ai/generate/images', request)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: aiKeys.generations() })
      queryClient.invalidateQueries({ queryKey: aiKeys.assets() })
      queryClient.invalidateQueries({ queryKey: aiKeys.usage() })
    },
  })
}

export function useGenerateCopy() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (request: GenerateCopyRequest): Promise<CopyGenerationResult> => {
      const response = await api.post('/ai/generate/copy', request)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: aiKeys.generations() })
      queryClient.invalidateQueries({ queryKey: aiKeys.assets() })
      queryClient.invalidateQueries({ queryKey: aiKeys.usage() })
    },
  })
}

export function useGenerateSubjectLines() {
  return useMutation({
    mutationFn: async (request: GenerateSubjectLinesRequest): Promise<{ subjectLines: string[] }> => {
      const response = await api.post('/ai/generate/subject-lines', request)
      return response.data
    },
  })
}

export function useGenerateVehicleDescription() {
  return useMutation({
    mutationFn: async (request: GenerateVehicleDescriptionRequest): Promise<{ description: string }> => {
      const response = await api.post('/ai/generate/vehicle-description', request)
      return response.data
    },
  })
}

export function useGenerateVehicleSpotlight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (request: VehicleSpotlightRequest): Promise<VehicleSpotlightResult> => {
      const response = await api.post('/ai/spotlight', request)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: aiKeys.generations() })
      queryClient.invalidateQueries({ queryKey: aiKeys.assets() })
      queryClient.invalidateQueries({ queryKey: aiKeys.usage() })
    },
  })
}

export function useCheckBrandCompliance() {
  return useMutation({
    mutationFn: async (request: BrandComplianceRequest): Promise<BrandComplianceResult> => {
      const response = await api.post('/ai/compliance/check', request)
      return response.data
    },
  })
}

export function useAIAnalyzeLogo() {
  return useMutation({
    mutationFn: async (logoUrl: string): Promise<LogoAnalysisResult> => {
      const response = await api.post('/ai/analyze/logo', { logoUrl })
      return response.data
    },
  })
}

// =====================================================
// QUERIES
// =====================================================

export function useGenerationHistory(filters?: { type?: string; brandId?: string; limit?: number; offset?: number }) {
  return useQuery({
    queryKey: aiKeys.generationsList(filters),
    queryFn: async (): Promise<{ generations: GenerationHistoryItem[]; total: number }> => {
      const params = new URLSearchParams()
      if (filters?.type) params.append('type', filters.type)
      if (filters?.brandId) params.append('brandId', filters.brandId)
      if (filters?.limit) params.append('limit', String(filters.limit))
      if (filters?.offset) params.append('offset', String(filters.offset))

      const response = await api.get(`/ai/generations?${params.toString()}`)
      return response.data
    },
  })
}

export function useGeneratedAssets(filters?: {
  type?: string
  brandId?: string
  savedToLibrary?: boolean
  limit?: number
  offset?: number
}) {
  return useQuery({
    queryKey: aiKeys.assetsList(filters),
    queryFn: async (): Promise<{ assets: GeneratedAsset[]; total: number }> => {
      const params = new URLSearchParams()
      if (filters?.type) params.append('type', filters.type)
      if (filters?.brandId) params.append('brandId', filters.brandId)
      if (filters?.savedToLibrary !== undefined) params.append('savedToLibrary', String(filters.savedToLibrary))
      if (filters?.limit) params.append('limit', String(filters.limit))
      if (filters?.offset) params.append('offset', String(filters.offset))

      const response = await api.get(`/ai/assets?${params.toString()}`)
      return response.data
    },
  })
}

export function useAIUsageStats(periodStart?: Date) {
  return useQuery({
    queryKey: aiKeys.usage(),
    queryFn: async (): Promise<UsageStats> => {
      const params = new URLSearchParams()
      if (periodStart) params.append('periodStart', periodStart.toISOString())

      const response = await api.get(`/ai/usage?${params.toString()}`)
      return response.data
    },
  })
}
