/**
 * Unsubscribe Routes
 *
 * Provides public endpoints for email unsubscription.
 * Implements RFC 8058 One-Click Unsubscribe.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import jwt from 'jsonwebtoken'
import { prisma } from '../../config/index.js'
import { env } from '../../config/env.js'
import { consentService } from './consent.service.js'
import { logger } from '../../utils/logger.js'

const UNSUBSCRIBE_SECRET = env.JWT_SECRET || 'unsubscribe-secret'

export interface UnsubscribeToken {
  tenantId: string
  contactId: string
  email: string
  sequenceId?: string
}

/**
 * Generate unsubscribe token (JWT)
 */
export function generateUnsubscribeToken(data: UnsubscribeToken): string {
  return jwt.sign(data, UNSUBSCRIBE_SECRET, { expiresIn: '30d' })
}

/**
 * Verify unsubscribe token
 */
export function verifyUnsubscribeToken(token: string): UnsubscribeToken | null {
  try {
    return jwt.verify(token, UNSUBSCRIBE_SECRET) as UnsubscribeToken
  } catch {
    return null
  }
}

/**
 * Generate unsubscribe URL
 */
export function generateUnsubscribeUrl(data: UnsubscribeToken): string {
  const token = generateUnsubscribeToken(data)
  const baseUrl = env.FRONTEND_URL || 'http://localhost:3000'
  return `${baseUrl}/unsubscribe?token=${token}`
}

/**
 * Generate List-Unsubscribe header value
 */
export function generateListUnsubscribeHeader(data: UnsubscribeToken): string {
  const unsubscribeUrl = generateUnsubscribeUrl(data)
  return `<${unsubscribeUrl}>`
}

export async function unsubscribeRoutes(app: FastifyInstance) {
  // One-click unsubscribe (POST) - RFC 8058 compliant
  app.post('/unsubscribe', async (request: FastifyRequest<{ Body: { token: string } }>, reply: FastifyReply) => {
    const { token } = request.body

    if (!token) {
      return reply.status(400).send({
        success: false,
        error: 'Missing token',
      })
    }

    const decoded = verifyUnsubscribeToken(token)
    if (!decoded) {
      return reply.status(400).send({
        success: false,
        error: 'Invalid or expired unsubscribe link',
      })
    }

    try {
      await consentService.revokeEmailConsent({
        tenantId: decoded.tenantId,
        contactId: decoded.contactId,
        reason: 'One-click unsubscribe',
        source: 'one-click',
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      })

      logger.info({ contactId: decoded.contactId, email: decoded.email }, 'One-click unsubscribe successful')

      return reply.send({
        success: true,
        message: 'Successfully unsubscribed',
      })
    } catch (error) {
      logger.error({ error, token: decoded }, 'Unsubscribe failed')
      return reply.status(500).send({
        success: false,
        error: 'Failed to process unsubscribe request',
      })
    }
  })

  // Unsubscribe landing page data (GET)
  app.get('/unsubscribe', async (request: FastifyRequest<{ Querystring: { token: string } }>, reply: FastifyReply) => {
    const { token } = request.query

    if (!token) {
      return reply.status(400).send({
        success: false,
        error: 'Missing token',
      })
    }

    const decoded = verifyUnsubscribeToken(token)
    if (!decoded) {
      return reply.status(400).send({
        success: false,
        error: 'Invalid or expired unsubscribe link',
      })
    }

    try {
      const contact = await prisma.contact.findFirst({
        where: { id: decoded.contactId, tenantId: decoded.tenantId },
        select: {
          email: true,
          firstName: true,
          unsubscribedAt: true,
        },
      })

      if (!contact) {
        return reply.status(404).send({
          success: false,
          error: 'Contact not found',
        })
      }

      const tenant = await prisma.tenant.findUnique({
        where: { id: decoded.tenantId },
        select: {
          name: true,
          companyName: true,
          privacyPolicyUrl: true,
        },
      })

      return reply.send({
        success: true,
        data: {
          email: contact.email,
          firstName: contact.firstName,
          companyName: tenant?.companyName || tenant?.name,
          privacyPolicyUrl: tenant?.privacyPolicyUrl,
          alreadyUnsubscribed: !!contact.unsubscribedAt,
        },
      })
    } catch (error) {
      logger.error({ error }, 'Failed to get unsubscribe page data')
      return reply.status(500).send({
        success: false,
        error: 'Failed to load unsubscribe page',
      })
    }
  })

  // Unsubscribe with reason (POST with optional reason)
  app.post(
    '/unsubscribe/with-reason',
    async (request: FastifyRequest<{ Body: { token: string; reason?: string } }>, reply: FastifyReply) => {
      const { token, reason } = request.body

      if (!token) {
        return reply.status(400).send({
          success: false,
          error: 'Missing token',
        })
      }

      const decoded = verifyUnsubscribeToken(token)
      if (!decoded) {
        return reply.status(400).send({
          success: false,
          error: 'Invalid or expired unsubscribe link',
        })
      }

      try {
        await consentService.revokeEmailConsent({
          tenantId: decoded.tenantId,
          contactId: decoded.contactId,
          reason: reason || 'Unsubscribed via link',
          source: 'unsubscribe_page',
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        })

        logger.info(
          { contactId: decoded.contactId, email: decoded.email, reason },
          'Unsubscribe with reason successful'
        )

        return reply.send({
          success: true,
          message: 'Successfully unsubscribed',
        })
      } catch (error) {
        logger.error({ error }, 'Unsubscribe with reason failed')
        return reply.status(500).send({
          success: false,
          error: 'Failed to process unsubscribe request',
        })
      }
    }
  )

  // List-Unsubscribe header handler (for email clients like Gmail)
  app.post('/unsubscribe/list', async (request: FastifyRequest, reply: FastifyReply) => {
    // Handle List-Unsubscribe POST requests from email clients
    // The token should be in the POST body
    const body = request.body as Record<string, string>
    const token = body?.['List-Unsubscribe'] || body?.token

    if (!token) {
      return reply.status(400).send({
        success: false,
        error: 'Missing token',
      })
    }

    const decoded = verifyUnsubscribeToken(token)
    if (!decoded) {
      return reply.status(400).send({
        success: false,
        error: 'Invalid token',
      })
    }

    try {
      await consentService.revokeEmailConsent({
        tenantId: decoded.tenantId,
        contactId: decoded.contactId,
        reason: 'List-Unsubscribe header (email client)',
        source: 'list-unsubscribe',
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      })

      logger.info({ contactId: decoded.contactId, email: decoded.email }, 'List-Unsubscribe successful')

      return reply.send({ success: true })
    } catch (error) {
      logger.error({ error }, 'List-Unsubscribe failed')
      return reply.status(500).send({
        success: false,
        error: 'Failed to process unsubscribe',
      })
    }
  })
}

export default unsubscribeRoutes
