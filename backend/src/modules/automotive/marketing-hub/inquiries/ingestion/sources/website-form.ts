/**
 * Website Form Source Handler
 * Handles inquiries from website forms
 */

import { prisma } from '../../../../../../config/database.js'
import { logger } from '../../../../../../utils/logger.js'
import type { FastifyRequest, FastifyReply } from 'fastify'
import { websiteFormWebhookSchema, type WebsiteFormWebhook } from '../../inquiry.schema.js'
import { websiteFormNormalizer, type NormalizedInquiry } from '../normalizer.js'

/**
 * Website form webhook handler
 */
export async function handleWebsiteFormWebhook(
  request: FastifyRequest<{
    Body: WebsiteFormWebhook
    Headers: { 'x-api-key'?: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const startTime = Date.now()

  try {
    // Extract tenant from API key
    const apiKey = request.headers['x-api-key']
    if (!apiKey) {
      reply.status(401).send({ error: 'Missing API key' })
      return
    }

    // Validate API key and get tenant
    const tenantConfig = await validateApiKey(apiKey)
    if (!tenantConfig) {
      reply.status(401).send({ error: 'Invalid API key' })
      return
    }

    // Validate payload
    const parseResult = websiteFormWebhookSchema.safeParse(request.body)
    if (!parseResult.success) {
      logger.warn(
        {
          errors: parseResult.error.errors,
          tenantId: tenantConfig.tenantId,
        },
        'Invalid website form webhook payload'
      )

      reply.status(400).send({
        error: 'Invalid payload',
        details: parseResult.error.errors,
      })
      return
    }

    // Normalize the inquiry
    const normalized = websiteFormNormalizer.normalize(parseResult.data)

    // Check for duplicate (same email + similar time)
    const isDuplicate = await checkDuplicate(
      tenantConfig.tenantId,
      normalized.contactInfo.email || '',
      5 // 5 minute window
    )

    if (isDuplicate) {
      logger.info(
        {
          tenantId: tenantConfig.tenantId,
          email: normalized.contactInfo.email,
        },
        'Duplicate inquiry detected, ignoring'
      )

      reply.status(200).send({ status: 'duplicate', message: 'Inquiry already received' })
      return
    }

    // Resolve vehicle ID if stock number provided
    let vehicleId: string | undefined
    if (normalized.metadata?.stockNumber) {
      const vehicle = await prisma.vehicle.findFirst({
        where: {
          tenantId: tenantConfig.tenantId,
          stockNumber: normalized.metadata.stockNumber as string,
        },
        select: { id: true },
      })
      vehicleId = vehicle?.id
    }

    // Return normalized data for further processing
    reply.status(200).send({
      status: 'received',
      data: {
        ...normalized,
        tenantId: tenantConfig.tenantId,
        branchId: tenantConfig.branchId,
        vehicleId,
      },
      processingTime: Date.now() - startTime,
    })
  } catch (error) {
    logger.error({ err: error }, 'Website form webhook error')
    reply.status(500).send({ error: 'Internal server error' })
  }
}

/**
 * Validate API key and return tenant context
 */
async function validateApiKey(apiKey: string): Promise<{
  tenantId: string
  branchId?: string
} | null> {
  // Look up API key in marketing hub config
  const config = await prisma.marketingHubConfig.findFirst({
    where: {
      tenantId: { not: undefined },
      config: {
        path: ['webhookApiKeys', 'website_form'],
        equals: apiKey,
      },
    },
    select: {
      tenantId: true,
      branchId: true,
    },
  })

  if (config) {
    return {
      tenantId: config.tenantId,
      branchId: config.branchId ?? undefined,
    }
  }

  // Fallback: Check tenant-level API key
  const tenantConfig = await prisma.marketingHubConfig.findFirst({
    where: {
      tenantId: { not: undefined },
      branchId: null,
      config: {
        path: ['webhookApiKeys', 'website_form'],
        equals: apiKey,
      },
    },
    select: {
      tenantId: true,
    },
  })

  return tenantConfig ? { tenantId: tenantConfig.tenantId } : null
}

/**
 * Check for duplicate inquiry within time window
 */
async function checkDuplicate(tenantId: string, email: string, windowMinutes: number): Promise<boolean> {
  if (!email) return false

  const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000)

  const existing = await prisma.marketingHubInquiry.findFirst({
    where: {
      tenantId,
      source: 'website_form',
      contactEmail: email,
      createdAt: {
        gte: windowStart,
      },
    },
    select: { id: true },
  })

  return !!existing
}

export { type NormalizedInquiry }
