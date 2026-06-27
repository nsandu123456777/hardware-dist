/**
 * AutoTrader.co.za Source Handler
 * Handles vehicle inquiries from AutoTrader
 */

import { prisma } from '../../../../../../config/database.js'
import { logger } from '../../../../../../utils/logger.js'
import type { FastifyRequest, FastifyReply } from 'fastify'
import { autotraderWebhookSchema, type AutotraderWebhook } from '../../inquiry.schema.js'
import { autotraderNormalizer, type NormalizedInquiry } from '../normalizer.js'

/**
 * AutoTrader webhook handler
 */
export async function handleAutotraderWebhook(
  request: FastifyRequest<{
    Body: AutotraderWebhook
    Headers: { 'x-api-key'?: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const startTime = Date.now()

  try {
    // Validate API key
    const apiKey = request.headers['x-api-key']
    if (!apiKey) {
      reply.status(401).send({ error: 'Missing API key' })
      return
    }

    const tenantConfig = await validateAutotraderApiKey(apiKey)
    if (!tenantConfig) {
      reply.status(401).send({ error: 'Invalid API key' })
      return
    }

    // Validate payload
    const parseResult = autotraderWebhookSchema.safeParse(request.body)
    if (!parseResult.success) {
      logger.warn(
        {
          errors: parseResult.error.errors,
          tenantId: tenantConfig.tenantId,
        },
        'Invalid AutoTrader webhook payload'
      )

      reply.status(400).send({
        error: 'Invalid payload',
        details: parseResult.error.errors,
      })
      return
    }

    const payload = parseResult.data

    // Get dealer-to-branch mapping
    const branchMapping = await getDealerBranchMapping(tenantConfig.tenantId)

    // Check for duplicate
    const isDuplicate = await checkDuplicate(tenantConfig.tenantId, payload.leadId)
    if (isDuplicate) {
      logger.info(
        {
          tenantId: tenantConfig.tenantId,
          leadId: payload.leadId,
        },
        'Duplicate AutoTrader lead, ignoring'
      )

      reply.status(200).send({ status: 'duplicate', message: 'Lead already received' })
      return
    }

    // Normalize the inquiry
    const normalized = autotraderNormalizer.normalize(payload, branchMapping)

    // Resolve vehicle ID if stock number provided
    let vehicleId: string | undefined
    if (payload.vehicle?.stockNumber) {
      const vehicle = await prisma.vehicle.findFirst({
        where: {
          tenantId: tenantConfig.tenantId,
          stockNumber: payload.vehicle.stockNumber,
        },
        select: { id: true, branchId: true },
      })
      vehicleId = vehicle?.id

      // If vehicle found, use its branch
      if (vehicle?.branchId && !normalized.metadata?.branchId) {
        ;(normalized.metadata as Record<string, unknown>).branchId = vehicle.branchId
      }
    }

    // Return normalized data
    reply.status(200).send({
      status: 'received',
      data: {
        ...normalized,
        tenantId: tenantConfig.tenantId,
        branchId: normalized.metadata?.branchId || branchMapping[payload.dealer.id],
        vehicleId,
      },
      processingTime: Date.now() - startTime,
    })
  } catch (error) {
    logger.error({ err: error }, 'AutoTrader webhook error')
    reply.status(500).send({ error: 'Internal server error' })
  }
}

/**
 * Validate AutoTrader API key
 */
async function validateAutotraderApiKey(apiKey: string): Promise<{
  tenantId: string
  branchId?: string
} | null> {
  const config = await prisma.marketingHubConfig.findFirst({
    where: {
      tenantId: { not: undefined },
      config: {
        path: ['webhookApiKeys', 'autotrader'],
        equals: apiKey,
      },
    },
    select: {
      tenantId: true,
      branchId: true,
    },
  })

  return config
    ? {
        tenantId: config.tenantId,
        branchId: config.branchId ?? undefined,
      }
    : null
}

/**
 * Get dealer ID to branch ID mapping
 */
async function getDealerBranchMapping(tenantId: string): Promise<Record<string, string>> {
  const config = await prisma.marketingHubConfig.findFirst({
    where: {
      tenantId,
      branchId: null, // Tenant-level config
    },
    select: { config: true },
  })

  return (config?.config as { autotraderDealerMapping?: Record<string, string> })?.autotraderDealerMapping || {}
}

/**
 * Check for duplicate AutoTrader lead
 */
async function checkDuplicate(tenantId: string, leadId: string): Promise<boolean> {
  const existing = await prisma.marketingHubInquiry.findFirst({
    where: {
      tenantId,
      source: 'autotrader',
      sourceId: leadId,
    },
    select: { id: true },
  })

  return !!existing
}

export { type NormalizedInquiry }
