/**
 * F&I (Finance & Insurance) API Hooks
 *
 * React Query hooks for F&I products, providers, categories, and deal attachments.
 * Follows codebase patterns from useVehicles.ts and useContacts.ts
 */

import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { PaginatedResponse, ApiResponse } from '@/types/api'
import type {
  FIProvider,
  CreateFIProviderData,
  UpdateFIProviderData,
  FIProviderListParams,
  FIProductCategory,
  CreateFIProductCategoryData,
  UpdateFIProductCategoryData,
  FIProductCategoryListParams,
  FIProduct,
  FIProductWithBranchPricing,
  CreateFIProductData,
  UpdateFIProductData,
  FIProductListParams,
  FIProductBranchOverride,
  CreateBranchOverrideData,
  UpdateBranchOverrideData,
  DealFIProduct,
  CreateDealFIProductData,
  DealFIProductListParams,
  FIMenuResponse,
  FIDashboardMetrics,
  FIDashboardParams,
  FIPerformanceMetrics,
  FIProductTypeMetrics,
  FIBranchPerformance,
  FIUserPerformance,
  FIDashboardData,
  FIReportQuery,
  // Claims V2 types
  FIClaimV2,
  FIClaimV2Document,
  FIClaimV2Summary,
  CreateFIClaimV2Data,
  UpdateFIClaimV2Data,
  ResolveFIClaimV2Data,
  MarkFIClaimV2PaidData,
  FIClaimV2ListParams,
  GenerateFIClaimLinkResponse,
  UploadFIClaimDocumentData,
  UploadFIClaimDocumentResponse,
  ConfirmFIClaimDocumentData,
  SendClaimFormData,
  SendClaimFormResponse,
} from '@/types/fi'

// ============================================================================
// Query Keys
// ============================================================================

export const fiKeys = {
  all: ['fi'] as const,
  // Providers
  providers: () => [...fiKeys.all, 'providers'] as const,
  providerList: (params: FIProviderListParams) => [...fiKeys.providers(), 'list', params] as const,
  provider: (id: string) => [...fiKeys.providers(), id] as const,
  // Categories
  categories: () => [...fiKeys.all, 'categories'] as const,
  categoryList: (params: FIProductCategoryListParams) => [...fiKeys.categories(), 'list', params] as const,
  category: (id: string) => [...fiKeys.categories(), id] as const,
  // Products
  products: () => [...fiKeys.all, 'products'] as const,
  productList: (params: FIProductListParams) => [...fiKeys.products(), 'list', params] as const,
  product: (id: string) => [...fiKeys.products(), id] as const,
  productBranchOverrides: (productId: string) => [...fiKeys.products(), productId, 'branch-overrides'] as const,
  productsForSale: (branchId: string) => [...fiKeys.products(), 'for-sale', branchId] as const,
  // Deal F&I Products
  dealProducts: () => [...fiKeys.all, 'deal-products'] as const,
  dealProductList: (params: DealFIProductListParams) => [...fiKeys.dealProducts(), 'list', params] as const,
  dealProduct: (id: string) => [...fiKeys.dealProducts(), id] as const,
  dealMenu: (dealId: string) => [...fiKeys.dealProducts(), 'menu', dealId] as const,
  // Claims V2 (standalone/flexible claims)
  claimsV2: () => [...fiKeys.all, 'claims-v2'] as const,
  claimV2List: (params: Record<string, unknown>) => [...fiKeys.claimsV2(), 'list', params] as const,
  claimV2: (id: string) => [...fiKeys.claimsV2(), id] as const,
  claimV2Documents: (claimId: string) => [...fiKeys.claimsV2(), claimId, 'documents'] as const,
  claimV2Summary: (params: Record<string, unknown>) => [...fiKeys.claimsV2(), 'summary', params] as const,
  // Dashboard/Reports
  dashboard: (params: FIDashboardParams) => [...fiKeys.all, 'dashboard', params] as const,
  dashboardData: (params: FIReportQuery) => [...fiKeys.all, 'dashboard-data', params] as const,
  performanceMetrics: (params: FIReportQuery) => [...fiKeys.all, 'performance', params] as const,
  productTypeMetrics: (params: FIReportQuery) => [...fiKeys.all, 'by-product-type', params] as const,
  branchPerformance: (params: FIReportQuery) => [...fiKeys.all, 'by-branch', params] as const,
  userPerformance: (params: FIReportQuery) => [...fiKeys.all, 'by-user', params] as const,
}

