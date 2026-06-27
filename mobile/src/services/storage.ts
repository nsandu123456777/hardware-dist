import * as SecureStore from 'expo-secure-store'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { STORAGE_KEYS } from '@/lib/constants'

// Secure storage for sensitive data (tokens)
// Falls back to AsyncStorage if SecureStore fails (common in Expo Go)
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const value = await SecureStore.getItemAsync(key)
      if (value !== null) return value
      // Fallback to AsyncStorage
      return await AsyncStorage.getItem(key)
    } catch (error) {
      // SecureStore failed, use AsyncStorage fallback
      try {
        return await AsyncStorage.getItem(key)
      } catch {
        return null
      }
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    // Guard against null/undefined values
    if (value === null || value === undefined) {
      console.warn(`Attempted to store null/undefined for key: ${key}`)
      return
    }
    try {
      await SecureStore.setItemAsync(key, value)
    } catch (error) {
      // SecureStore failed, use AsyncStorage fallback
      console.warn('SecureStore unavailable, using AsyncStorage fallback')
      await AsyncStorage.setItem(key, value)
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key)
    } catch (error) {
      // Ignore SecureStore errors
    }
    // Also remove from AsyncStorage fallback
    try {
      await AsyncStorage.removeItem(key)
    } catch {
      // Ignore
    }
  },
}

// Token management
export const tokenStorage = {
  async getAccessToken(): Promise<string | null> {
    return secureStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)
  },

  async setAccessToken(token: string): Promise<void> {
    return secureStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token)
  },

  async getRefreshToken(): Promise<string | null> {
    return secureStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
  },

  async setRefreshToken(token: string): Promise<void> {
    return secureStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token)
  },

  async getTenantId(): Promise<string | null> {
    return secureStorage.getItem(STORAGE_KEYS.TENANT_ID)
  },

  async setTenantId(tenantId: string): Promise<void> {
    return secureStorage.setItem(STORAGE_KEYS.TENANT_ID, tenantId)
  },

  async getUserId(): Promise<string | null> {
    return secureStorage.getItem(STORAGE_KEYS.USER_ID)
  },

  async setUserId(userId: string): Promise<void> {
    return secureStorage.setItem(STORAGE_KEYS.USER_ID, userId)
  },

  async clearAll(): Promise<void> {
    await Promise.all([
      secureStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN),
      secureStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN),
      secureStorage.removeItem(STORAGE_KEYS.TENANT_ID),
      secureStorage.removeItem(STORAGE_KEYS.USER_ID),
    ])
  },

  async setTokens(accessToken: string, refreshToken: string): Promise<void> {
    await Promise.all([this.setAccessToken(accessToken), this.setRefreshToken(refreshToken)])
  },
}

// Biometric settings
export const biometricStorage = {
  async isEnabled(): Promise<boolean> {
    const value = await secureStorage.getItem(STORAGE_KEYS.BIOMETRIC_ENABLED)
    return value === 'true'
  },

  async setEnabled(enabled: boolean): Promise<void> {
    await secureStorage.setItem(STORAGE_KEYS.BIOMETRIC_ENABLED, enabled ? 'true' : 'false')
  },
}
