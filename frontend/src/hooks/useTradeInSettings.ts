/**
 * Trade-In Settings Hook
 *
 * Provides access to trade-in workflow settings with defaults applied.
 * Settings are stored in Tenant.settings.tradeIn JSON field.
 */

import { useTenant } from '@/hooks/api/useTenant'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant-settings'
import type { TradeInSettings } from '@/types/tenant-settings'

interface UseTradeInSettingsResult {
  settings: TradeInSettings
  isLoading: boolean
  error: Error | null
}

/**
 * Hook to access trade-in settings with defaults applied.
 *
 * Merges tenant-specific settings with defaults, ensuring all fields
 * have values even if the tenant hasn't configured them yet.
 *
 * @example
 * const { settings, isLoading } = useTradeInSettings()
 * if (settings.requireManagerApproval && value > settings.approvalThreshold) {
 *   // Show approval workflow
 * }
 */
export function useTradeInSettings(): UseTradeInSettingsResult {
  const { data: tenant, isLoading, error } = useTenant()

  // Merge tenant settings with defaults
  const tenantTradeInSettings = (tenant?.settings as { tradeIn?: Partial<TradeInSettings> })?.tradeIn

  const settings: TradeInSettings = {
    ...DEFAULT_TRADE_IN_SETTINGS,
    ...(tenantTradeInSettings ?? {}),
  }

  return {
    settings,
    isLoading,
    error: error as Error | null,
  }
}
