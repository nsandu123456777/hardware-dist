import pino from 'pino'
import { AsyncLocalStorage } from 'async_hooks'

// Async context for correlation ID
export const correlationContext = new AsyncLocalStorage<{ correlationId: string }>()

const baseLogger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => ({ level: label }),
  },
  mixin() {
    const context = correlationContext.getStore()
    return context ? { correlationId: context.correlationId } : {}
  },
})

export const logger = baseLogger
