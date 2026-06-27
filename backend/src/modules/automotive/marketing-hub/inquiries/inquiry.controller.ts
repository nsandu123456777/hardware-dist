/**
 * Inquiry Controller
 * API handlers for inquiry endpoints
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { inquiryService } from './inquiry.service.js'
import { approvalQueue } from './response/approval-queue.js'
import { dealConverter } from './conversion/deal-converter.js'
import {
  createInquirySchema,
  updateInquirySchema,
  assignInquirySchema,
  respondInquirySchema,
  convertToDealSchema,
  inquiryFilterSchema,
} from './inquiry.schema.js'
import type { TenantContext } from '../services/base.service.js'

/**
 * Extract tenant context from request
 */
function getTenantContext(request: FastifyRequest): TenantContext {
  // Build context from request.tenant (set by authenticate middleware)
  return {
    tenantId: request.tenant!.id,
    branchId: request.tenantUser?.branchIds?.[0],
    userId: request.userId,
    isCorporate: request.tenantUser?.effectiveCorporate,
  }
}

/**
 * List inquiries
 * GET /marketing-hub/inquiries
 */
export async function listInquiries(
  request: FastifyRequest<{
    Querystring: Record<string, string | undefined>
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  // Parse query params
  const filter = inquiryFilterSchema.parse({
    source: request.query.source,
    channel: request.query.channel,
    status: request.query.status,
    intent: request.query.intent,
    urgency: request.query.urgency,
    assignedToId: request.query.assignedToId,
    unassigned: request.query.unassigned === 'true',
    vehicleId: request.query.vehicleId,
    contactId: request.query.contactId,
    createdAfter: request.query.createdAfter,
    createdBefore: request.query.createdBefore,
    search: request.query.search,
    limit: request.query.limit ? parseInt(request.query.limit) : undefined,
    offset: request.query.offset ? parseInt(request.query.offset) : undefined,
  })

  const result = await inquiryService.list(filter, ctx)

  reply.send(result)
}

/**
 * Get inquiry by ID
 * GET /marketing-hub/inquiries/:id
 */
export async function getInquiry(
  request: FastifyRequest<{
    Params: { id: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)
  const inquiry = await inquiryService.getById(request.params.id, ctx)

  if (!inquiry) {
    reply.status(404).send({ error: 'Inquiry not found' })
    return
  }

  reply.send(inquiry)
}

/**
 * Create inquiry (internal use)
 * POST /marketing-hub/inquiries
 */
export async function createInquiry(
  request: FastifyRequest<{
    Body: unknown
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)
  const input = createInquirySchema.parse(request.body)

  const inquiry = await inquiryService.create(input, ctx)

  reply.status(201).send(inquiry)
}

/**
 * Update inquiry
 * PATCH /marketing-hub/inquiries/:id
 */
export async function updateInquiry(
  request: FastifyRequest<{
    Params: { id: string }
    Body: unknown
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)
  const input = updateInquirySchema.parse(request.body)

  const inquiry = await inquiryService.update(request.params.id, input, ctx)

  if (!inquiry) {
    reply.status(404).send({ error: 'Inquiry not found' })
    return
  }

  reply.send(inquiry)
}

/**
 * Process inquiry (classify + route)
 * POST /marketing-hub/inquiries/:id/process
 */
export async function processInquiry(
  request: FastifyRequest<{
    Params: { id: string }
    Body: { skipAutoResponse?: boolean }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  const result = await inquiryService.processInquiry(request.params.id, ctx, {
    skipAutoResponse: request.body?.skipAutoResponse,
  })

  reply.send(result)
}

/**
 * Assign inquiry
 * POST /marketing-hub/inquiries/:id/assign
 */
export async function assignInquiry(
  request: FastifyRequest<{
    Params: { id: string }
    Body: unknown
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)
  const input = assignInquirySchema.parse(request.body)

  const inquiry = await inquiryService.assign(request.params.id, input, ctx)

  if (!inquiry) {
    reply.status(404).send({ error: 'Inquiry not found' })
    return
  }

  reply.send(inquiry)
}

/**
 * Respond to inquiry
 * POST /marketing-hub/inquiries/:id/respond
 */
export async function respondToInquiry(
  request: FastifyRequest<{
    Params: { id: string }
    Body: unknown
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)
  const input = respondInquirySchema.parse(request.body)

  const result = await inquiryService.recordResponse(request.params.id, input, ctx)

  reply.send(result)
}

/**
 * Convert inquiry to deal
 * POST /marketing-hub/inquiries/:id/convert
 */
export async function convertInquiry(
  request: FastifyRequest<{
    Params: { id: string }
    Body: unknown
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)
  const input = convertToDealSchema.parse(request.body)

  const result = await inquiryService.convertToDeal(request.params.id, input, ctx)

  if (!result.success) {
    reply.status(400).send({ error: result.error })
    return
  }

  reply.send(result)
}

/**
 * Close inquiry
 * POST /marketing-hub/inquiries/:id/close
 */
export async function closeInquiry(
  request: FastifyRequest<{
    Params: { id: string }
    Body: { reason: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)
  const { reason } = request.body

  if (!reason) {
    reply.status(400).send({ error: 'Reason is required' })
    return
  }

  const inquiry = await inquiryService.close(request.params.id, reason, ctx)

  if (!inquiry) {
    reply.status(404).send({ error: 'Inquiry not found' })
    return
  }

  reply.send(inquiry)
}

/**
 * Get inquiry statistics
 * GET /marketing-hub/inquiries/stats
 */
export async function getInquiryStats(
  request: FastifyRequest<{
    Querystring: { startDate?: string; endDate?: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  const startDate = request.query.startDate ? new Date(request.query.startDate) : undefined
  const endDate = request.query.endDate ? new Date(request.query.endDate) : undefined

  const stats = await inquiryService.getStats(ctx, startDate, endDate)

  reply.send(stats)
}

/**
 * Get unassigned inquiry queue
 * GET /marketing-hub/inquiries/queue
 */
export async function getInquiryQueue(
  request: FastifyRequest<{
    Querystring: { limit?: string; offset?: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  const result = await inquiryService.list(
    {
      unassigned: true,
      status: 'classified',
      limit: request.query.limit ? parseInt(request.query.limit) : 20,
      offset: request.query.offset ? parseInt(request.query.offset) : 0,
    },
    ctx
  )

  reply.send(result)
}

// ============================================
// Approval Queue Endpoints
// ============================================

/**
 * Get pending responses for approval
 * GET /marketing-hub/inquiries/approvals
 */
export async function getPendingApprovals(
  request: FastifyRequest<{
    Querystring: { limit?: string; offset?: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  const result = await approvalQueue.getPendingResponses(ctx, {
    limit: request.query.limit ? parseInt(request.query.limit) : 20,
    offset: request.query.offset ? parseInt(request.query.offset) : 0,
  })

  reply.send(result)
}

/**
 * Approve or reject a response
 * POST /marketing-hub/inquiries/approvals/:id
 */
export async function processApproval(
  request: FastifyRequest<{
    Params: { id: string }
    Body: {
      approved: boolean
      editedSubject?: string
      editedBody?: string
      rejectionReason?: string
    }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  const result = await approvalQueue.processApproval(request.params.id, request.body, ctx)

  if (!result.success) {
    reply.status(400).send({ error: result.error })
    return
  }

  reply.send(result)
}

/**
 * Bulk approve responses
 * POST /marketing-hub/inquiries/approvals/bulk
 */
export async function bulkApprove(
  request: FastifyRequest<{
    Body: { responseIds: string[] }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  const result = await approvalQueue.bulkApprove(request.body.responseIds, ctx)

  reply.send(result)
}

/**
 * Get approval queue statistics
 * GET /marketing-hub/inquiries/approvals/stats
 */
export async function getApprovalStats(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const ctx = getTenantContext(request)
  const stats = await approvalQueue.getQueueStats(ctx)
  reply.send(stats)
}

// ============================================
// Conversion Statistics
// ============================================

/**
 * Get conversion statistics
 * GET /marketing-hub/inquiries/conversions/stats
 */
export async function getConversionStats(
  request: FastifyRequest<{
    Querystring: { startDate?: string; endDate?: string }
  }>,
  reply: FastifyReply
): Promise<void> {
  const ctx = getTenantContext(request)

  const startDate = request.query.startDate
    ? new Date(request.query.startDate)
    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Default 30 days

  const endDate = request.query.endDate ? new Date(request.query.endDate) : new Date()

  const stats = await dealConverter.getConversionStats(ctx, startDate, endDate)

  reply.send(stats)
}
