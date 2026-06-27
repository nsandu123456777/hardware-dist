/**
 * Centralized error handling utilities.
 *
 * Provides consistent error message extraction across the application,
 * supporting Axios errors, standard Error objects, and unknown types.
 *
 * @module utils/errors
 */

import { isAxiosError } from 'axios'

/**
 * Shape of API error responses from the backend.
 */
interface ApiErrorResponse {
  message?: string
  error?: string
  errors?: Array<{ message: string }>
}

/**
 * Extract a user-friendly error message from any error type.
 *
 * Handles:
 * - Axios errors with response data
 * - Standard Error objects
 * - Unknown error types
 *
 * @param error - The caught error (unknown type)
 * @param fallback - Default message if extraction fails
 * @returns User-friendly error message
 *
 * @example
 * try {
 *   await api.post('/endpoint', data)
 * } catch (error) {
 *   toast.error(getErrorMessage(error, 'Failed to save'))
 * }
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data
    if (data?.message) return data.message
    if (data?.error) return data.error
    if (data?.errors?.[0]?.message) return data.errors[0].message
    if (error.message) return error.message
  }

  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === 'string') {
    return error
  }

  return fallback
}

/**
 * Check if an error is a network/connection error.
 *
 * @param error - The caught error
 * @returns True if it's a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (isAxiosError(error)) {
    return !error.response && error.code !== 'ECONNABORTED'
  }
  return false
}

/**
 * Check if an error is a timeout error.
 *
 * @param error - The caught error
 * @returns True if it's a timeout error
 */
export function isTimeoutError(error: unknown): boolean {
  if (isAxiosError(error)) {
    return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
  }
  return false
}

/**
 * Check if an error is an authentication error (401).
 *
 * @param error - The caught error
 * @returns True if it's a 401 error
 */
export function isAuthError(error: unknown): boolean {
  if (isAxiosError(error)) {
    return error.response?.status === 401
  }
  return false
}

/**
 * Check if an error is a forbidden error (403).
 *
 * @param error - The caught error
 * @returns True if it's a 403 error
 */
export function isForbiddenError(error: unknown): boolean {
  if (isAxiosError(error)) {
    return error.response?.status === 403
  }
  return false
}

/**
 * Check if an error is a not found error (404).
 *
 * @param error - The caught error
 * @returns True if it's a 404 error
 */
export function isNotFoundError(error: unknown): boolean {
  if (isAxiosError(error)) {
    return error.response?.status === 404
  }
  return false
}

/**
 * Check if an error is a validation error (400/422).
 *
 * @param error - The caught error
 * @returns True if it's a validation error
 */
export function isValidationError(error: unknown): boolean {
  if (isAxiosError(error)) {
    const status = error.response?.status
    return status === 400 || status === 422
  }
  return false
}
