// QuoteRequest workflow: create from parser output → list/get/edit →
// approve (build deal + quote) | reject.

import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { QuoteService } from '../quotes/quote.service.js'
import { parseQuoteRequestEmail } from './email-parser.service.js'
import { priceForRequest } from './rate-card.service.js'
import {
  QUOTE_REQUEST_TRANSITIONS,
  type ListQuoteRequestsQuery,
  type ParseEmailInput,
  type QuoteRequestResponse,
  type QuoteRequestStatusValue,
  type UpdateQuoteRequestInput,
} from './quote-request.schema.js'

type QuoteRequestRow = Prisma.SecurityQuoteRequestGetPayload<{
  include: { quote: { select: { id: true; quoteNumber: true } }; deal: { select: { id: true; name: true } } }
}>

function toResponse(row: QuoteRequestRow): QuoteRequestResponse {
  return {
    id: row.id,
    tenantId: row.tenantId,
    status: row.status,
    sourceText: row.sourceText,
    conversationId: row.conversationId,
    messageId: row.messageId,
    clientName: row.clientName,
    clientEmail: row.clientEmail,
    clientPhone: row.clientPhone,
    personnelCount: row.personnelCount,
    roleType: row.roleType,
    hours: row.hours,
    startDate: row.startDate?.toISOString() ?? null,
    endDate: row.endDate?.toISOString() ?? null,
    location: row.location,
    notes: row.notes,
    aiModel: row.aiModel,
    aiConfidence: row.aiConfidence,
    quoteId: row.quoteId,
    dealId: row.dealId,
    rejectionReason: row.rejectionReason,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

const include = {
  quote: { select: { id: true, quoteNumber: true } },
  deal: { select: { id: true, name: true } },
} as const

const SECURITY_PIPELINE_NAME = 'Security Operations'
const INQUIRY_STAGE_NAME = 'Inquiry'
const QUOTED_STAGE_NAME = 'Quoted'

// Shape of the parsed quote-request fields needed to build a Job/Deal. Both the
// persisted row and an in-flight record satisfy this.
type DealSeedFields = {
  clientName: string | null
  clientEmail: string | null
  clientPhone: string | null
  location: string | null
  personnelCount: number | null
  roleType: string | null
  hours: number | null
  startDate: Date | null
  endDate: Date | null
}

export class QuoteRequestService {
  // Constructor injection here is just for testability — defaults to the
  // production QuoteService. The integration tests can inject a stub if
  // they don't want to hit the real quote-creation logic.
  constructor(private readonly quoteService: QuoteService = new QuoteService()) {}

  // POST /parse — runs the parser and persists a row in 'parsed' status.
  async parseAndCreate(
    request: FastifyRequest,
    input: ParseEmailInput
  ): Promise<QuoteRequestResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    if (input.conversationId) {
      const conv = await prisma.conversation.findFirst({
        where: { id: input.conversationId, tenantId },
        select: { id: true },
      })
      if (!conv) throw new NotFoundError('Conversation', input.conversationId)
    }

    const result = await parseQuoteRequestEmail({ text: input.text })
    if (!result.ok) {
      logger.warn({ error: result.error }, 'Email parser returned an error')
      throw new BadRequestError(`Failed to parse email: ${result.error.message}`)
    }
    const parsed = result.data

    const row = await prisma.securityQuoteRequest.create({
      data: {
        tenantId,
        sourceText: input.text,
        conversationId: input.conversationId ?? null,
        messageId: input.messageId ?? null,
        clientName: parsed.clientName,
        clientEmail: parsed.clientEmail,
        clientPhone: parsed.clientPhone,
        personnelCount: parsed.personnelCount,
        roleType: parsed.roleType ?? null,
        hours: parsed.hours,
        startDate: parsed.startDate ? new Date(parsed.startDate) : null,
        endDate: parsed.endDate ? new Date(parsed.endDate) : null,
        location: parsed.location,
        notes: parsed.notes,
        aiModel: parsed.aiModel,
        aiConfidence: parsed.aiConfidence,
        aiRawResponse: parsed.aiRawResponse as Prisma.InputJsonValue,
        status: 'parsed',
        createdBy: userId,
      },
      include,
    })

    // Unified pipeline: a Job card appears in "Inquiry" the moment an enquiry
    // arrives. Best-effort — if the pipeline isn't provisioned we still return the
    // parsed request so the operator can work it.
    const inquiry = await this.createInquiryDeal(tenantId, userId, row)
    if (inquiry) {
      const linked = await prisma.securityQuoteRequest.update({
        where: { id: row.id },
        data: { dealId: inquiry.dealId },
        include,
      })
      return toResponse(linked)
    }

    return toResponse(row)
  }

  async list(
    request: FastifyRequest,
    query: ListQuoteRequestsQuery
  ): Promise<{ items: QuoteRequestResponse[]; pagination: ReturnType<typeof buildPaginationMeta> }> {
    const tenantId = request.tenant!.id
    const where: Prisma.SecurityQuoteRequestWhereInput = { tenantId }
    if (query.status) where.status = query.status
    if (query.conversationId) where.conversationId = query.conversationId

    const [rows, total] = await Promise.all([
      prisma.securityQuoteRequest.findMany({
        where,
        include,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.securityQuoteRequest.count({ where }),
    ])

    return {
      items: rows.map(toResponse),
      pagination: buildPaginationMeta(total, { page: query.page, limit: query.limit, sortOrder: query.sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<QuoteRequestResponse> {
    const tenantId = request.tenant!.id
    const row = await prisma.securityQuoteRequest.findFirst({ where: { id, tenantId }, include })
    if (!row) throw new NotFoundError('QuoteRequest', id)
    return toResponse(row)
  }

  /** Operator edit. Silently advances `parsed` → `reviewed`. */
  async update(
    request: FastifyRequest,
    id: string,
    data: UpdateQuoteRequestInput
  ): Promise<QuoteRequestResponse> {
    const tenantId = request.tenant!.id
    const existing = await prisma.securityQuoteRequest.findFirst({
      where: { id, tenantId },
      select: { id: true, status: true },
    })
    if (!existing) throw new NotFoundError('QuoteRequest', id)

    if (existing.status === 'quoted' || existing.status === 'rejected') {
      throw new BadRequestError(`Cannot edit a quote request in terminal status: ${existing.status}`)
    }

    const updateData: Prisma.SecurityQuoteRequestUpdateInput = {}
    if (data.clientName !== undefined) updateData.clientName = data.clientName
    if (data.clientEmail !== undefined) updateData.clientEmail = data.clientEmail
    if (data.clientPhone !== undefined) updateData.clientPhone = data.clientPhone
    if (data.personnelCount !== undefined) updateData.personnelCount = data.personnelCount
    if (data.roleType !== undefined) updateData.roleType = data.roleType
    if (data.hours !== undefined) updateData.hours = data.hours
    if (data.startDate !== undefined) updateData.startDate = data.startDate ? new Date(data.startDate) : null
    if (data.endDate !== undefined) updateData.endDate = data.endDate ? new Date(data.endDate) : null
    if (data.location !== undefined) updateData.location = data.location
    if (data.notes !== undefined) updateData.notes = data.notes

    // Silent state advance: edited 'parsed' → 'reviewed'
    if (existing.status === 'parsed') updateData.status = 'reviewed'

    const row = await prisma.securityQuoteRequest.update({
      where: { id },
      data: updateData,
      include,
    })
    return toResponse(row)
  }

  /**
   * Approve: build a Deal + Quote from the parsed data. The contact is
   * looked up by email (or created), the deal lives in the Security
   * Operations pipeline's Inquiry stage, and the quote uses rate-card
   * pricing.
   *
   * Atomicity: contact + deal happen in one transaction. Quote creation
   * runs outside (quoteService uses the prisma singleton, not the tx
   * client). If quote creation fails, the orphan deal is deleted so the
   * operator can retry cleanly.
   */
  async approve(
    request: FastifyRequest,
    id: string
  ): Promise<{ quoteRequest: QuoteRequestResponse; quoteId: string; dealId: string }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const existing = await prisma.securityQuoteRequest.findFirst({ where: { id, tenantId } })
    if (!existing) throw new NotFoundError('QuoteRequest', id)
    this.assertTransitionAllowed(existing.status, 'quoted')

    // Validate the parsed fields contain enough to price.
    if (!existing.roleType) throw new BadRequestError('Cannot approve without a roleType')
    if (!existing.personnelCount || existing.personnelCount < 1) {
      throw new BadRequestError('Cannot approve without personnelCount')
    }
    if (!existing.hours || existing.hours < 1) {
      throw new BadRequestError('Cannot approve without hours')
    }

    // Resolve the Security Operations pipeline + its Quoted stage.
    const pipeline = await prisma.pipeline.findFirst({
      where: { tenantId, name: SECURITY_PIPELINE_NAME, deletedAt: null },
      include: { stages: true },
    })
    if (!pipeline) {
      throw new BadRequestError(
        `Cannot approve: ${SECURITY_PIPELINE_NAME} pipeline not found for this tenant`
      )
    }
    const quotedStage = pipeline.stages.find((s) => s.name === QUOTED_STAGE_NAME)
    if (!quotedStage) {
      throw new BadRequestError(
        `Cannot approve: ${QUOTED_STAGE_NAME} stage not found in ${SECURITY_PIPELINE_NAME}`
      )
    }

    // Price preview (also doubles as a guard on bad input).
    const pricing = priceForRequest({
      roleType: existing.roleType,
      personnelCount: existing.personnelCount,
      hours: existing.hours,
      startDate: existing.startDate,
      endDate: existing.endDate,
    })

    // Unified pipeline: reuse the Job created in "Inquiry" when the enquiry
    // arrived, and advance it to Quoted (single card flows Inquiry → Quoted →
    // Confirmed). Legacy quote requests created before the unified flow have no
    // linked deal, so we create one (at Inquiry) now and then advance it.
    let dealId = existing.dealId
    let contactId: string | null = null
    let createdDealInThisCall = false
    if (dealId) {
      const linkedDeal = await prisma.deal.findFirst({
        where: { id: dealId, tenantId, deletedAt: null },
        select: { id: true, contactId: true },
      })
      if (linkedDeal) {
        contactId = linkedDeal.contactId
      } else {
        dealId = null // linked deal was removed — recreate below
      }
    }
    if (!dealId) {
      const created = await this.createInquiryDeal(tenantId, userId, existing)
      if (!created) {
        throw new BadRequestError(
          `Cannot approve: ${SECURITY_PIPELINE_NAME} pipeline not found for this tenant`
        )
      }
      dealId = created.dealId
      contactId = created.contactId
      createdDealInThisCall = true
    }

    // Create the Quote against the Job. Done BEFORE the stage transition so a
    // quote failure leaves the Job untouched in Inquiry for a clean retry.
    let quoteId: string
    try {
      // validUntil — 7 days from today (typical demo)
      const validUntil = new Date()
      validUntil.setDate(validUntil.getDate() + 7)

      const quoteNotes =
        pricing.notes.length > 0
          ? `Pricing notes: ${pricing.notes.join('; ')}\n\nSource enquiry: ${existing.sourceText.slice(0, 500)}`
          : `Source enquiry: ${existing.sourceText.slice(0, 500)}`

      const quote = await this.quoteService.create(request, {
        dealId,
        contactId: contactId ?? undefined,
        validUntil: validUntil.toISOString(),
        currency: pricing.currency,
        notes: quoteNotes,
        lineItems: pricing.lineItems.map((li) => ({
          description: li.description,
          quantity: li.quantity,
          unitPrice: li.unitPrice,
          discount: li.discount,
          taxRate: li.taxRate,
          sortOrder: li.sortOrder,
          itemType: li.itemType,
        })),
      })
      quoteId = quote.id
    } catch (err) {
      logger.error({ err, dealId }, 'Quote creation failed during approve')
      // Only roll back the deal if we minted it in this call (legacy path). An
      // existing Inquiry Job is left in place, untouched.
      if (createdDealInThisCall) {
        await prisma.dealContact.deleteMany({ where: { dealId } }).catch(() => undefined)
        await prisma.deal.delete({ where: { id: dealId } }).catch(() => undefined)
      }
      throw err
    }

    // Update the Job value from rate-card pricing, then advance Inquiry → Quoted.
    await prisma.deal.update({
      where: { id: dealId },
      data: { value: pricing.subtotal, currency: pricing.currency },
    })
    try {
      const { dealStageService } = await import('../deal-stage/deal-stage.service.js')
      await dealStageService.transitionStage(tenantId, dealId, quotedStage.id, {
        transitionedBy: userId,
        reason: 'Quote generated',
      })
    } catch (err) {
      // Non-fatal: the quote exists; the Job just didn't advance. Log and carry on
      // so the operator still gets their quote (they can move the card manually).
      logger.error({ err, dealId }, 'Failed to advance Job to Quoted during approve')
    }

    // Update the QuoteRequest with the links + terminal status.
    const updated = await prisma.securityQuoteRequest.update({
      where: { id },
      data: {
        status: 'quoted',
        quoteId,
        dealId,
      },
      include,
    })

    logger.info({ id, dealId, quoteId, contactId }, 'QuoteRequest approved')
    return { quoteRequest: toResponse(updated), quoteId, dealId }
  }

  /** Reject. Terminal — sets status and optional reason. */
  async reject(
    request: FastifyRequest,
    id: string,
    reason: string | null
  ): Promise<QuoteRequestResponse> {
    const tenantId = request.tenant!.id
    const existing = await prisma.securityQuoteRequest.findFirst({
      where: { id, tenantId },
      select: { id: true, status: true },
    })
    if (!existing) throw new NotFoundError('QuoteRequest', id)
    this.assertTransitionAllowed(existing.status, 'rejected')

    const row = await prisma.securityQuoteRequest.update({
      where: { id },
      data: { status: 'rejected', rejectionReason: reason ?? null },
      include,
    })
    return toResponse(row)
  }

  /**
   * Create the Job (Deal) that represents this enquiry, parked in the "Inquiry"
   * stage of the Security Operations pipeline, with its primary contact. This is
   * the single card that then flows Inquiry → Quoted → Confirmed. Best-effort: if
   * the pipeline/stage isn't provisioned, returns null and the caller carries on
   * without a Job.
   */
  private async createInquiryDeal(
    tenantId: string,
    userId: string,
    qr: DealSeedFields
  ): Promise<{ dealId: string; contactId: string } | null> {
    const pipeline = await prisma.pipeline.findFirst({
      where: { tenantId, name: SECURITY_PIPELINE_NAME, deletedAt: null },
      include: { stages: true },
    })
    if (!pipeline) {
      logger.warn({ tenantId }, `Cannot create Inquiry Job: ${SECURITY_PIPELINE_NAME} pipeline not found`)
      return null
    }
    const inquiryStage = pipeline.stages.find((s) => s.name === INQUIRY_STAGE_NAME)
    if (!inquiryStage) {
      logger.warn({ tenantId }, `Cannot create Inquiry Job: ${INQUIRY_STAGE_NAME} stage not found`)
      return null
    }

    // Best-effort price preview for the Job value — don't fail if not yet priceable.
    let value = 0
    let currency = 'ZAR'
    if (qr.roleType && qr.personnelCount && qr.personnelCount > 0 && qr.hours && qr.hours > 0) {
      try {
        const pricing = priceForRequest({
          roleType: qr.roleType,
          personnelCount: qr.personnelCount,
          hours: qr.hours,
          startDate: qr.startDate,
          endDate: qr.endDate,
        })
        value = pricing.subtotal
        currency = pricing.currency
      } catch {
        // leave value at 0 — operator will price it on approval
      }
    }

    return prisma.$transaction(async (tx) => {
      let contactId: string
      if (qr.clientEmail) {
        const found = await tx.contact.findFirst({
          where: { tenantId, email: qr.clientEmail, deletedAt: null },
          select: { id: true },
        })
        if (found) {
          contactId = found.id
        } else {
          const { firstName, lastName } = splitName(qr.clientName)
          const created = await tx.contact.create({
            data: {
              tenantId,
              firstName,
              lastName,
              email: qr.clientEmail,
              phone: qr.clientPhone,
              contactType: 'client',
              lifecycleStage: 'lead',
              ownerId: userId,
              createdBy: userId,
            },
          })
          contactId = created.id
        }
      } else {
        const { firstName, lastName } = splitName(qr.clientName)
        const created = await tx.contact.create({
          data: {
            tenantId,
            firstName,
            lastName,
            phone: qr.clientPhone,
            contactType: 'client',
            lifecycleStage: 'lead',
            ownerId: userId,
            createdBy: userId,
          },
        })
        contactId = created.id
      }

      const deal = await tx.deal.create({
        data: {
          tenantId,
          name: buildDealName(qr),
          contactId,
          pipelineId: pipeline.id,
          stageId: inquiryStage.id,
          ownerId: userId,
          createdBy: userId,
          value,
          currency,
          description: qr.location
            ? `Inbound enquiry for ${qr.location}. Parsed from ${qr.clientName ?? 'unknown sender'}.`
            : `Inbound enquiry parsed from ${qr.clientName ?? 'unknown sender'}.`,
        },
      })

      await tx.dealContact.create({
        data: { dealId: deal.id, contactId, role: 'primary', isPrimary: true },
      })

      return { dealId: deal.id, contactId }
    })
  }

  private assertTransitionAllowed(current: QuoteRequestStatusValue, target: QuoteRequestStatusValue) {
    const allowed = QUOTE_REQUEST_TRANSITIONS[current]
    if (!allowed.includes(target)) {
      throw new BadRequestError(
        `Invalid status transition: ${current} → ${target}. Allowed: ${
          allowed.length === 0 ? '(terminal)' : allowed.join(', ')
        }`
      )
    }
  }
}

// Best-effort split for a free-form contact name string. Falls back gracefully.
function splitName(raw: string | null): { firstName: string; lastName: string } {
  const s = (raw ?? '').trim()
  if (!s) return { firstName: 'Unknown', lastName: 'Client' }
  // "Sarah Smith / Acme Events Co." → use part before slash if present
  const beforeSlash = s.split('/')[0].trim() || s
  const parts = beforeSlash.split(/\s+/)
  if (parts.length === 1) return { firstName: parts[0], lastName: 'Client' }
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
}

// Build a deal name from the parsed fields. Used both for the deal and the
// quote's description on the PDF.
function buildDealName(qr: {
  clientName: string | null
  location: string | null
  personnelCount: number | null
  roleType: string | null
}): string {
  const who = qr.clientName ? qr.clientName.split('/')[0].trim() : 'Inbound enquiry'
  const what =
    qr.personnelCount && qr.roleType ? ` — ${qr.personnelCount} × ${qr.roleType.replace('_', ' ')}` : ''
  const where = qr.location ? ` — ${qr.location}` : ''
  return `${who}${what}${where}`.slice(0, 200)
}
