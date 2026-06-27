import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import axios from 'axios'
import { v4 as uuidv4 } from 'uuid'
import { dispatchLogout } from './auth-events'
import { devLog } from './devLog'
import { enhanceAxiosError } from './api-errors'
import type { ApiErrorResponse } from '@/types/api'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

// Create axios instance
export const api = axios.create({
  baseURL: `${API_URL}/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
  // Axios's default param serializer renders `undefined` values as the
  // literal string "undefined" in the URL (e.g. ?branchId=undefined). Our
  // zod validators then reject those as invalid UUIDs and the request 400s,
  // which TanStack Query retries — pages with optional filters hang.
  // This serializer strips undefined / null so optional filters are simply
  // omitted, and handles arrays the conventional way (one entry per value).
  paramsSerializer: {
    serialize: (params) => {
      const usp = new URLSearchParams()
      for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v === null) continue
        if (Array.isArray(v)) {
          for (const item of v) {
            if (item !== undefined && item !== null) usp.append(k, String(item))
          }
        } else {
          usp.append(k, String(v))
        }
      }
      return usp.toString()
    },
  },
})

// Storage keys
const TOKEN_KEY = 'zorah_access_token'
const REFRESH_TOKEN_KEY = 'zorah_refresh_token'
const TENANT_KEY = 'zorah_current_tenant'

// Token management
export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(TOKEN_KEY),
  setAccessToken: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  setRefreshToken: (token: string) => localStorage.setItem(REFRESH_TOKEN_KEY, token),
  clearTokens: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  },
}

// Tenant management
export const tenantStorage = {
  getTenant: () => {
    const tenant = localStorage.getItem(TENANT_KEY)
    return tenant ? JSON.parse(tenant) : null
  },
  setTenant: (tenant: { id: string; slug: string }) => {
    localStorage.setItem(TENANT_KEY, JSON.stringify(tenant))
  },
  clearTenant: () => localStorage.removeItem(TENANT_KEY),
}

// Request interceptor - add auth headers and correlation ID
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStorage.getAccessToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    const tenant = tenantStorage.getTenant()
    if (tenant?.id) {
      config.headers['X-Tenant-ID'] = tenant.id
    }

    // Add correlation ID for request tracing
    const correlationId = (config.headers['X-Request-ID'] as string) || uuidv4()
    config.headers['X-Request-ID'] = correlationId

    // Store for error reporting
    sessionStorage.setItem('lastCorrelationId', correlationId)

    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor - handle errors and token refresh
let isRefreshing = false
let failedQueue: Array<{
  resolve: (value?: unknown) => void
  reject: (reason?: unknown) => void
}> = []

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token)
    }
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => {
    // Log correlation ID for debugging
    const correlationId = response.headers['x-request-id']
    if (correlationId) {
      devLog.debug('Request completed:', correlationId)
    }
    return response
  },
  async (error: AxiosError<ApiErrorResponse>) => {
    // Enhance error with parsed API response data for easier access downstream
    const enhancedError = enhanceAxiosError(error)

    // Include correlation ID in error for debugging
    const correlationId =
      error.response?.headers?.['x-request-id'] || (error.config?.headers?.['X-Request-ID'] as string)

    if (correlationId) {
      // Attach correlation ID to error object for UI display
      enhancedError.correlationId = correlationId
      if (import.meta.env.DEV) {
        console.error('Request failed:', correlationId, error.message)
      }
    }

    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean
    }

    // Handle 401 errors - but NOT for auth endpoints (login, register, etc.)
    const isAuthEndpoint = originalRequest.url?.startsWith('/auth/')
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        // If already refreshing, queue the request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return api(originalRequest)
          })
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const refreshToken = tokenStorage.getRefreshToken()

      if (!refreshToken) {
        // No refresh token - clear all auth state and redirect to login
        // Dispatch event so all stores (auth, future partner/workspace) can clear state
        tokenStorage.clearTokens()
        tenantStorage.clearTenant()
        dispatchLogout('no_refresh_token')
        window.location.href = '/login'
        return Promise.reject(error)
      }

      try {
        const response = await axios.post(`${API_URL}/v1/auth/refresh`, {
          refreshToken,
        })

        const { accessToken, refreshToken: newRefreshToken } = response.data.data

        tokenStorage.setAccessToken(accessToken)
        tokenStorage.setRefreshToken(newRefreshToken)

        api.defaults.headers.common.Authorization = `Bearer ${accessToken}`
        originalRequest.headers.Authorization = `Bearer ${accessToken}`

        processQueue(null, accessToken)

        return api(originalRequest)
      } catch (refreshError) {
        // Token refresh failed - clear all auth state and redirect to login
        // Dispatch event so all stores (auth, future partner/workspace) can clear state
        processQueue(refreshError as Error, null)
        tokenStorage.clearTokens()
        tenantStorage.clearTenant()
        dispatchLogout('refresh_failed')
        window.location.href = '/login'
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(enhancedError)
  }
)

/**
 * Refresh access token manually (for WebSocket re-auth)
 * Returns new access token or null if refresh fails
 */
export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenStorage.getRefreshToken()
  if (!refreshToken) return null

  try {
    const response = await axios.post(`${API_URL}/v1/auth/refresh`, {
      refreshToken,
    })

    const { accessToken, refreshToken: newRefreshToken } = response.data.data

    tokenStorage.setAccessToken(accessToken)
    tokenStorage.setRefreshToken(newRefreshToken)
    api.defaults.headers.common.Authorization = `Bearer ${accessToken}`

    return accessToken
  } catch {
    return null
  }
}

export default api
