import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/api'
import type { TenantBillingSettings, UpdateTenantBillingSettingsData, ApiResponse } from '@/types/api'

// Helper to extract error message from API errors
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const apiError = error as Error & { response?: { data?: { message?: string } } }
    return apiError.response?.data?.message || error.message
  }
  return 'An unexpected error occurred'
}

// Query keys
export const tenantBillingKeys = {
  all: ['tenant-billing'] as const,
  settings: () => [...tenantBillingKeys.all, 'settings'] as const,
  bankDetails: () => [...tenantBillingKeys.all, 'bank-details'] as const,
}

// Backend response shapes
interface BillingSettingsResponse {
  success: boolean
  data: {
    settings: TenantBillingSettings
  }
}

interface BankDetailsResponse {
  success: boolean
  data: {
    bankDetails: {
      bankName: string | null
      bankAccountName: string | null
      bankAccountNumber: string | null
      bankBranchCode: string | null
      bankSwiftCode: string | null
    } | null
  }
}

// Fetch tenant billing settings
export function useTenantBillingSettings() {
  return useQuery({
    queryKey: tenantBillingKeys.settings(),
    queryFn: async () => {
      const response = await api.get<BillingSettingsResponse>('/tenant-billing')
      return response.data.data.settings
    },
  })
}

// Fetch bank details only (for public display)
export function useTenantBankDetails() {
  return useQuery({
    queryKey: tenantBillingKeys.bankDetails(),
    queryFn: async () => {
      const response = await api.get<BankDetailsResponse>('/tenant-billing/bank-details')
      return response.data.data.bankDetails
    },
  })
}

// Update tenant billing settings
export function useUpdateTenantBillingSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: UpdateTenantBillingSettingsData) => {
      const response = await api.patch<ApiResponse<{ settings: TenantBillingSettings }>>('/tenant-billing', data)
      return response.data.data.settings
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tenantBillingKeys.settings() })
      queryClient.invalidateQueries({ queryKey: tenantBillingKeys.bankDetails() })
      toast.success('Billing settings updated')
    },
    onError: (error) => {
      toast.error('Failed to update billing settings', {
        description: getErrorMessage(error),
      })
    },
  })
}
