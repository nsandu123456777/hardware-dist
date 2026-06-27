import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

/**
 * PayFast settings response from API
 */
export interface PayfastSettings {
  payfastEnabled: boolean
  payfastMerchantId: string | null
  payfastMerchantKey: string | null // Masked (****xxxx)
  payfastPassphrase: string | null // Masked (****xxxx)
  payfastSandbox: boolean
  payfastWebhookSecret: string | null // Masked (****xxxx)
  webhookUrl: string
}

/**
 * Input for updating PayFast settings
 */
export interface UpdatePayfastSettingsInput {
  payfastEnabled?: boolean
  payfastMerchantId?: string | null
  payfastMerchantKey?: string | null
  payfastPassphrase?: string | null
  payfastSandbox?: boolean
  payfastWebhookSecret?: string | null
}

/**
 * Test connection result
 */
export interface TestConnectionResult {
  success: boolean
  error?: string
}

/**
 * Get PayFast settings for current tenant
 */
export function usePayfastSettings() {
  return useQuery({
    queryKey: ['payfast-settings'],
    queryFn: async () => {
      const response = await api.get<{
        success: boolean
        data: { settings: PayfastSettings }
      }>('/settings/billing/payfast')
      return response.data.data
    },
  })
}

/**
 * Update PayFast settings
 */
export function useUpdatePayfastSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: UpdatePayfastSettingsInput) => {
      const response = await api.put<{
        success: boolean
        message: string
      }>('/settings/billing/payfast', input)
      return response.data
    },
    onSuccess: () => {
      // Invalidate settings query to refetch
      queryClient.invalidateQueries({ queryKey: ['payfast-settings'] })
    },
  })
}

/**
 * Test PayFast connection
 */
export function useTestPayfastConnection() {
  return useMutation({
    mutationFn: async () => {
      const response = await api.post<{
        success: boolean
        data: TestConnectionResult
        message: string
      }>('/settings/billing/payfast/test')
      return response.data.data
    },
  })
}
