/* eslint-disable @typescript-eslint/no-explicit-any -- Test mocks use partial implementations */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useAuthStore } from '@/store/auth'
import api from '@/lib/api'

// Mock the API module
vi.mock('@/lib/api', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
  },
  tokenStorage: {
    setAccessToken: vi.fn(),
    setRefreshToken: vi.fn(),
    getAccessToken: vi.fn(),
    getRefreshToken: vi.fn(),
    clearTokens: vi.fn(),
  },
  tenantStorage: {
    setTenant: vi.fn(),
    getTenant: vi.fn(),
    clearTenant: vi.fn(),
  },
}))

// Mock theme utilities
vi.mock('./theme', () => ({
  applyTheme: vi.fn(),
}))

// Mock color utilities
vi.mock('@/utils/colors', () => ({
  applyAccentToDOM: vi.fn(),
  DEFAULT_ACCENT_HEX: '#3b82f6',
  isValidHex: vi.fn().mockReturnValue(true),
}))

// Mock auth events
vi.mock('@/lib/auth-events', () => ({
  AUTH_EVENTS: {
    LOGOUT: 'auth:logout',
    SESSION_EXPIRED: 'auth:session-expired',
  },
}))

describe('useAuthStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset store state
    useAuthStore.setState({
      user: null,
      tenants: [],
      currentTenant: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,
    })

    // Reset API mocks
    vi.mocked(api.post).mockReset()
    vi.mocked(api.get).mockReset()
    vi.mocked(api.patch).mockReset()
  })

  describe('login', () => {
    it('sets user and tenant on successful login', async () => {
      const mockResponse = {
        data: {
          data: {
            user: {
              id: 'user-1',
              email: 'test@example.com',
              firstName: 'Test',
              lastName: 'User',
              preferences: {},
            },
            tenants: [
              {
                tenant: {
                  id: 'tenant-1',
                  name: 'Test Company',
                  slug: 'test-company',
                },
                role: { id: 'role-1', name: 'Owner' },
                isOwner: true,
              },
            ],
            accessToken: 'access-token-123',
            refreshToken: 'refresh-token-123',
          },
        },
      }

      vi.mocked(api.post).mockResolvedValueOnce(mockResponse)

      const store = useAuthStore.getState()
      await store.login({ email: 'test@example.com', password: 'password123' })

      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(true)
      expect(state.user?.email).toBe('test@example.com')
      expect(state.tenants).toHaveLength(1)
      expect(state.currentTenant?.name).toBe('Test Company')
    })

    it('calls API with correct credentials', async () => {
      const mockResponse = {
        data: {
          data: {
            user: { id: 'user-1', email: 'test@example.com', preferences: {} },
            tenants: [],
            accessToken: 'token',
            refreshToken: 'refresh',
          },
        },
      }

      vi.mocked(api.post).mockResolvedValueOnce(mockResponse)

      const store = useAuthStore.getState()
      await store.login({ email: 'test@example.com', password: 'password123' })

      expect(api.post).toHaveBeenCalledWith('/auth/login', {
        email: 'test@example.com',
        password: 'password123',
      })
    })

    it('throws error on failed login', async () => {
      vi.mocked(api.post).mockRejectedValueOnce(new Error('Invalid credentials'))

      const store = useAuthStore.getState()

      await expect(store.login({ email: 'test@example.com', password: 'wrong' })).rejects.toThrow('Invalid credentials')

      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(false)
      expect(state.isLoading).toBe(false)
    })
  })

  describe('register', () => {
    it('sets user and tenant on successful registration', async () => {
      const mockResponse = {
        data: {
          data: {
            user: {
              id: 'user-1',
              email: 'newuser@example.com',
              firstName: 'New',
              lastName: 'User',
              preferences: {},
            },
            tenant: {
              id: 'tenant-1',
              name: 'New Company',
              slug: 'new-company',
            },
            accessToken: 'access-token-123',
            refreshToken: 'refresh-token-123',
          },
        },
      }

      vi.mocked(api.post).mockResolvedValueOnce(mockResponse)

      const store = useAuthStore.getState()
      await store.register({
        email: 'newuser@example.com',
        password: 'password123',
        firstName: 'New',
        lastName: 'User',
        tenantName: 'New Company',
      })

      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(true)
      expect(state.user?.email).toBe('newuser@example.com')
      expect(state.currentTenant?.name).toBe('New Company')
    })
  })

  describe('logout', () => {
    it('clears user and tenant state', () => {
      // Set initial authenticated state
      useAuthStore.setState({
        user: { id: 'user-1', email: 'test@example.com' } as any,
        tenants: [{ tenant: { id: 'tenant-1' } } as any],
        currentTenant: { id: 'tenant-1' } as any,
        isAuthenticated: true,
      })

      vi.mocked(api.post).mockResolvedValueOnce({ data: {} })

      const store = useAuthStore.getState()
      store.logout()

      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(false)
      expect(state.user).toBeNull()
      expect(state.tenants).toEqual([])
      expect(state.currentTenant).toBeNull()
    })
  })

  describe('checkAuth', () => {
    it('restores user state from valid token', async () => {
      const mockResponse = {
        data: {
          data: {
            user: {
              id: 'user-1',
              email: 'test@example.com',
              preferences: {},
            },
            tenants: [
              {
                tenant: {
                  id: 'tenant-1',
                  name: 'Test Company',
                  slug: 'test-company',
                },
                role: { id: 'role-1', name: 'Owner' },
                isOwner: true,
              },
            ],
          },
        },
      }

      vi.mocked(api.get).mockResolvedValueOnce(mockResponse)

      const { tokenStorage } = await import('@/lib/api')
      vi.mocked(tokenStorage.getAccessToken).mockReturnValue('valid-token')

      const store = useAuthStore.getState()
      await store.checkAuth()

      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(true)
      expect(state.user?.email).toBe('test@example.com')
    })

    it('clears state on invalid token', async () => {
      vi.mocked(api.get).mockRejectedValueOnce(new Error('Unauthorized'))

      const { tokenStorage } = await import('@/lib/api')
      vi.mocked(tokenStorage.getAccessToken).mockReturnValue('invalid-token')

      const store = useAuthStore.getState()
      await store.checkAuth()

      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(false)
      expect(state.user).toBeNull()
    })

    it('does nothing when no token exists', async () => {
      const { tokenStorage } = await import('@/lib/api')
      vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null)

      const store = useAuthStore.getState()
      await store.checkAuth()

      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(false)
      expect(api.get).not.toHaveBeenCalled()
    })
  })

  describe('refreshToken', () => {
    it('throws error when no refresh token exists', async () => {
      const { tokenStorage } = await import('@/lib/api')
      vi.mocked(tokenStorage.getRefreshToken).mockReturnValue(null)

      const store = useAuthStore.getState()

      await expect(store.refreshToken()).rejects.toThrow('No refresh token')
    })
  })

  describe('updateProfile', () => {
    it('updates user state on successful update', async () => {
      const mockResponse = {
        data: {
          data: {
            user: {
              id: 'user-1',
              email: 'test@example.com',
              firstName: 'Updated',
              lastName: 'Name',
              preferences: {},
            },
          },
        },
      }

      vi.mocked(api.patch).mockResolvedValueOnce(mockResponse)

      useAuthStore.setState({
        user: { id: 'user-1', email: 'test@example.com' } as any,
        isAuthenticated: true,
      })

      const store = useAuthStore.getState()
      await store.updateProfile({ firstName: 'Updated', lastName: 'Name' })

      const state = useAuthStore.getState()
      expect(state.user?.firstName).toBe('Updated')
      expect(state.user?.lastName).toBe('Name')
    })
  })

  describe('setCurrentTenant', () => {
    it('updates current tenant', () => {
      const newTenant = {
        id: 'tenant-2',
        name: 'New Tenant',
        slug: 'new-tenant',
        type: 'client' as const,
        isActive: true,
        companyName: null,
      }

      const store = useAuthStore.getState()
      store.setCurrentTenant(newTenant)

      const state = useAuthStore.getState()
      expect(state.currentTenant).toEqual(newTenant)
    })
  })
})
