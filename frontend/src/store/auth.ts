import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api, { tokenStorage, tenantStorage } from '@/lib/api'
import { devLog } from '@/lib/devLog'
import { AUTH_EVENTS, type LogoutEventDetail } from '@/lib/auth-events'
import { applyTheme } from '@/store/theme'
import { applyAccentToDOM, DEFAULT_ACCENT_HEX, isValidHex } from '@/utils/colors'
import type {
  User,
  Tenant,
  TenantMembership,
  TenantUserSettings,
  RegisterData,
  LoginData,
  RegisterResponse,
  LoginResponse,
} from '@/types/api'

interface UpdateProfileData {
  firstName?: string
  lastName?: string
  avatar?: string | null
}

interface ChangePasswordData {
  currentPassword: string
  newPassword: string
}

interface UpdatePreferencesData {
  theme?: 'light' | 'dark' | 'system'
}

interface UpdateTenantSettingsData {
  defaultPipelineId?: string | null
}

interface AuthState {
  user: User | null
  tenants: TenantMembership[]
  currentTenant: Tenant | null
  isAuthenticated: boolean
  isLoading: boolean
  isInitialized: boolean

  // Actions
  login: (data: LoginData) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => void
  setCurrentTenant: (tenant: Tenant) => void
  refreshToken: () => Promise<void>
  checkAuth: () => Promise<void>
  initialize: () => Promise<void>
  updateProfile: (data: UpdateProfileData) => Promise<void>
  changePassword: (data: ChangePasswordData) => Promise<void>
  updatePreferences: (data: UpdatePreferencesData) => Promise<void>
  updateTenantSettings: (data: UpdateTenantSettingsData) => Promise<void>
  getCurrentTenantSettings: () => TenantUserSettings
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      tenants: [],
      currentTenant: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,