// ============================================================================
// Backend Response Types
// ============================================================================

interface FIProviderListResponse {
  success: boolean
  data: FIProvider[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface FIProductCategoryListResponse {
  success: boolean
  data: FIProductCategory[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface FIProductListResponse {
  success: boolean
  data: FIProduct[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface DealFIProductListResponse {
  success: boolean
  data: DealFIProduct[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

// ============================================================================
// F&I Provider Hooks
// ============================================================================

export function useFIProviders(params: FIProviderListParams = {}) {
  return useQuery({
    queryKey: fiKeys.providerList(params),
    queryFn: async () => {
      const response = await api.get<FIProviderListResponse>('/automotive/fi/providers', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<FIProvider>
    },
  })
}

export function useFIProvider(id: string) {
  return useQuery({
    queryKey: fiKeys.provider(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIProvider>>(`/automotive/fi/providers/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useCreateFIProvider() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateFIProviderData) => {
      const response = await api.post<ApiResponse<FIProvider>>('/automotive/fi/providers', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.providers() })
    },
  })
}

export function useUpdateFIProvider() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFIProviderData }) => {
      const response = await api.patch<ApiResponse<FIProvider>>(`/automotive/fi/providers/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.providers() })
      queryClient.invalidateQueries({ queryKey: fiKeys.provider(id) })
    },
  })
}

export function useDeleteFIProvider() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/fi/providers/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.providers() })
    },
  })
}

// ============================================================================
// F&I Product Category Hooks
// ============================================================================

export function useFIProductCategories(params: FIProductCategoryListParams = {}) {
  return useQuery({
    queryKey: fiKeys.categoryList(params),
    queryFn: async () => {
      const response = await api.get<FIProductCategoryListResponse>('/automotive/fi/categories', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<FIProductCategory>
    },
  })
}

export function useFIProductCategory(id: string) {
  return useQuery({
    queryKey: fiKeys.category(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIProductCategory>>(`/automotive/fi/categories/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useCreateFIProductCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateFIProductCategoryData) => {
      const response = await api.post<ApiResponse<FIProductCategory>>('/automotive/fi/categories', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.categories() })
    },
  })
}

export function useUpdateFIProductCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFIProductCategoryData }) => {
      const response = await api.patch<ApiResponse<FIProductCategory>>(`/automotive/fi/categories/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.categories() })
      queryClient.invalidateQueries({ queryKey: fiKeys.category(id) })
    },
  })
}

export function useDeleteFIProductCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/fi/categories/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.categories() })
    },
  })
}

// ============================================================================
// F&I Product Hooks
// ============================================================================

async function fetchFIProducts(params: FIProductListParams = {}): Promise<PaginatedResponse<FIProduct>> {
  const response = await api.get<FIProductListResponse>('/automotive/fi/products', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<FIProduct>
}

export function useFIProducts(params: FIProductListParams = {}) {
  return useQuery({
    queryKey: fiKeys.productList(params),
    queryFn: () => fetchFIProducts(params),
  })
}

export async function prefetchFIProducts(queryClient: QueryClient, params: FIProductListParams = {}): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: fiKeys.productList(params),
    queryFn: () => fetchFIProducts(params),
  })
}

export function useFIProduct(id: string) {
  return useQuery({
    queryKey: fiKeys.product(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIProduct>>(`/automotive/fi/products/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useFIProductsForSale(branchId: string) {
  return useQuery({
    queryKey: fiKeys.productsForSale(branchId),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIProductWithBranchPricing[]>>('/automotive/fi/products/for-sale', {
        params: { branchId },
      })
      return response.data.data
    },
    enabled: !!branchId,
  })
}

export function useCreateFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateFIProductData) => {
      const response = await api.post<ApiResponse<FIProduct>>('/automotive/fi/products', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.products() })
    },
  })
}

export function useUpdateFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFIProductData }) => {
      const response = await api.patch<ApiResponse<FIProduct>>(`/automotive/fi/products/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.products() })
      queryClient.invalidateQueries({ queryKey: fiKeys.product(id) })
    },
  })
}

export function useDeleteFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/fi/products/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.products() })
    },
  })
}

// ============================================================================
// Branch Override Hooks
// ============================================================================

