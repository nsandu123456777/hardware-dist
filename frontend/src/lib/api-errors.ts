/**
 * API Error Handling Module
 *
 * Provides centralized error handling utilities for API responses.
 * This module enhances axios errors with parsed API error information
 * and provides utilities to extract user-friendly error messages.
 *
 * Architecture:
 * - api.ts interceptor enhances errors with parsed API response data
 * - Components use getApiErrorMessage() to extract user-friendly messages
 * - Works with any error type (axios, standard Error, unknown)
 *
 * Backend error format (from utils/errors.ts):
 * {
 *   success: false,
 *   error: { code: string, message: string, details?: unknown }
 * }
 *
 * @module lib/api-errors
 */

import type { AxiosError } from 'axios'
import type { ApiErrorResponse } from '@/types/api'

/**
 * Error codes returned by the backend API
 * Maps to AppError subclasses in backend/src/utils/errors.ts
 */
export const API_ERROR_CODES = {
  NOT_FOUND: 'NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  CONFLICT: 'CONFLICT',
  TENANT_ERROR: 'TENANT_ERROR',
} as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES]

/**
 * Enhanced axios error with parsed API error information
 * Attached by the response interceptor in api.ts
 */
export interface EnhancedAxiosError extends AxiosError<ApiErrorResponse> {
  /** Parsed error message from API response */
  apiMessage?: string
  /** Parsed error code from API response */
  apiCode?: ApiErrorCode | string
  /** Correlation ID for request tracing (attached by response interceptor) */
  correlationId?: string
}

/**
 * Type guard to check if an error is an enhanced axios error with API info
 */
export function isEnhancedApiError(error: unknown): error is EnhancedAxiosError {
  return (
    error !== null &&
    typeof error === 'object' &&
    'apiMessage' in error &&
    typeof (error as EnhancedAxiosError).apiMessage === 'string'
  )
}

/**
 * Type guard to check if an error is an axios error
 */
export function isAxiosError(error: unknown): error is AxiosError<ApiErrorResponse> {
  return (
    error !== null &&
    typeof error === 'object' &&
    'isAxiosError' in error &&
    (error as AxiosError).isAxiosError === true
  )
}

/**
 * Extract the user-friendly error message from any error type
 *
 * Priority order:
 * 1. Enhanced error apiMessage (set by interceptor)
 * 2. Axios response data error message
 * 3. Standard Error message
 * 4. Fallback message
 *
 * @param error - Any error (axios, Error, unknown)
 * @param fallback - Message to return if no specific message found
 * @returns User-friendly error message
 *
 * @example
 * ```typescript
 * try {
 *   await createGroup.mutateAsync(data)
 * } catch (error) {
 *   toast.error(getApiErrorMessage(error, 'Failed to create group'))
 * }
 * ```
 */
export function getApiErrorMessage(error: unknown, fallback = 'An error occurred'): string {
  // Check for enhanced error with pre-parsed message (set by interceptor)
  if (isEnhancedApiError(error) && error.apiMessage) {
    return error.apiMessage
  }

  // Check for axios error with response data
  if (isAxiosError(error)) {
    // Try to get the API error message from the response
    const apiMessage = error.response?.data?.error?.message
    if (apiMessage) {
      return apiMessage
    }
    // Don't fall through to generic Error.message for axios errors
    // as it's just "Request failed with status code XXX"
    return fallback
  }

  // Check for standard Error (non-axios)
  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

/**
 * Extract the error code from an API error
 *
 * @param error - Any error
 * @returns API error code or undefined
 */
export function getApiErrorCode(error: unknown): ApiErrorCode | string | undefined {
  if (isEnhancedApiError(error)) {
    return error.apiCode
  }

  if (isAxiosError(error) && error.response?.data?.error?.code) {
    return error.response.data.error.code
  }

  return undefined
}

/**
 * Check if an error is a specific API error code
 *
 * @param error - Any error
 * @param code - Expected error code
 * @returns True if error matches the code
 *
 * @example
 * ```typescript
 * if (isApiErrorCode(error, 'CONFLICT')) {
 *   // Handle duplicate name error specifically
 * }
 * ```
 */
export function isApiErrorCode(error: unknown, code: ApiErrorCode | string): boolean {
  return getApiErrorCode(error) === code
}

/**
 * Enhance an axios error with parsed API response information
 * Called by the response interceptor in api.ts
 *
 * @param error - Axios error to enhance
 * @returns The same error with apiMessage and apiCode attached
 */
export function enhanceAxiosError(error: AxiosError<ApiErrorResponse>): EnhancedAxiosError {
  const enhanced = error as EnhancedAxiosError
  const apiError = error.response?.data?.error

  if (apiError?.message) {
    enhanced.apiMessage = apiError.message
  }
  if (apiError?.code) {
    enhanced.apiCode = apiError.code
  }

  return enhanced
}