      login: async (data: LoginData) => {
        set({ isLoading: true })
        try {
          const response = await api.post<{ success: boolean; data: LoginResponse }>('/auth/login', data)
          const { user, tenants, accessToken, refreshToken } = response.data.data

          // Store tokens
          tokenStorage.setAccessToken(accessToken)
          tokenStorage.setRefreshToken(refreshToken)

          // Set default tenant (first one or the one they were last using)
          const defaultTenant = tenants[0]?.tenant || null
          if (defaultTenant) {
            tenantStorage.setTenant({ id: defaultTenant.id, slug: defaultTenant.slug })
          }

          set({
            user,
            tenants,
            currentTenant: defaultTenant,
            isAuthenticated: true,
            isLoading: false,
          })

          // Apply user preferences immediately after login
          // This prevents a flash of default styling when navigating to dashboard
          if (user.preferences?.theme) {
            applyTheme(user.preferences.theme)
          }

          // Apply workspace accent color from tenant branding
          const accentColor = defaultTenant?.branding?.primaryColor
          if (accentColor && isValidHex(accentColor)) {
            applyAccentToDOM(accentColor)
          } else {
            applyAccentToDOM(DEFAULT_ACCENT_HEX)
          }
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      register: async (data: RegisterData) => {
        set({ isLoading: true })
        try {
          const response = await api.post<{ success: boolean; data: RegisterResponse }>('/auth/register', data)
          const { user, tenant, accessToken, refreshToken } = response.data.data

          // Store tokens
          tokenStorage.setAccessToken(accessToken)
          tokenStorage.setRefreshToken(refreshToken)

          // Set tenant
          tenantStorage.setTenant({ id: tenant.id, slug: tenant.slug })

          // Create tenant membership for state
          const tenantMembership: TenantMembership = {
            tenantId: tenant.id,
            tenant,
            role: { id: '', name: 'Owner' },
            isOwner: true,
            isCorporate: true, // Owners have corporate access
            effectiveCorporate: true, // Owner = effective corporate
            primaryBranchId: null,
            branchIds: [],
            maxPositionLevel: null,
            branchPositions: [],
            settings: {},
          }

          set({
            user,
            tenants: [tenantMembership],
            currentTenant: tenant,
            isAuthenticated: true,
            isLoading: false,
          })

          // Apply user preferences immediately after registration
          if (user.preferences?.theme) {
            applyTheme(user.preferences.theme)
          }

          // Apply workspace accent color (new tenants use default)
          const accentColor = tenant.branding?.primaryColor
          if (accentColor && isValidHex(accentColor)) {
            applyAccentToDOM(accentColor)
          } else {
            applyAccentToDOM(DEFAULT_ACCENT_HEX)
          }
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      logout: () => {
        const refreshToken = tokenStorage.getRefreshToken()

        // Call logout endpoint (fire and forget)
        if (refreshToken) {
          api.post('/auth/logout', { refreshToken }).catch(() => {})
        }

        // Clear local storage
        tokenStorage.clearTokens()
        tenantStorage.clearTenant()

        // Reset state
        set({
          user: null,
          tenants: [],
          currentTenant: null,
          isAuthenticated: false,
        })
      },

      setCurrentTenant: (tenant: Tenant) => {
        tenantStorage.setTenant({ id: tenant.id, slug: tenant.slug })
        set({ currentTenant: tenant })
      },

      refreshToken: async () => {
        const refreshToken = tokenStorage.getRefreshToken()
        if (!refreshToken) {
          throw new Error('No refresh token')
        }

        const response = await api.post('/auth/refresh', { refreshToken })
        const { accessToken, refreshToken: newRefreshToken } = response.data.data

        tokenStorage.setAccessToken(accessToken)
        tokenStorage.setRefreshToken(newRefreshToken)
      },

      checkAuth: async () => {
        const token = tokenStorage.getAccessToken()
        if (!token) {
          set({ isAuthenticated: false, user: null })
          return
        }

        set({ isLoading: true })
        try {
          const response = await api.get('/auth/me')
          const { user, tenants } = response.data.data

          // Restore current tenant from storage or use first one
          const storedTenant = tenantStorage.getTenant()
          let currentTenant: Tenant | null = null

          if (storedTenant) {
            const membership = tenants.find((t: TenantMembership) => t.tenant.id === storedTenant.id)
            currentTenant = membership?.tenant || tenants[0]?.tenant || null
          } else {
            currentTenant = tenants[0]?.tenant || null
          }

          if (currentTenant) {
            tenantStorage.setTenant({ id: currentTenant.id, slug: currentTenant.slug })
          }

          set({
            user,
            tenants,
            currentTenant,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch {
          tokenStorage.clearTokens()
          tenantStorage.clearTenant()
          set({
            user: null,
            tenants: [],
            currentTenant: null,
            isAuthenticated: false,
            isLoading: false,
          })
        }
      },

      initialize: async () => {
        const token = tokenStorage.getAccessToken()
        if (token) {
          await get().checkAuth()
        }
        set({ isInitialized: true })
      },

      updateProfile: async (data: UpdateProfileData) => {
        const response = await api.patch<{ success: boolean; data: { user: User } }>('/auth/me', data)
        const { user } = response.data.data
        set({ user })
      },

      changePassword: async (data: ChangePasswordData) => {
        await api.post('/auth/change-password', data)
        // Password changed - tokens are revoked on backend
        // User will be logged out on other devices
      },

      updatePreferences: async (data: UpdatePreferencesData) => {
        const response = await api.patch<{ success: boolean; data: { user: User } }>('/auth/me/preferences', data)
        const { user } = response.data.data
        set({ user })
      },

      updateTenantSettings: async (data: UpdateTenantSettingsData) => {
        const response = await api.patch<{ success: boolean; data: { settings: TenantUserSettings } }>(
          '/auth/me/tenant-settings',
          data
        )
        const { settings } = response.data.data
        const { tenants, currentTenant } = get()

        // Update the settings in the tenants array for the current tenant
        if (currentTenant) {
          const updatedTenants = tenants.map((tm) => (tm.tenant.id === currentTenant.id ? { ...tm, settings } : tm))
          set({ tenants: updatedTenants })
        }
      },

      getCurrentTenantSettings: () => {
        const { tenants, currentTenant } = get()
        if (!currentTenant) return {}
        const membership = tenants.find((tm) => tm.tenant.id === currentTenant.id)
        return membership?.settings || {}
      },
    }),
    {
      name: 'zorah-auth',
      partialize: (state) => ({
        // Only persist these fields
        user: state.user,
        tenants: state.tenants,
        currentTenant: state.currentTenant,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

/**
 * Authentication Event Listeners
 *
 * Listen for auth events dispatched by the API interceptor. This avoids circular
 * dependencies between api.ts and this store while ensuring all auth state is
 * properly cleared when authentication fails.
 *
 * This pattern scales for multi-tenant systems where multiple stores (partner,
 * workspace, etc.) need to respond to authentication state changes.
 */
if (typeof window !== 'undefined') {
  // Listen for logout events from API interceptor
  window.addEventListener(AUTH_EVENTS.LOGOUT, (event) => {
    const customEvent = event as CustomEvent<LogoutEventDetail>
    const reason = customEvent.detail?.reason

    // Only process if we're currently authenticated to avoid redundant operations
    if (useAuthStore.getState().isAuthenticated) {
      // Use internal state reset instead of full logout() to avoid duplicate API calls
      // The API interceptor has already cleared tokens
      useAuthStore.setState({
        user: null,
        tenants: [],
        currentTenant: null,
        isAuthenticated: false,
      })

      devLog.debug('[Auth] Logout event received:', reason)
    }
  })

  // Listen for session expired events
  window.addEventListener(AUTH_EVENTS.SESSION_EXPIRED, () => {
    if (useAuthStore.getState().isAuthenticated) {
      useAuthStore.setState({
        user: null,
        tenants: [],
        currentTenant: null,
        isAuthenticated: false,
      })

      devLog.debug('[Auth] Session expired event received')
    }
  })
}
