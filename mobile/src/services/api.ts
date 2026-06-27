import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { API_URL } from '@/lib/constants'
import { tokenStorage } from './storage'
import { router } from 'expo-router'

// Create axios instance
export const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Track if we're currently refreshing
let isRefreshing = false
let refreshSubscribers: ((token: string) => void)[] = []

const subscribeTokenRefresh = (callback: (token: string) => void) => {
  refreshSubscribers.push(callback)
}

const onTokenRefreshed = (token: string) => {
  refreshSubscribers.forEach((callback) => callback(token))
  refreshSubscribers = []
}

// Request interceptor - add auth headers
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const accessToken = await tokenStorage.getAccessToken()
    const tenantId = await tokenStorage.getTenantId()

    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`
    }

    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId
    }

    // Debug logging
    console.log(`[API Request] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`)
    console.log('[API Request] TenantId:', tenantId || 'NONE')
    console.log('[API Request] HasToken:', !!accessToken)

    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => {
    console.log(`[API Response] ${response.config.url} - Status: ${response.status}`)
    return response
  },
  async (error: AxiosError) => {
    console.error(`[API Error] ${error.config?.url} - Status: ${error.response?.status}`)
    console.error('[API Error] Message:', error.message)
    console.error('[API Error] Response:', JSON.stringify(error.response?.data))

    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    // If 401 and we haven't retried yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Wait for token refresh
        return new Promise((resolve) => {
          subscribeTokenRefresh((token: string) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            resolve(api(originalRequest))
          })
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const refreshToken = await tokenStorage.getRefreshToken()

        if (!refreshToken) {
          throw new Error('No refresh token')
        }

        // Call refresh endpoint
        const response = await axios.post(`${API_URL}/auth/refresh`, {
          refreshToken,
        })

        const { accessToken: newAccessToken, refreshToken: newRefreshToken } = response.data.data

        // Store new tokens
        await tokenStorage.setTokens(newAccessToken, newRefreshToken)

        // Update header and retry
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`

        // Notify subscribers
        onTokenRefreshed(newAccessToken)

        isRefreshing = false

        return api(originalRequest)
      } catch (refreshError) {
        isRefreshing = false

        // Clear tokens and redirect to login
        await tokenStorage.clearAll()
        router.replace('/login')

        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)

// Helper to check if we're authenticated
export const isAuthenticated = async (): Promise<boolean> => {
  const token = await tokenStorage.getAccessToken()
  return !!token
}

/**
 * Refresh access token manually (for WebSocket re-auth)
 * Returns new access token or null if refresh fails
 */
export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await tokenStorage.getRefreshToken()
  if (!refreshToken) return null

  try {
    const response = await axios.post(`${API_URL}/auth/refresh`, {
      refreshToken,
    })

    const { accessToken, refreshToken: newRefreshToken } = response.data.data

    await tokenStorage.setTokens(accessToken, newRefreshToken)
    return accessToken
  } catch {
    return null
  }
}
