import { useEffect, useCallback } from 'react'
import { useThemeStore, applyTheme, type Theme } from '@/store/theme'
import { useAuthStore } from '@/store/auth'
import { useAccentColor } from '@/hooks/useAccentColor'

/**
 * Hook for managing theme with database persistence.
 *
 * This hook:
 * - Initializes theme from user preferences on auth state changes
 * - Syncs theme changes to the database
 * - Applies theme to the DOM
 * - Listens for system preference changes when theme is 'system'
 * - Provides resetToSystemDefaults() to reset both theme and accent color
 */
export function useTheme() {
  const { theme, setTheme: setLocalTheme, initializeFromPreferences } = useThemeStore()
  const { user, isAuthenticated, updatePreferences } = useAuthStore()
  const { resetAccentColor, isOwner, isSaving: isAccentSaving } = useAccentColor()

  // Initialize theme from user preferences when user data is available
  useEffect(() => {
    if (isAuthenticated && user?.preferences?.theme) {
      initializeFromPreferences(user.preferences.theme)
    }
  }, [isAuthenticated, user?.preferences?.theme, initializeFromPreferences])

  // Apply theme to DOM whenever it changes
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Listen for system preference changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

    const handleChange = () => {
      if (theme === 'system') {
        applyTheme('system')
      }
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [theme])

  // Wrapper that syncs theme changes to database
  const setTheme = useCallback(
    async (newTheme: Theme) => {
      // Update local state immediately for responsive UI
      setLocalTheme(newTheme)

      // Sync to database if authenticated
      if (isAuthenticated) {
        try {
          await updatePreferences({ theme: newTheme })
        } catch {
          // Silent failure is acceptable - local preference still works
        }
      }
    },
    [setLocalTheme, isAuthenticated, updatePreferences]
  )

  /**
   * Reset to system defaults:
   * - Theme follows OS preference
   * - Accent color resets to default green (if user is owner)
   *
   * This provides consistent "System" behavior across the app
   * (Header dropdown and Settings page).
   */
  const resetToSystemDefaults = useCallback(async () => {
    // Set theme to system (follows OS preference)
    await setTheme('system')

    // Reset accent color if user is owner (workspace-level setting)
    if (isOwner) {
      await resetAccentColor()
    }
  }, [setTheme, isOwner, resetAccentColor])

  return {
    theme,
    setTheme,
    /** Reset theme to system and accent color to default (owner only for accent) */
    resetToSystemDefaults,
    /** Whether current user can modify accent color */
    isOwner,
    /** Whether accent color reset is in progress */
    isResetting: isAccentSaving,
  }
}
