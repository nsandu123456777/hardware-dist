import { create } from 'zustand'
import { api } from '@/services/api'
import { tokenStorage } from '@/services/storage'
import type { User, TenantUser, LoginRequest, LoginResponse } from '@/types/api'

interface AuthState {
  user: User | null
  tenants: TenantUser[]
  currentTenantId: string | null
  isAuthenticated: boolean
  isLoading: boolean
  isInitialized: boolean

  // Actions
  initialize: () => Promise<void>
  login: (credentials: LoginRequest) => Promise<LoginResponse>
  logout: () => Promise<void>
  selectTenant: (tenantId: string) => Promise<void>
  setUser: (user: User) => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  tenants: [],
  currentTenantId: null,
  isAuthenticated: false,
  isLoading: true,
  isInitialized: false,

  initialize: async () => {
    try {
      const accessToken = await tokenStorage.getAccessToken()
      const tenantId = await tokenStorage.getTenantId()

      if (!accessToken) {
        set({ isLoading: false, isInitialized: true })
        return
      }

      // Fetch current user
      const response = await api.get('/auth/me')
      const { user, tenants } = response.data.data

      set({
        user,
        tenants,
        currentTenantId: tenantId,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
      })
    } catch (error) {
      // Token invalid, clear and reset
      await tokenStorage.clearAll()
      set({
        user: null,
        tenants: [],
        currentTenantId: null,
        isAuthenticated: false,
        isLoading: false,
        isInitialized: true,
      })
    }
  },

  login: async (credentials: LoginRequest) => {
    set({ isLoading: true })

    try {
      const response = await api.post<{ success: boolean; data: LoginResponse }>('/auth/login', credentials)
      const { user, tenants, accessToken, refreshToken } = response.data.data

      // Store tokens
      await tokenStorage.setTokens(accessToken, refreshToken)
      await tokenStorage.setUserId(user.id)

      // If only one tenant, auto-select it
      if (tenants.length === 1) {
        const tenantId = tenants[0].tenant.id
        await tokenStorage.setTenantId(tenantId)
        set({
          user,
          tenants,
          currentTenantId: tenantId,
          isAuthenticated: true,
          isLoading: false,
        })
      } else {
        set({
          user,
          tenants,
          currentTenantId: null,
          isAuthenticated: true,
          isLoading: false,
        })
      }

      return response.data.data
    } catch (error) {
      set({ isLoading: false })
      throw error
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout')
    } catch (error) {
      // Ignore errors on logout
    }

    await tokenStorage.clearAll()

    set({
      user: null,
      tenants: [],
      currentTenantId: null,
      isAuthenticated: false,
      isLoading: false,
    })
  },

  selectTenant: async (tenantId: string) => {
    await tokenStorage.setTenantId(tenantId)
    set({ currentTenantId: tenantId })
  },

  setUser: (user: User) => {
    set({ user })
  },
}))
