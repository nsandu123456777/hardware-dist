/**
 * Development-only logging utility
 *
 * Provides console logging methods that are only active in development mode.
 * In production builds, these calls are effectively no-ops and get tree-shaken.
 *
 * Usage:
 *   import { devLog } from '@/lib/devLog'
 *   devLog.debug('[WebSocket] Connected')
 *   devLog.log('Some debug info', { data })
 */

/* eslint-disable no-console */

export const devLog = {
  debug: (...args: unknown[]): void => {
    if (import.meta.env.DEV) {
      console.debug(...args)
    }
  },

  log: (...args: unknown[]): void => {
    if (import.meta.env.DEV) {
      console.log(...args)
    }
  },

  info: (...args: unknown[]): void => {
    if (import.meta.env.DEV) {
      console.info(...args)
    }
  },

  table: (data: unknown): void => {
    if (import.meta.env.DEV) {
      console.table(data)
    }
  },

  group: (label: string): void => {
    if (import.meta.env.DEV) {
      console.group(label)
    }
  },

  groupEnd: (): void => {
    if (import.meta.env.DEV) {
      console.groupEnd()
    }
  },
}