export function useFIProductBranchOverrides(productId: string) {
  return useQuery({
    queryKey: fiKeys.productBranchOverrides(productId),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIProductBranchOverride[]>>(
        `/automotive/fi/products/${productId}/branch-overrides`
      )
      return response.data.data
    },
    enabled: !!productId,
  })
}

export function useCreateBranchOverride() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ productId, data }: { productId: string; data: CreateBranchOverrideData }) => {
      const response = await api.post<ApiResponse<FIProductBranchOverride>>(
        `/automotive/fi/products/${productId}/branch-overrides`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { productId }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.productBranchOverrides(productId) })
      queryClient.invalidateQueries({ queryKey: fiKeys.products() })
    },
  })
}

export function useUpdateBranchOverride() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      productId,
      branchId,
      data,
    }: {
      productId: string
      branchId: string
      data: UpdateBranchOverrideData
    }) => {
      const response = await api.patch<ApiResponse<FIProductBranchOverride>>(
        `/automotive/fi/products/${productId}/branch-overrides/${branchId}`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { productId }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.productBranchOverrides(productId) })
      queryClient.invalidateQueries({ queryKey: fiKeys.products() })
    },
  })
}

export function useDeleteBranchOverride() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ productId, branchId }: { productId: string; branchId: string }) => {
      await api.delete(`/automotive/fi/products/${productId}/branch-overrides/${branchId}`)
    },
    onSuccess: (_, { productId }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.productBranchOverrides(productId) })
      queryClient.invalidateQueries({ queryKey: fiKeys.products() })
    },
  })
}

// ============================================================================
// Deal F&I Product Hooks
// ============================================================================

