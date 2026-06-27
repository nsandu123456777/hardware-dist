/**
 * Cars.co.za Source Handler
 * Handles vehicle inquiries from Cars.co.za
 */

import { prisma } from '../../../../../../config/database.js'
import { logger } from '../../../../../../utils/logger.js'
import type { FastifyRequest, FastifyReply } from 'fastify'
import { carsCozaWebhookSchema, type CarsCozaWebhook } from '../../inquiry.schema.js'
import { carsCozaNormalizer, type NormalizedInquiry } from '../normalizer.js'

/**
 * Cars.co.za webhook handler
 */
export async function handleCarsCozaWebhook(
  request: FastifyRequest<{
    Body: CarsCozaWebhook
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

    const tenantConfig = await validateCarsCozaApiKey(apiKey)
    if (!tenantConfig) {
      reply.status(401).send({ error: 'Invalid API key' })
      return
    }

    // Validate payload
    const parseResult = carsCozaWebhookSchema.safeParse(request.body)
    if (!parseResult.success) {
      logger.warn(
        {
          errors: parseResult.error.errors,
          tenantId: tenantConfig.tenantId,
        },
        'Invalid Cars.co.za webhook payload'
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
    const isDuplicate = await checkDuplicate(tenantConfig.tenantId, payload.enquiry_id)
    if (isDuplicate) {
      logger.info(
        {
          tenantId: tenantConfig.tenantId,
          enquiryId: payload.enquiry_id,
        },
        'Duplicate Cars.co.za enquiry, ignoring'
      )

      reply.status(200).send({ status: 'duplicate', message: 'Enquiry already received' })
      return
    }

    // Normalize the inquiry
    const normalized = carsCozaNormalizer.normalize(payload, branchMapping)

    // Resolve vehicle ID if reference provided
    let vehicleId: string | undefined
    if (payload.vehicle?.reference) {
      const vehicle = await prisma.vehicle.findFirst({
        where: {
          tenantId: tenantConfig.tenantId,
          OR: [{ stockNumber: payload.vehicle.reference }, { vin: payload.vehicle.reference }],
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
        branchId: normalized.metadata?.branchId || branchMapping[payload.dealer_id],
        vehicleId,
      },
      processingTime: Date.now() - startTime,
    })
  } catch (error) {
    logger.error({ err: error }, 'Cars.co.za webhook error')
    reply.status(500).send({ error: 'Internal server error' })
  }
}

/**
 * Validate Cars.co.za API key
 */
async function validateCarsCozaApiKey(apiKey: string): Promise<{
  tenantId: string
  branchId?: string
} | null> {
  const config = await prisma.marketingHubConfig.findFirst({
    where: {
      tenantId: { not: undefined },
      config: {
        path: ['webhookApiKeys', 'cars_coza'],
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

  return (config?.config as { carsCozaDealerMapping?: Record<string, string> })?.carsCozaDealerMapping || {}
}

/**
 * Check for duplicate Cars.co.za enquiry
 */
async function checkDuplicate(tenantId: string, enquiryId: string): Promise<boolean> {
  const existing = await prisma.marketingHubInquiry.findFirst({
    where: {
      tenantId,
      source: 'cars_coza',
      sourceId: enquiryId,
    },
    select: { id: true },
  })

  return !!existing
}

export { type NormalizedInquiry }
