/**
 * Public F&I Claim Hooks
 *
 * React Query hooks for public (unauthenticated) F&I claim submission.
 * Used by customers submitting claims via unique links.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import type {
  FIClaimV2,
  FIClaimV2Document,
  PublicFIClaimUpdateData,
  UploadFIClaimDocumentData,
  UploadFIClaimDocumentResponse,
  ConfirmFIClaimDocumentData,
} from '@/types/fi'

// API URL for public endpoints (no /api prefix - these routes are not versioned)
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

// Public API client - no auth headers, no interceptors
const publicApi = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Query keys for public claims
export const publicFIClaimKeys = {
  all: ['public-fi-claims'] as const,
  claim: (tenantSlug: string, claimToken: string) => [...publicFIClaimKeys.all, tenantSlug, claimToken] as const,
  documents: (claimToken: string) => [...publicFIClaimKeys.all, 'documents', claimToken] as const,
  branches: (tenantSlug: string) => [...publicFIClaimKeys.all, 'branches', tenantSlug] as const,
}

// Branch type for public dropdown
export interface PublicBranch {
  id: string
  name: string
  code: string
  city?: string
  province?: string
}

interface ApiResponse<T> {
  success: boolean
  data: T
}

/**
 * Get branches for a tenant (public dropdown)
 */
export function usePublicBranches(tenantSlug: string | undefined) {
  return useQuery({
    queryKey: publicFIClaimKeys.branches(tenantSlug!),
    queryFn: async () => {
      const response = await publicApi.get<ApiResponse<PublicBranch[]>>(`/fi-claims/public/${tenantSlug}/branches`)
      return response.data.data
    },
    enabled: !!tenantSlug,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })
}

/**
 * Get public claim by token
 */
export function usePublicFIClaim(tenantSlug: string | undefined, claimToken: string | undefined) {
  return useQuery({
    queryKey: publicFIClaimKeys.claim(tenantSlug!, claimToken!),
    queryFn: async () => {
      const response = await publicApi.get<ApiResponse<FIClaimV2>>(`/fi-claims/public/${tenantSlug}/${claimToken}`)
      return response.data.data
    },
    enabled: !!tenantSlug && !!claimToken,
    retry: 1,
  })
}

/**
 * Update public claim (draft only)
 */
export function useUpdatePublicFIClaim() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ claimToken, data }: { claimToken: string; data: PublicFIClaimUpdateData }) => {
      const response = await publicApi.patch<ApiResponse<FIClaimV2>>(`/fi-claims/public/${claimToken}`, data)
      return response.data.data
    },
    onSuccess: () => {
      // Invalidate claim query
      queryClient.invalidateQueries({ queryKey: publicFIClaimKeys.all })
    },
  })
}

/**
 * Submit public claim (DRAFT -> SUBMITTED)
 */
export function useSubmitPublicFIClaim() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (claimToken: string) => {
      const response = await publicApi.post<ApiResponse<FIClaimV2>>(`/fi-claims/public/${claimToken}/submit`)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: publicFIClaimKeys.all })
    },
  })
}

/**
 * List documents for a public claim
 */
export function usePublicFIClaimDocuments(claimToken: string | undefined) {
  return useQuery({
    queryKey: publicFIClaimKeys.documents(claimToken!),
    queryFn: async () => {
      const response = await publicApi.get<ApiResponse<FIClaimV2Document[]>>(
        `/fi-claims/public/${claimToken}/documents`
      )
      return response.data.data
    },
    enabled: !!claimToken,
  })
}

/**
 * Get upload URL for public claim document
 */
export function useGetPublicFIClaimUploadUrl() {
  return useMutation({
    mutationFn: async ({ claimToken, data }: { claimToken: string; data: UploadFIClaimDocumentData }) => {
      const response = await publicApi.post<ApiResponse<UploadFIClaimDocumentResponse>>(
        `/fi-claims/public/${claimToken}/documents/upload-url`,
        data
      )
      return response.data.data
    },
  })
}

/**
 * Confirm public claim document upload
 */
export function useConfirmPublicFIClaimUpload() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ claimToken, data }: { claimToken: string; data: ConfirmFIClaimDocumentData }) => {
      const response = await publicApi.post<ApiResponse<FIClaimV2Document>>(
        `/fi-claims/public/${claimToken}/documents/confirm`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { claimToken }) => {
      queryClient.invalidateQueries({ queryKey: publicFIClaimKeys.documents(claimToken) })
    },
  })
}

/**
 * Delete public claim document
 */
export function useDeletePublicFIClaimDocument() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ claimToken, documentId }: { claimToken: string; documentId: string }) => {
      await publicApi.delete(`/fi-claims/public/${claimToken}/documents/${documentId}`)
    },
    onSuccess: (_, { claimToken }) => {
      queryClient.invalidateQueries({ queryKey: publicFIClaimKeys.documents(claimToken) })
    },
  })
}
