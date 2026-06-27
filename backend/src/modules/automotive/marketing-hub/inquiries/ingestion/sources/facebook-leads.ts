/**
 * Facebook Lead Ads Source Handler
 * Handles lead ads from Facebook/Instagram
 */

import { createHmac } from 'crypto'
import { prisma } from '../../../../../../config/database.js'
import { logger } from '../../../../../../utils/logger.js'
import type { FastifyRequest, FastifyReply } from 'fastify'
import { facebookLeadWebhookSchema, type FacebookLeadWebhook } from '../../inquiry.schema.js'
import { facebookLeadNormalizer, type NormalizedInquiry } from '../normalizer.js'

/**
 * Facebook webhook verification (GET request)
 * Facebook sends this to verify the endpoint
 */
export async function handleFacebookVerification(
  request: FastifyRequest<{
    Querystring: {
      'hub.mode'?: string
      'hub.verify_token'?: string
      'hub.challenge'?: string
    }
  }>,
  reply: FastifyReply
): Promise<void> {
  const mode = request.query['hub.mode']
  const token = request.query['hub.verify_token']
  const challenge = request.query['hub.challenge']

  logger.info({ mode, hasToken: !!token }, 'Facebook verification request')

  if (mode === 'subscribe') {
    // Look up verify token from config
    const config = await prisma.marketingHubConfig.findFirst({
      where: {
        tenantId: { not: undefined },
        config: {
          path: ['facebookWebhookVerifyToken'],
          equals: token,
        },
      },
    })

    if (config) {
      logger.info('Facebook webhook verified')
      reply.status(200).send(challenge)
      return
    }
  }

  reply.status(403).send('Forbidden')
}

/**
 * Facebook webhook handler (POST request)
 * Receives lead data from Facebook Lead Ads
 */
export async function handleFacebookLeadWebhook(
  request: FastifyRequest<{
    Body: FacebookLeadWebhook
    Headers: {
      'x-hub-signature-256'?: string
    }
  }>,
  reply: FastifyReply
): Promise<void> {
  const startTime = Date.now()

  try {
    // Verify signature
    const signature = request.headers['x-hub-signature-256']
    const isValid = await verifySignature(JSON.stringify(request.body), signature)

    if (!isValid) {
      logger.warn('Invalid Facebook webhook signature')
      reply.status(401).send({ error: 'Invalid signature' })
      return
    }

    // Validate payload structure
    const parseResult = facebookLeadWebhookSchema.safeParse(request.body)
    if (!parseResult.success) {
      logger.warn(
        {
          errors: parseResult.error.errors,
        },
        'Invalid Facebook webhook payload'
      )

      // Still return 200 to avoid Facebook retries
      reply.status(200).send({ status: 'invalid_payload' })
      return
    }

    const payload = parseResult.data

    // Process each entry (usually just one)
    const results: Array<{
      leadId: string
      status: string
      normalized?: NormalizedInquiry
    }> = []

    for (const entry of payload.entry) {
      for (const change of entry.changes) {
        if (change.field !== 'leadgen') continue

        const leadgenId = change.value.leadgen_id
        const pageId = change.value.page_id

        // Find tenant by page ID mapping
        const tenantMapping = await findTenantByPageId(pageId)
        if (!tenantMapping) {
          logger.warn({ pageId }, 'No tenant mapping for Facebook page')
          results.push({ leadId: leadgenId, status: 'unmapped_page' })
          continue
        }

        // Check for duplicate
        const isDuplicate = await checkDuplicate(tenantMapping.tenantId, leadgenId)
        if (isDuplicate) {
          logger.info({ leadgenId }, 'Duplicate Facebook lead, ignoring')
          results.push({ leadId: leadgenId, status: 'duplicate' })
          continue
        }

        // Normalize the lead
        const normalized = facebookLeadNormalizer.normalize(payload)

        results.push({
          leadId: leadgenId,
          status: 'received',
          normalized: {
            ...normalized,
            // Add tenant context for further processing
          } as NormalizedInquiry & { tenantId?: string; branchId?: string },
        })

        // Store normalized data with tenant context
        ;(results[results.length - 1].normalized as { tenantId?: string; branchId?: string }).tenantId =
          tenantMapping.tenantId
        ;(results[results.length - 1].normalized as { tenantId?: string; branchId?: string }).branchId =
          tenantMapping.branchId
      }
    }

    reply.status(200).send({
      status: 'processed',
      results,
      processingTime: Date.now() - startTime,
    })
  } catch (error) {
    logger.error({ err: error }, 'Facebook webhook error')
    // Return 200 to avoid Facebook retries
    reply.status(200).send({ status: 'error' })
  }
}

/**
 * Verify Facebook webhook signature
 */
async function verifySignature(body: string, signature?: string): Promise<boolean> {
  if (!signature) return false

  // Get app secret from config
  const appSecret = process.env.FACEBOOK_APP_SECRET
  if (!appSecret) {
    logger.warn('FACEBOOK_APP_SECRET not configured')
    return false
  }

  const expectedSignature = `sha256=${createHmac('sha256', appSecret).update(body).digest('hex')}`

  return signature === expectedSignature
}

/**
 * Find tenant by Facebook page ID
 */
async function findTenantByPageId(pageId: string): Promise<{
  tenantId: string
  branchId?: string
} | null> {
  const config = await prisma.marketingHubConfig.findFirst({
    where: {
      tenantId: { not: undefined },
      config: {
        path: ['facebookPageMapping', pageId],
        not: undefined,
      },
    },
    select: {
      tenantId: true,
      branchId: true,
      config: true,
    },
  })

  if (!config) return null

  return {
    tenantId: config.tenantId,
    branchId:
      config.branchId ??
      (config.config as { facebookPageMapping?: Record<string, string> })?.facebookPageMapping?.[pageId],
  }
}

/**
 * Check for duplicate Facebook lead
 */
async function checkDuplicate(tenantId: string, leadgenId: string): Promise<boolean> {
  const existing = await prisma.marketingHubInquiry.findFirst({
    where: {
      tenantId,
      source: 'facebook_leads',
      sourceId: leadgenId,
    },
    select: { id: true },
  })

  return !!existing
}

export { type NormalizedInquiry }
