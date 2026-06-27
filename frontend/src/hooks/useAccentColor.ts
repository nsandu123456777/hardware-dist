/**
 * Hook for managing workspace accent colors.
 *
 * This hook provides:
 * - Current accent color value
 * - Update functionality for owners
 * - Permission checking (isOwner)
 * - Loading/saving states
 * - Preset colors
 *
 * Note: The actual DOM application of the accent color is handled by
 * AccentColorProvider at the app root level. This hook is for reading
 * the current value and providing update capabilities.
 *
 * IMPORTANT: This hook should only be used in authenticated/protected routes.
 * It relies on useTenant() which has an internal auth check, but the mutation
 * functionality requires an authenticated user. The primary consumer is the
 * Settings page which is already protected.
 *
 * @module hooks/useAccentColor
 */

import { useCallback, useMemo } from 'react'
import { useTenant, useUpdateTenant } from '@/hooks/api/useTenant'
import { useAuthStore } from '@/store/auth'
import { hexToCssVar, isValidHex, ACCENT_PRESETS, DEFAULT_ACCENT_HEX, applyAccentToDOM } from '@/utils/colors'

const DEFAULT_ACCENT_CSS_VAR = '160 84% 39%'

/**
 * Hook for managing workspace accent colors.
 *
 * @returns Object with current accent color, setter, loading states, and presets
 *
 * @example
 * const { accentColor, setAccentColor, isOwner, isLoading } = useAccentColor()
 *
 * // Display current color
 * <div style={{ backgroundColor: accentColor }}>Accent</div>
 *
 * // Change color (only works if isOwner is true)
 * if (isOwner) {
 *   await setAccentColor('#3b82f6')
 * }
 */
export function useAccentColor() {
  const { data: tenant, isLoading: isTenantLoading } = useTenant()
  const updateTenantMutation = useUpdateTenant()
  const { tenants, currentTenant } = useAuthStore()

  // Check if current user is owner of current tenant
  const isOwner = useMemo(() => {
    if (!currentTenant) return false
    const membership = tenants.find((t) => t.tenant.id === currentTenant.id)
    return membership?.isOwner ?? false
  }, [tenants, currentTenant])

  // Get current accent color from tenant branding
  const accentColor = useMemo(() => {
    const brandingColor = tenant?.branding?.primaryColor
    if (brandingColor && isValidHex(brandingColor)) {
      return brandingColor
    }
    return DEFAULT_ACCENT_HEX
  }, [tenant?.branding?.primaryColor])

  // Update accent color (requires owner permission)
  const setAccentColor = useCallback(
    async (hexColor: string) => {
      if (!isOwner) {
        throw new Error('Only workspace owners can change the accent color')
      }

      if (!isValidHex(hexColor)) {
        throw new Error(`Invalid hex color: ${hexColor}`)
      }

      // Optimistically update DOM for immediate feedback
      applyAccentToDOM(hexColor)

      try {
        await updateTenantMutation.mutateAsync({
          branding: {
            ...tenant?.branding,
            primaryColor: hexColor,
          },
        })
      } catch (error) {
        // Revert on failure by re-applying the previous color
        if (tenant?.branding?.primaryColor) {
          applyAccentToDOM(tenant.branding.primaryColor)
        } else {
          applyAccentToDOM(DEFAULT_ACCENT_HEX)
        }
        throw error
      }
    },
    [isOwner, updateTenantMutation, tenant?.branding]
  )

  // Reset to default color
  const resetAccentColor = useCallback(async () => {
    if (!isOwner) {
      throw new Error('Only workspace owners can change the accent color')
    }

    // Optimistically update DOM
    applyAccentToDOM(DEFAULT_ACCENT_HEX)

    try {
      await updateTenantMutation.mutateAsync({
        branding: {
          ...tenant?.branding,
          primaryColor: null,
        },
      })
    } catch (error) {
      // Revert on failure
      if (tenant?.branding?.primaryColor) {
        applyAccentToDOM(tenant.branding.primaryColor)
      }
      throw error
    }
  }, [isOwner, updateTenantMutation, tenant?.branding])

  return {
    /** Current accent color (hex) */
    accentColor,
    /** Current accent color as CSS variable string */
    accentCssVar: isValidHex(accentColor) ? hexToCssVar(accentColor) : DEFAULT_ACCENT_CSS_VAR,
    /** Update accent color (requires owner permission) */
    setAccentColor,
    /** Reset accent color to default */
    resetAccentColor,
    /** Whether the current user can modify accent color */
    isOwner,
    /** Loading state for tenant data */
    isLoading: isTenantLoading,
    /** Saving state for updates */
    isSaving: updateTenantMutation.isPending,
    /** Preset accent colors */
    presets: ACCENT_PRESETS,
    /** Default accent color */
    defaultColor: DEFAULT_ACCENT_HEX,
  }
}
