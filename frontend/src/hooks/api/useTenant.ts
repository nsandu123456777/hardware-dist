/**
 * Tenant API Hooks
 *
 * Provides React Query hooks for managing tenant/organization settings.
 * Matches the backend TenantResponse type exactly.
 *
 * IMPORTANT: The useTenant hook only executes when the user is authenticated.
 * This prevents 401 errors on public pages (login, register, etc.) which would
 * trigger the axios interceptor's redirect-to-login logic and cause infinite loops.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { useAuthStore } from '@/store/auth'

/**
 * Tenant data from API - matches backend TenantResponse
 */
export interface Tenant {
  id: string
  name: string
  slug: string
  type: string
  customDomain: string | null
  isActive: boolean
  settings: Record<string, unknown>
  branding: {
    logo?: string | null
    favicon?: string | null
    primaryColor?: string | null
    accentColor?: string | null
  }
  featureFlags: Record<string, boolean>
  // Organization details
  companyName: string | null
  physicalAddress: string | null
  website: string | null
  industry: string | null
  companySize: string | null
  // Contact information
  phone: string | null
  supportEmail: string | null
  billingEmail: string | null
  // Compliance fields
  privacyPolicyUrl: string | null
  trackingDisclosure: string | null
  dataRetentionDays: number
  requireDoubleOptIn: boolean
  // Timestamps
  createdAt: string
  updatedAt: string
}

/**
 * Input for updating tenant - matches backend updateTenantSchema
 */
export interface UpdateTenantInput {
  name?: string
  settings?: Record<string, unknown>
  branding?: {
    logo?: string | null
    favicon?: string | null
    primaryColor?: string | null
    accentColor?: string | null
  }
  featureFlags?: Record<string, boolean>
  // Organization details
  companyName?: string | null
  physicalAddress?: string | null
  website?: string | null
  industry?: string | null
  companySize?: string | null
  // Contact information
  phone?: string | null
  supportEmail?: string | null
  billingEmail?: string | null
  // Compliance fields
  privacyPolicyUrl?: string | null
  trackingDisclosure?: string | null
  customDomain?: string | null
}

// Query keys for cache management
export const tenantKeys = {
  all: ['tenant'] as const,
  current: () => [...tenantKeys.all, 'current'] as const,
}

/**
 * Fetch current tenant details
 *
 * This hook automatically checks authentication state and only executes the
 * query when the user is authenticated. This prevents 401 errors on public
 * pages which would trigger redirect loops via the axios interceptor.
 *
 * @returns React Query result with tenant data, or undefined when not authenticated
 */
export function useTenant() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  return useQuery({
    queryKey: tenantKeys.current(),
    queryFn: async (): Promise<Tenant> => {
      const response = await api.get<{ success: boolean; data: { tenant: Tenant } }>('/tenants/current')
      return response.data.data.tenant
    },
    // Only fetch tenant data when user is authenticated
    // This prevents 401 errors on login/register pages
    enabled: isAuthenticated,
  })
}

/**
 * Update current tenant settings
 */
export function useUpdateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: UpdateTenantInput): Promise<Tenant> => {
      const response = await api.patch<{ success: boolean; data: { tenant: Tenant } }>('/tenants/current', data)
      return response.data.data.tenant
    },
    onSuccess: (data) => {
      queryClient.setQueryData(tenantKeys.current(), data)
    },
  })
}