export function useDealFIProducts(params: DealFIProductListParams = {}) {
  return useQuery({
    queryKey: fiKeys.dealProductList(params),
    queryFn: async () => {
      const response = await api.get<DealFIProductListResponse>('/automotive/fi/deal-products', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<DealFIProduct>
    },
  })
}

export function useDealFIProduct(id: string) {
  return useQuery({
    queryKey: fiKeys.dealProduct(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<DealFIProduct>>(`/automotive/fi/deal-products/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useDealFIMenu(dealId: string) {
  return useQuery({
    queryKey: fiKeys.dealMenu(dealId),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIMenuResponse>>(`/deals/${dealId}/fi-products`)
      return response.data.data
    },
    enabled: !!dealId,
  })
}

export function useCreateDealFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDealFIProductData) => {
      const response = await api.post<ApiResponse<DealFIProduct>>('/automotive/fi/deal-products', data)
      return response.data.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.dealProducts() })
      queryClient.invalidateQueries({ queryKey: fiKeys.dealMenu(data.dealId) })
    },
  })
}

export function useSellDealFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      contractNumber,
      policyNumber,
    }: {
      id: string
      contractNumber?: string
      policyNumber?: string
    }) => {
      const response = await api.patch<ApiResponse<DealFIProduct>>(`/automotive/fi/deal-products/${id}/sell`, {
        contractNumber,
        policyNumber,
      })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.dealProducts() })
    },
  })
}

export function useFundDealFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.patch<ApiResponse<DealFIProduct>>(`/automotive/fi/deal-products/${id}/fund`)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.dealProducts() })
    },
  })
}

export function useActivateDealFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      contractStartDate,
      contractEndDate,
    }: {
      id: string
      contractStartDate?: string
      contractEndDate?: string
    }) => {
      const response = await api.patch<ApiResponse<DealFIProduct>>(`/automotive/fi/deal-products/${id}/active`, {
        contractStartDate,
        contractEndDate,
      })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.dealProducts() })
    },
  })
}

export function useCancelDealFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      cancelReason,
      refundAmount,
    }: {
      id: string
      cancelReason: string
      refundAmount?: number
    }) => {
      const response = await api.patch<ApiResponse<DealFIProduct>>(`/automotive/fi/deal-products/${id}/cancel`, {
        cancelReason,
        refundAmount,
      })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.dealProducts() })
    },
  })
}

export function useChargebackDealFIProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      chargebackReason,
      chargebackAmount,
    }: {
      id: string
      chargebackReason: string
      chargebackAmount: number
    }) => {
      const response = await api.patch<ApiResponse<DealFIProduct>>(`/automotive/fi/deal-products/${id}/chargeback`, {
        chargebackReason,
        chargebackAmount,
      })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.dealProducts() })
    },
  })
}

// ============================================================================
// F&I Dashboard/Reporting Hooks
// ============================================================================

export function useFIDashboard(params: FIDashboardParams = {}) {
  return useQuery({
    queryKey: fiKeys.dashboard(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIDashboardMetrics>>('/automotive/fi/reports/dashboard', { params })
      return response.data.data
    },
  })
}

export function useFIPerformanceMetrics(params: FIReportQuery = {}) {
  return useQuery({
    queryKey: fiKeys.performanceMetrics(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIPerformanceMetrics>>('/automotive/fi/reports/performance', {
        params,
      })
      return response.data.data
    },
  })
}

export function useFIProductTypeMetrics(params: FIReportQuery = {}) {
  return useQuery({
    queryKey: fiKeys.productTypeMetrics(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIProductTypeMetrics[]>>('/automotive/fi/reports/by-product-type', {
        params,
      })
      return response.data.data
    },
  })
}

export function useFIBranchPerformance(params: FIReportQuery = {}) {
  return useQuery({
    queryKey: fiKeys.branchPerformance(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIBranchPerformance[]>>('/automotive/fi/reports/by-branch', { params })
      return response.data.data
    },
  })
}

export function useFIUserPerformance(params: FIReportQuery = {}) {
  return useQuery({
    queryKey: fiKeys.userPerformance(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIUserPerformance[]>>('/automotive/fi/reports/by-user', { params })
      return response.data.data
    },
  })
}

export function useFIDashboardData(params: FIReportQuery = {}) {
  return useQuery({
    queryKey: fiKeys.dashboardData(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIDashboardData>>('/automotive/fi/reports/dashboard-data', { params })
      return response.data.data
    },
  })
}

// ============================================================================
// F&I Claims V2 Hooks (Standalone/Flexible Claims)
// ============================================================================

interface FIClaimV2ListResponse {
  success: boolean
  data: FIClaimV2[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

async function fetchFIClaimsV2(params: FIClaimV2ListParams = {}) {
  const response = await api.get<FIClaimV2ListResponse>('/automotive/fi/claims-v2', { params })
  return response.data
}

/**
 * List F&I Claims V2 with pagination and filters
 */
export function useFIClaimsV2(params: FIClaimV2ListParams = {}) {
  return useQuery({
    queryKey: fiKeys.claimV2List(params as Record<string, unknown>),
    queryFn: () => fetchFIClaimsV2(params),
  })
}

export async function prefetchFIClaimsV2(queryClient: QueryClient, params: FIClaimV2ListParams = {}): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: fiKeys.claimV2List(params as Record<string, unknown>),
    queryFn: () => fetchFIClaimsV2(params),
  })
}

/**
 * Get a single F&I Claim V2 by ID
 */
export function useFIClaimV2(id: string | undefined) {
  return useQuery({
    queryKey: fiKeys.claimV2(id!),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIClaimV2>>(`/automotive/fi/claims-v2/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

/**
 * Get F&I Claims V2 summary/analytics
 */
export function useFIClaimV2Summary(params: Partial<FIClaimV2ListParams> = {}) {
  return useQuery({
    queryKey: fiKeys.claimV2Summary(params),
    queryFn: async () => {
      const response = await api.get<ApiResponse<FIClaimV2Summary>>('/automotive/fi/claims-v2/summary', { params })
      return response.data.data
    },
  })
}

/**
 * Create a new F&I Claim V2
 */
export function useCreateFIClaimV2() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateFIClaimV2Data) => {
      const response = await api.post<ApiResponse<FIClaimV2>>('/automotive/fi/claims-v2', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
    },
  })
}

/**
 * Update an F&I Claim V2
 */
export function useUpdateFIClaimV2() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFIClaimV2Data }) => {
      const response = await api.patch<ApiResponse<FIClaimV2>>(`/automotive/fi/claims-v2/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

/**
 * Delete an F&I Claim V2
 */
export function useDeleteFIClaimV2() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/fi/claims-v2/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
    },
  })
}

/**
 * Mark claim as under review
 */
export function useMarkFIClaimV2UnderReview() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<FIClaimV2>>(`/automotive/fi/claims-v2/${id}/review`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

/**
 * Resolve (approve/deny) an F&I Claim V2
 */
export function useResolveFIClaimV2() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ResolveFIClaimV2Data }) => {
      const response = await api.post<ApiResponse<FIClaimV2>>(`/automotive/fi/claims-v2/${id}/resolve`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

/**
 * Mark an F&I Claim V2 as paid
 */
export function useMarkFIClaimV2Paid() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: MarkFIClaimV2PaidData }) => {
      const response = await api.post<ApiResponse<FIClaimV2>>(`/automotive/fi/claims-v2/${id}/mark-paid`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

/**
 * Submit a draft F&I Claim V2 (DRAFT -> SUBMITTED)
 */
export function useSubmitFIClaimV2() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<FIClaimV2>>(`/automotive/fi/claims-v2/${id}/submit`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

/**
 * Close an F&I Claim V2
 */
export function useCloseFIClaimV2() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<FIClaimV2>>(`/automotive/fi/claims-v2/${id}/close`)
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

/**
 * Generate a public link for an existing claim
 */
export function useGenerateFIClaimV2Link() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<GenerateFIClaimLinkResponse>>(
        `/automotive/fi/claims-v2/${id}/generate-link`
      )
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

/**
 * Create a new draft claim and generate a public link
 * Used from inbox quick actions to send claim forms
 * branchId is optional - customer can select branch on the public form
 */
export function useCreateFIClaimV2WithLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data?: { branchId?: string; claimType?: string }) => {
      const response = await api.post<ApiResponse<GenerateFIClaimLinkResponse>>(
        '/automotive/fi/claims-v2/generate-link',
        data || {}
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimsV2() })
    },
  })
}

/**
 * Send claim form via email
 */
export function useSendFIClaimV2Form() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: SendClaimFormData }) => {
      const response = await api.post<ApiResponse<SendClaimFormResponse>>(
        `/automotive/fi/claims-v2/${id}/send-form`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(id) })
    },
  })
}

// ============================================================================
// F&I Claim V2 Document Hooks
// ============================================================================

/**
 * List documents for a claim
 */
export function useFIClaimV2Documents(claimId: string | undefined, category?: string) {
  return useQuery({
    queryKey: fiKeys.claimV2Documents(claimId!),
    queryFn: async () => {
      const params = category ? { category } : {}
      const response = await api.get<ApiResponse<FIClaimV2Document[]>>(
        `/automotive/fi/claims-v2/${claimId}/documents`,
        { params }
      )
      return response.data.data
    },
    enabled: !!claimId,
  })
}

/**
 * Get upload URL for a document
 */
export function useGetFIClaimV2UploadUrl() {
  return useMutation({
    mutationFn: async ({ claimId, data }: { claimId: string; data: UploadFIClaimDocumentData }) => {
      const response = await api.post<ApiResponse<UploadFIClaimDocumentResponse>>(
        `/automotive/fi/claims-v2/${claimId}/documents/upload-url`,
        data
      )
      return response.data.data
    },
  })
}

/**
 * Confirm document upload
 */
export function useConfirmFIClaimV2Upload() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ claimId, data }: { claimId: string; data: ConfirmFIClaimDocumentData }) => {
      const response = await api.post<ApiResponse<FIClaimV2Document>>(
        `/automotive/fi/claims-v2/${claimId}/documents/confirm`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { claimId }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2Documents(claimId) })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(claimId) })
    },
  })
}

/**
 * Delete a document
 */
export function useDeleteFIClaimV2Document() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ claimId, documentId }: { claimId: string; documentId: string }) => {
      await api.delete(`/automotive/fi/claims-v2/${claimId}/documents/${documentId}`)
    },
    onSuccess: (_, { claimId }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2Documents(claimId) })
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2(claimId) })
    },
  })
}

/**
 * Update document metadata
 */
export function useUpdateFIClaimV2Document() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      claimId,
      documentId,
      data,
    }: {
      claimId: string
      documentId: string
      data: { category?: string; description?: string | null }
    }) => {
      const response = await api.patch<ApiResponse<FIClaimV2Document>>(
        `/automotive/fi/claims-v2/${claimId}/documents/${documentId}`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { claimId }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2Documents(claimId) })
    },
  })
}

/**
 * Reorder documents
 */
export function useReorderFIClaimV2Documents() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ claimId, documentIds }: { claimId: string; documentIds: string[] }) => {
      await api.patch(`/automotive/fi/claims-v2/${claimId}/documents/reorder`, { documentIds })
    },
    onSuccess: (_, { claimId }) => {
      queryClient.invalidateQueries({ queryKey: fiKeys.claimV2Documents(claimId) })
    },
  })
}
