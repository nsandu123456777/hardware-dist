import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'light' | 'dark' | 'system'

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
  /**
   * Initialize theme from user preferences (called after login/auth check).
   * This syncs the local theme state with what's stored in the database.
   */
  initializeFromPreferences: (userTheme?: Theme) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      initializeFromPreferences: (userTheme) => {
        // Only update if user has a theme preference in the database
        if (userTheme) {
          const currentTheme = get().theme
          // Only update if different to avoid unnecessary re-renders
          if (currentTheme !== userTheme) {
            set({ theme: userTheme })
          }
        }
      },
    }),
    {
      name: 'zorah-theme',
    }
  )
)

export function applyTheme(theme: Theme) {
  const root = window.document.documentElement
  root.classList.remove('light', 'dark')

  if (theme === 'system') {
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    root.classList.add(systemTheme)
  } else {
    root.classList.add(theme)
  }
}
