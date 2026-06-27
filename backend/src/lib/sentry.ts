import * as Sentry from '@sentry/node'
import { correlationContext } from './logger.js'

export function initSentry() {
  if (!process.env.SENTRY_DSN) {
    console.warn('SENTRY_DSN not configured - error tracking disabled')
    return
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    beforeSend(event) {
      // Don't send events in development unless SENTRY_DSN is explicitly set
      if (process.env.NODE_ENV === 'development' && !process.env.SENTRY_DSN) {
        return null
      }

      // Include correlation ID in tags for request tracing
      const context = correlationContext.getStore()
      if (context) {
        event.tags = { ...event.tags, correlationId: context.correlationId }
      }

      return event
    },
  })
}

export { Sentry }
