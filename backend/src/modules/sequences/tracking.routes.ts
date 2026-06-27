/**
 * Sequence Email Tracking Routes
 *
 * These endpoints handle email tracking:
 * - Open tracking via 1x1 transparent pixel
 * - Click tracking via redirect
 *
 * Note: These endpoints are public (no auth required) as they're
 * embedded in emails sent to external recipients.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { sequenceTrackingService } from './tracking.service.js'
import { logger } from '../../utils/logger.js'

// 1x1 transparent GIF (base64 encoded)
const TRACKING_PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

export async function trackingRoutes(app: FastifyInstance) {
  /**
   * GET /sequences/track/open/:emailId
   *
   * Returns a 1x1 transparent GIF and records the email open.
   * Called when the email client loads the tracking pixel image.
   */
  app.get(
    '/track/open/:emailId',
    async (request: FastifyRequest<{ Params: { emailId: string } }>, reply: FastifyReply) => {
      const { emailId } = request.params

      // Record open asynchronously (don't block response)
      setImmediate(async () => {
        try {
          await sequenceTrackingService.recordOpen(emailId)
        } catch (error) {
          logger.error(
            { emailId, error: error instanceof Error ? error.message : error },
            'Failed to record email open'
          )
        }
      })

      // Return tracking pixel immediately with cache-busting headers
      return reply
        .header('Content-Type', 'image/gif')
        .header('Content-Length', TRACKING_PIXEL.length)
        .header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
        .header('Pragma', 'no-cache')
        .header('Expires', '0')
        .send(TRACKING_PIXEL)
    }
  )

  /**
   * GET /sequences/track/click/:emailId
   *
   * Records the click and redirects to the original URL.
   * All links in sequence emails are wrapped with this endpoint.
   */
  app.get(
    '/track/click/:emailId',
    async (
      request: FastifyRequest<{
        Params: { emailId: string }
        Querystring: { url?: string }
      }>,
      reply: FastifyReply
    ) => {
      const { emailId } = request.params
      const { url } = request.query

      if (!url) {
        logger.warn({ emailId }, 'Click tracking request missing URL')
        return reply.status(400).send({ error: 'Missing URL parameter' })
      }

      // Record click asynchronously
      setImmediate(async () => {
        try {
          await sequenceTrackingService.recordClick(emailId, url)
        } catch (error) {
          logger.error(
            { emailId, url, error: error instanceof Error ? error.message : error },
            'Failed to record email click'
          )
        }
      })

      // Redirect to original URL immediately
      try {
        const decodedUrl = decodeURIComponent(url)

        // Basic URL validation to prevent open redirect attacks
        if (!decodedUrl.startsWith('http://') && !decodedUrl.startsWith('https://')) {
          logger.warn({ emailId, url: decodedUrl }, 'Invalid redirect URL scheme')
          return reply.status(400).send({ error: 'Invalid URL' })
        }

        return reply.redirect(302, decodedUrl)
      } catch (error) {
        logger.error(
          { emailId, url, error: error instanceof Error ? error.message : error },
          'Failed to decode redirect URL'
        )
        return reply.status(400).send({ error: 'Invalid URL encoding' })
      }
    }
  )

  /**
   * GET /sequences/track/health
   *
   * Health check endpoint for tracking service
   */
  app.get('/track/health', async (_request, reply) => {
    return reply.send({
      status: 'ok',
      service: 'sequence-tracking',
      timestamp: new Date().toISOString(),
    })
  })
}
