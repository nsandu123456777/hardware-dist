/**
 * Centralized logging utility for the Zorah CRM backend.
 *
 * This module provides a consistent logging interface that:
 * - Uses pino (via Fastify) for structured JSON logging in production
 * - Provides human-readable output in development
 * - Never logs sensitive data (passwords, tokens, etc.)
 * - Supports log levels: trace, debug, info, warn, error, fatal
 *
 * Usage:
 *   import { logger } from '../utils/logger.js';
 *   logger.info({ userId }, 'User logged in');
 *   logger.error({ err }, 'Failed to process request');
 */

import pino from 'pino'
import { env } from '../config/env.js'

// Configure pino based on environment
const pinoConfig: pino.LoggerOptions = {
  level: env.NODE_ENV === 'development' ? 'debug' : 'info',

  // Redact sensitive fields from logs
  redact: {
    paths: [
      'password',
      'passwordHash',
      'token',
      'accessToken',
      'refreshToken',
      'resetToken',
      'authorization',
      'cookie',
      'req.headers.authorization',
      'req.headers.cookie',
    ],
    censor: '[REDACTED]',
  },

  // Use pretty printing in development
  transport:
    env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname',
          },
        }
      : undefined,

  // Add base context
  base: {
    service: 'zorah-crm-api',
    env: env.NODE_ENV,
  },
}

// Create the logger instance
export const logger = pino(pinoConfig)

// Export child logger factory for request-scoped logging
export function createRequestLogger(requestId: string, tenantId?: string) {
  return logger.child({
    requestId,
    ...(tenantId && { tenantId }),
  })
}

// Export typed log levels for convenience
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal'
