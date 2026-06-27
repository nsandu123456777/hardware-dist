/**
 * Brand Hub API Hooks
 * React Query hooks for brand identity and asset management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  BrandIdentity,
  BrandAsset,
  CreateBrandIdentityInput,
  UpdateBrandIdentityInput,
  CreateBrandAssetInput,
  UpdateBrandAssetInput,
  BrandIdentityListParams,
  BrandAssetListParams,
  SaveAIImageToBrandHubInput,
} from '@/types/brand'

// =====================================================
// QUERY KEYS
// =====================================================

export const brandKeys = {
  all: ['brands'] as const,
  identities: () => [...brandKeys.all, 'identities'] as const,
  identityList: (params: BrandIdentityListParams) => [...brandKeys.identities(), 'list', params] as const,
  identity: (id: string) => [...brandKeys.identities(), 'detail', id] as const,
  defaultIdentity: () => [...brandKeys.identities(), 'default'] as const,
  assets: () => [...brandKeys.all, 'assets'] as const,
  assetList: (params: BrandAssetListParams) => [...brandKeys.assets(), 'list', params] as const,
  asset: (id: string) => [...brandKeys.assets(), 'detail', id] as const,
  assetCategories: () => [...brandKeys.assets(), 'categories'] as const,
}

// =====================================================
// RESPONSE TYPES
// =====================================================

interface ListResponse<T> {
  success: boolean
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface DetailResponse<T> {
  success: boolean
  data: T
}

// =====================================================
// BRAND IDENTITY HOOKS
// =====================================================

export function useBrandIdentities(params?: BrandIdentityListParams) {
  return useQuery({
    queryKey: brandKeys.identityList(params || {}),
    queryFn: async () => {
      const response = await api.get<ListResponse<BrandIdentity>>('/brands/identities', { params })
      return {
        brands: response.data.data,
        meta: response.data.meta,
      }
    },
  })
}

export function useBrandIdentity(id: string) {
  return useQuery({
    queryKey: brandKeys.identity(id),
    queryFn: async () => {
      const response = await api.get<DetailResponse<BrandIdentity>>(`/brands/identities/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useDefaultBrandIdentity() {
  return useQuery({
    queryKey: brandKeys.defaultIdentity(),
    queryFn: async () => {
      const response = await api.get<DetailResponse<BrandIdentity | null>>('/brands/identities/default')
      return response.data.data
    },
  })
}

export function useCreateBrandIdentity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateBrandIdentityInput) => {
      const response = await api.post<DetailResponse<BrandIdentity>>('/brands/identities', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandKeys.identities() })
    },
  })
}

export function useUpdateBrandIdentity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBrandIdentityInput }) => {
      const response = await api.patch<DetailResponse<BrandIdentity>>(`/brands/identities/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: brandKeys.identities() })
      queryClient.invalidateQueries({ queryKey: brandKeys.identity(id) })
      queryClient.invalidateQueries({ queryKey: brandKeys.defaultIdentity() })
    },
  })
}

export function useDeleteBrandIdentity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/brands/identities/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandKeys.identities() })
      queryClient.invalidateQueries({ queryKey: brandKeys.defaultIdentity() })
    },
  })
}

// =====================================================
// BRAND ASSET HOOKS
// =====================================================

export function useBrandAssets(params?: BrandAssetListParams) {
  return useQuery({
    queryKey: brandKeys.assetList(params || {}),
    queryFn: async () => {
      const response = await api.get<ListResponse<BrandAsset>>('/brands/assets', { params })
      return {
        assets: response.data.data,
        meta: response.data.meta,
      }
    },
  })
}

export function useBrandAsset(id: string) {
  return useQuery({
    queryKey: brandKeys.asset(id),
    queryFn: async () => {
      const response = await api.get<DetailResponse<BrandAsset>>(`/brands/assets/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useAssetCategories() {
  return useQuery({
    queryKey: brandKeys.assetCategories(),
    queryFn: async () => {
      const response = await api.get<DetailResponse<string[]>>('/brands/assets/categories')
      return response.data.data
    },
  })
}

export function useCreateBrandAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateBrandAssetInput) => {
      const response = await api.post<DetailResponse<BrandAsset>>('/brands/assets', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandKeys.assets() })
    },
  })
}

export function useUpdateBrandAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBrandAssetInput }) => {
      const response = await api.patch<DetailResponse<BrandAsset>>(`/brands/assets/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: brandKeys.assets() })
      queryClient.invalidateQueries({ queryKey: brandKeys.asset(id) })
    },
  })
}

export function useDeleteBrandAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/brands/assets/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandKeys.assets() })
    },
  })
}

// =====================================================
// LOGO ANALYSIS HOOK
// =====================================================

export function useAnalyzeLogo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ brandId, logoAnalysis }: { brandId: string; logoAnalysis: Record<string, unknown> }) => {
      const response = await api.post<DetailResponse<BrandIdentity>>(`/brands/identities/${brandId}/analyze-logo`, {
        logoAnalysis,
      })
      return response.data.data
    },
    onSuccess: (_, { brandId }) => {
      queryClient.invalidateQueries({ queryKey: brandKeys.identity(brandId) })
    },
  })
}

// =====================================================
// SAVE AI IMAGE TO BRAND HUB
// =====================================================

export function useSaveAIImageToBrandHub() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: SaveAIImageToBrandHubInput) => {
      const response = await api.post<DetailResponse<BrandAsset>>('/brands/assets/save-ai-image', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandKeys.assets() })
    },
  })
}
