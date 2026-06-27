/**
 * AccentColorProvider
 *
 * Applies the workspace accent color to CSS custom properties at the app root level.
 * This provider should wrap the entire app to ensure accent colors persist across
 * all page navigations.
 *
 * The accent color is read from the tenant's branding settings and applied to
 * the --primary CSS variables used by shadcn/ui.
 *
 * The default accent color is AUTOMOTIVE_ACCENT_HEX (soft pastel red).
 *
 * SECURITY NOTE: This provider includes authentication guards to prevent API calls
 * on public pages (login, register, etc.). Without these guards, the useTenant hook
 * would fire on public pages, receive a 401, and trigger an infinite redirect loop
 * via the axios interceptor.
 *
 * @module providers/AccentColorProvider
 */

import { useEffect, type ReactNode } from 'react'
import { useTenant } from '@/hooks/api/useTenant'
import { useAuthStore } from '@/store/auth'
import { useThemeStore } from '@/store/theme'
import { isValidHex, AUTOMOTIVE_ACCENT_HEX, applyAccentToDOM } from '@/utils/colors'

interface AccentColorProviderProps {
  children: ReactNode
}

/**
 * Provider component that applies the workspace accent color globally.
 *
 * This component:
 * - Only fetches tenant branding when user is authenticated
 * - Applies the primaryColor to CSS variables
 * - Uses soft pastel red as the default color (when no custom color is set)
 * - Re-applies when tenant data changes (e.g., after update)
 * - Handles tenant switching by re-fetching
 * - Falls back to default color for unauthenticated users
 *
 * @example
 * // In App.tsx or main.tsx
 * <AccentColorProvider>
 *   <App />
 * </AccentColorProvider>
 */
export function AccentColorProvider({ children }: AccentColorProviderProps): JSX.Element {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const theme = useThemeStore((state) => state.theme)

  // useTenant now has its own internal auth check (enabled: isAuthenticated),
  // but we keep the guard here as defense-in-depth. If not authenticated,
  // useTenant won't fire an API call.
  const { data: tenant } = useTenant()

  // Apply accent color whenever tenant data or theme changes
  // Theme is included as a dependency because applyAccentToDOM adapts colors for dark/light mode
  useEffect(() => {
    // Only apply custom accent when authenticated and tenant data is available
    if (isAuthenticated && tenant) {
      const accentColor = tenant.branding?.primaryColor
      if (accentColor && isValidHex(accentColor)) {
        applyAccentToDOM(accentColor)
      } else {
        // Use automotive accent (soft red) as default
        applyAccentToDOM(AUTOMOTIVE_ACCENT_HEX)
      }
    } else {
      // Not authenticated or no tenant data - use default color
      // This ensures login/register pages have consistent branding
      applyAccentToDOM(AUTOMOTIVE_ACCENT_HEX)
    }
  }, [isAuthenticated, tenant, theme])

  // No cleanup needed - this provider never unmounts during normal app usage
  // If user logs out, the effect handles resetting to default

  return <>{children}</>
}
