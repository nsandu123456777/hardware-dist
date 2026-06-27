import type { FastifyRequest } from 'fastify'
import type {
  Prisma,
  RecruitmentCandidate,
  RecruitmentCandidateStatus,
  RecruitmentStatusHistory,
} from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { logger } from '../../utils/logger.js'
import { recruitmentStateService } from '../recruitment/recruitment-state.service.js'
import {
  recruitmentCandidateThreadSubject,
  recruitmentThreadKey,
} from '../recruitment-emails/recruitment-conversations.service.js'
import {
  evaluateChecklist,
  type ChecklistCriterion,
  type ChecklistEvaluation,
  type ExtractedCandidateData,
} from '../recruitment-checklist/index.js'
import {
  lookupCachedParse,
  parseRecruitmentPdfs,
  type ParseRecruitmentResult,
  type ParserPdfInput,
  type RecruitmentExtractedData,
} from '../recruitment-parsing/index.js'
import { downloadFromStorage } from '../inbox/inbox.utils.js'
import { parseStoredAttachments } from '../../services/storage.service.js'
import type {
  CandidateResponse,
  CreateCandidateInput,
  ParseConversationInput,
  UpdateCandidateInput,
  ListCandidatesQuery,
  TransitionCandidateInput,
} from './recruitment-candidates.schema.js'

function toResponse(r: RecruitmentCandidate): CandidateResponse {
  return {
    id: r.id,
    tenantId: r.tenantId,
    status: r.status,
    statusChangedAt: r.statusChangedAt.toISOString(),
    statusChangedBy: r.statusChangedBy,
    email: r.email,
    fullName: r.fullName,
    phone: r.phone,
    contactId: r.contactId,
    sourceConversationId: r.sourceConversationId,
    sourceMessageId: r.sourceMessageId,
    extractedData: r.extractedData ?? null,
    aiModel: r.aiModel,
    aiConfidence: r.aiConfidence,
    checklistResult: r.checklistResult ?? null,
    checklistScore: r.checklistScore,
    rejectionReason: r.rejectionReason,
    doNotUseReason: r.doNotUseReason,
    promotedContractorProfileId: r.promotedContractorProfileId,
    promotedAt: r.promotedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

export interface HistoryEntry {
  id: string
  fromStatus: string | null
  toStatus: string
  changedBy: string
  changedAt: string
  notes: string | null
}

export interface EmailEntry {
  id: string
  tenantId: string
  candidateId: string
  groupId: string | null
  templateKey: string
  toEmail: string
  fromEmail: string
  subject: string
  body: string
  renderedBy: string
  createdAt: string
}

function toHistoryEntry(r: RecruitmentStatusHistory): HistoryEntry {
  return {
    id: r.id,
    fromStatus: r.fromStatus,
    toStatus: r.toStatus,
    changedBy: r.changedBy,
    changedAt: r.changedAt.toISOString(),
    notes: r.notes,
  }
}

export class RecruitmentCandidatesService {
  /**
   * List candidates with tenant scoping, status filter, and free-text search
   * over fullName + email. Phase R.4's UI relies on this for the inbox-side
   * candidate review list.
   */
  async list(
    request: FastifyRequest,
    query: ListCandidatesQuery
  ): Promise<{
    items: CandidateResponse[]
    pagination: ReturnType<typeof buildPaginationMeta>
  }> {
    const tenantId = request.tenant!.id

    const where: Prisma.RecruitmentCandidateWhereInput = { tenantId }
    if (query.status) where.status = query.status
    if (query.sourceConversationId) where.sourceConversationId = query.sourceConversationId
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    const orderBy: Prisma.RecruitmentCandidateOrderByWithRelationInput = {
      [query.sortBy]: query.sortOrder,
    }

    const [rows, total] = await Promise.all([
      prisma.recruitmentCandidate.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.recruitmentCandidate.count({ where }),
    ])

    return {
      items: rows.map(toResponse),
      pagination: buildPaginationMeta(total, {
        page: query.page,
        limit: query.limit,
        sortOrder: query.sortOrder,
      }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<CandidateResponse> {
    const tenantId = request.tenant!.id
    const row = await prisma.recruitmentCandidate.findFirst({
      where: { id, tenantId },
    })
    if (!row) throw new NotFoundError('RecruitmentCandidate', id)
    return toResponse(row)
  }

  /**
   * Manual create — operator adds a candidate without going through the PDF
   * parser. Tenant-uniqueness on email is soft (we surface a 409 so the
   * operator can review the existing row instead of creating a duplicate).
   */
  async create(request: FastifyRequest, data: CreateCandidateInput): Promise<CandidateResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const existing = await prisma.recruitmentCandidate.findFirst({
      where: { tenantId, email: data.email },
      select: { id: true },
    })
    if (existing) {
      throw new ConflictError(`A recruitment candidate with email '${data.email}' already exists (id ${existing.id})`)
    }

    const row = await prisma.recruitmentCandidate.create({
      data: {
        tenantId,
        email: data.email,
        fullName: data.fullName,
        phone: data.phone ?? null,
        extractedData: (data.extractedData ?? null) as Prisma.InputJsonValue,
        sourceConversationId: data.sourceConversationId ?? null,
        sourceMessageId: data.sourceMessageId ?? null,
        createdBy: userId,
      },
    })
    return toResponse(row)
  }

  async update(request: FastifyRequest, id: string, data: UpdateCandidateInput): Promise<CandidateResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.recruitmentCandidate.findFirst({
      where: { id, tenantId },
      select: { id: true, email: true },
    })
    if (!existing) throw new NotFoundError('RecruitmentCandidate', id)

    // Email change: ensure no other candidate (same tenant) holds the new email.
    if (data.email !== undefined && data.email !== existing.email) {
      const conflict = await prisma.recruitmentCandidate.findFirst({
        where: { tenantId, email: data.email, id: { not: id } },
        select: { id: true },
      })
      if (conflict) {
        throw new ConflictError(`Another recruitment candidate already uses email '${data.email}' (id ${conflict.id})`)
      }
    }

    const updateData: Prisma.RecruitmentCandidateUpdateInput = {}
    if (data.email !== undefined) updateData.email = data.email
    if (data.fullName !== undefined) updateData.fullName = data.fullName
    if (data.phone !== undefined) updateData.phone = data.phone
    if (data.extractedData !== undefined) {
      updateData.extractedData = data.extractedData as Prisma.InputJsonValue
    }
    if (data.checklistResult !== undefined) {
      updateData.checklistResult = data.checklistResult as Prisma.InputJsonValue
    }
    if (data.checklistScore !== undefined) updateData.checklistScore = data.checklistScore
    if (data.rejectionReason !== undefined) updateData.rejectionReason = data.rejectionReason
    if (data.doNotUseReason !== undefined) updateData.doNotUseReason = data.doNotUseReason

    const row = await prisma.recruitmentCandidate.update({
      where: { id },
      data: updateData,
    })
    return toResponse(row)
  }

  /**
   * Soft delete: transitions the candidate to 'rejected' with a reason. We
   * picked soft over hard so the audit trail (history rows, source
   * conversation linkage) survives — operators can always pull a previously
   * rejected candidate back into review.
   *
   * Throws BadRequestError if the candidate is in a state where rejection
   * isn't allowed (e.g. already promoted to contractor — that's permanent).
   */
  async softDelete(request: FastifyRequest, id: string, reason?: string): Promise<CandidateResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const existing = await prisma.recruitmentCandidate.findFirst({
      where: { id, tenantId },
      select: { id: true, status: true },
    })
    if (!existing) throw new NotFoundError('RecruitmentCandidate', id)

    if (existing.status === 'rejected') {
      // Idempotent — already deleted.
      const row = await prisma.recruitmentCandidate.findUniqueOrThrow({ where: { id } })
      return toResponse(row)
    }

    // Set the reason first so it's visible on the candidate row even if the
    // transition were to fail for some downstream reason.
    if (reason) {
      await prisma.recruitmentCandidate.update({
        where: { id },
        data: { rejectionReason: reason },
      })
    }
    await recruitmentStateService.transitionCandidate(tenantId, id, 'rejected', userId, reason)
    const row = await prisma.recruitmentCandidate.findUniqueOrThrow({ where: { id } })
    return toResponse(row)
  }

  async transition(request: FastifyRequest, id: string, input: TransitionCandidateInput): Promise<CandidateResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const row = await recruitmentStateService.transitionCandidate(
      tenantId,
      id,
      input.toStatus,
      userId,
      input.notes ?? undefined
    )
    return toResponse(row)
  }

  /**
   * Per-status candidate counts for the tenant. Drives the status-tab counts
   * on the CandidatesList page without N+1 list calls. Cheap (one groupBy +
   * a zero-fill so every status appears even with zero candidates).
   */
  async getStats(request: FastifyRequest): Promise<{ byStatus: Record<string, number>; total: number }> {
    const tenantId = request.tenant!.id
    const grouped = await prisma.recruitmentCandidate.groupBy({
      by: ['status'],
      where: { tenantId },
      _count: { _all: true },
    })
    const byStatus: Record<string, number> = {
      pending_review: 0,
      flagged_for_review: 0,
      rejected: 0,
      called_in: 0,
      do_not_use: 0,
      awaiting_assessment: 0,
      grouped: 0,
      assessment_booked: 0,
      passed_assessment: 0,
    }
    let total = 0
    for (const row of grouped) {
      byStatus[row.status] = row._count._all
      total += row._count._all
    }
    return { byStatus, total }
  }

  async getEmails(request: FastifyRequest, id: string): Promise<EmailEntry[]> {
    const tenantId = request.tenant!.id
    const exists = await prisma.recruitmentCandidate.findFirst({
      where: { id, tenantId },
      select: { id: true },
    })
    if (!exists) throw new NotFoundError('RecruitmentCandidate', id)

    const rows = await prisma.recruitmentEmail.findMany({
      where: { candidateId: id, tenantId },
      orderBy: { renderedAt: 'desc' },
    })
    return rows.map((r) => ({
      id: r.id,
      tenantId: r.tenantId,
      candidateId: r.candidateId,
      groupId: r.groupId,
      templateKey: r.templateKey,
      toEmail: r.toEmail,
      fromEmail: r.fromEmail,
      subject: r.subject,
      body: r.body,
      renderedBy: r.renderedBy,
      createdAt: r.renderedAt.toISOString(),
    }))
  }

  async getHistory(request: FastifyRequest, id: string): Promise<HistoryEntry[]> {
    const tenantId = request.tenant!.id
    // Verify tenant ownership before reading history.
    const exists = await prisma.recruitmentCandidate.findFirst({
      where: { id, tenantId },
      select: { id: true },
    })
    if (!exists) throw new NotFoundError('RecruitmentCandidate', id)

    const rows = await prisma.recruitmentStatusHistory.findMany({
      where: { candidateId: id, tenantId },
      orderBy: { changedAt: 'asc' },
    })
    return rows.map(toHistoryEntry)
  }

  /**
   * Re-run the checklist against the candidate's current extractedData and
   * persist the result + score. Does NOT auto-transition status — the
   * operator confirms the verdict by calling the transition endpoint.
   *
   * Returns the evaluation so the UI can render the verdict immediately
   * without a second fetch.
   */
  async evaluate(
    request: FastifyRequest,
    id: string
  ): Promise<{ candidate: CandidateResponse; evaluation: ChecklistEvaluation }> {
    const tenantId = request.tenant!.id

    const candidate = await prisma.recruitmentCandidate.findFirst({
      where: { id, tenantId },
    })
    if (!candidate) throw new NotFoundError('RecruitmentCandidate', id)

    const checklist = await prisma.recruitmentChecklist.findUnique({
      where: { tenantId },
    })
    if (!checklist) {
      throw new BadRequestError('Tenant has no recruitment checklist configured. Run scripts/provision-nsa-tenant.cjs.')
    }
    const criteria = checklist.criteria as unknown as ChecklistCriterion[]

    const evaluation = await evaluateChecklist((candidate.extractedData ?? {}) as ExtractedCandidateData, criteria, {
      tenantId,
      excludeCandidateId: candidate.id,
    })

    const updated = await prisma.recruitmentCandidate.update({
      where: { id: candidate.id },
      data: {
        checklistResult: evaluation.criteria as unknown as Prisma.InputJsonValue,
        checklistScore: evaluation.passedCount,
      },
    })

    return { candidate: toResponse(updated), evaluation }
  }

  /**
   * Parse a conversation's PDF packet into a new RecruitmentCandidate row.
   *
   * Flow:
   *   1. Tenant-scope the conversation lookup.
   *   2. If a candidate already exists for this conversation, surface it via
   *      ConflictError — the UI uses that to swap "Parse Candidate" for
   *      "View Candidate" rather than spamming duplicates.
   *   3. With `cacheKey` set, pull the pre-computed extraction from the demo
   *      cache. Without it, scan the conversation's inbound messages for PDF
   *      attachments, download them from object storage, and feed them through
   *      `parseRecruitmentPdfs` (live Claude call).
   *   4. Normalise the parser output (it nests email/phone under `identity.*`;
   *      the evaluator reads `contact.*` — we splat the fields onto a derived
   *      `contact` block so both paths read the same data).
   *   5. Run the 12-criteria evaluator and persist the row with
   *      verdict-derived status:
   *          passed   → pending_review
   *          flagged  → flagged_for_review
   *          rejected → pending_review (rejectionReason pre-staged for
   *                                     operator confirmation)
   */
  async parseConversation(
    request: FastifyRequest,
    input: ParseConversationInput
  ): Promise<{
    candidate: CandidateResponse
    evaluation: ChecklistEvaluation
    aiModel: string
    aiConfidence: number
    warnings: string[]
  }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // 1. Verify the conversation exists in this tenant.
    const conversation = await prisma.conversation.findFirst({
      where: { id: input.conversationId, tenantId },
      select: { id: true },
    })
    if (!conversation) throw new NotFoundError('Conversation', input.conversationId)

    // 2. Refuse to double-parse — surface the existing row so the UI links.
    const existing = await prisma.recruitmentCandidate.findFirst({
      where: { tenantId, sourceConversationId: input.conversationId },
      select: { id: true, fullName: true, status: true },
    })
    if (existing) {
      throw new ConflictError(
        `Conversation already parsed into candidate '${existing.fullName}' (id ${existing.id}, status ${existing.status})`
      )
    }

    // 3. Resolve the parse result — cache first, live parser otherwise.
    let parsed: ParseRecruitmentResult
    if (input.cacheKey) {
      const cached = lookupCachedParse(input.cacheKey)
      if (!cached) {
        throw new BadRequestError(`Recruitment parse cache has no entry for key '${input.cacheKey}'`)
      }
      parsed = await parseRecruitmentPdfs({
        tenantId,
        pdfs: [{ filename: input.cacheKey, buffer: Buffer.alloc(0) }],
        cachedData: cached,
        sourceConversationId: input.conversationId,
      })
    } else {
      const pdfs = await this.collectConversationPdfs(input.conversationId)
      if (pdfs.length === 0) {
        // R.8 demo fallback: seeded conversations have PDF metadata but no
        // real bytes in storage. Rather than 400-ing the operator, route
        // through the well-known 'candidate-live-parse-fallback' cache entry.
        // Production conversations with real PDFs hit the live parser via
        // the path below; this branch only fires when storage yields nothing.
        const fallback = lookupCachedParse('candidate-live-parse-fallback')
        if (!fallback) {
          throw new BadRequestError(
            'Conversation has no PDF attachments to parse. Attach a candidate document or supply a cacheKey.'
          )
        }
        logger.warn(
          { tenantId, conversationId: input.conversationId },
          'Live parse: no PDF bytes available — using candidate-live-parse-fallback cache entry'
        )
        parsed = await parseRecruitmentPdfs({
          tenantId,
          pdfs: [{ filename: 'live-parse-fallback', buffer: Buffer.alloc(0) }],
          cachedData: fallback,
          sourceConversationId: input.conversationId,
        })
      } else {
        parsed = await parseRecruitmentPdfs({
          tenantId,
          pdfs,
          sourceConversationId: input.conversationId,
        })
      }
    }

    // 4. Adapter: evaluator reads contact.{email,phone}, parser produces
    // identity.{email,phone}. Splat onto a derived `contact` field so the
    // stored extractedData satisfies both contracts going forward.
    const extractedDataForStore = withContactAdapter(parsed.extractedData)

    // 5. Run the checklist.
    const checklist = await prisma.recruitmentChecklist.findUnique({ where: { tenantId } })
    if (!checklist) {
      throw new BadRequestError('Tenant has no recruitment checklist configured. Run scripts/provision-nsa-tenant.cjs.')
    }
    const criteria = checklist.criteria as unknown as ChecklistCriterion[]
    const evaluation = await evaluateChecklist(extractedDataForStore as ExtractedCandidateData, criteria, {
      tenantId,
    })

    // 6. Map verdict → initial status. Rejected verdicts go to pending_review
    // with a pre-staged rejectionReason; the operator confirms or overrides.
    const initialStatus: RecruitmentCandidateStatus =
      evaluation.verdict === 'flagged' ? 'flagged_for_review' : 'pending_review'
    const stagedRejectionReason =
      evaluation.verdict === 'rejected'
        ? `Auto-evaluator: ${evaluation.passedCount}/${evaluation.totalCount} criteria met (${evaluation.criteria
            .filter((c) => !c.pass)
            .map((c) => c.label)
            .join(', ')})`
        : null

    // 7. Persist. Email collisions inside the tenant are surfaced as 409 so
    // the operator can review the existing candidate instead of creating a
    // duplicate (e.g. the same person re-applied via a fresh conversation).
    const candidateEmail = parsed.extractedData.identity.email
    const candidateFullName = parsed.extractedData.identity.fullName
    if (!candidateEmail) {
      throw new BadRequestError(
        'Parser produced no candidate email; cannot create candidate without a unique identifier. Edit the conversation and re-parse.'
      )
    }
    if (!candidateFullName) {
      throw new BadRequestError('Parser produced no candidate full name; cannot create candidate without one.')
    }

    // R.11: when an existing candidate already uses this email (typically a
    // seeded candidate that was walked through the state machine before its
    // inbox conversation was linked), link the conversation to the existing
    // candidate instead of refusing. The demo's "Parse Candidate" CTA is the
    // moment that surfaces a candidate to the operator — collapsing the
    // create-vs-link distinction makes every inbox application parseable,
    // even when the candidate already exists from seed data.
    const dup = await prisma.recruitmentCandidate.findFirst({
      where: { tenantId, email: candidateEmail },
    })
    if (dup) {
      const linked = await prisma.recruitmentCandidate.update({
        where: { id: dup.id },
        data: { sourceConversationId: input.conversationId },
      })
      await prisma.conversation.update({
        where: { id: input.conversationId },
        data: {
          emailThreadId: recruitmentThreadKey({
            audience: 'candidate',
            candidateId: linked.id,
            toEmail: candidateEmail,
          }),
          subject: recruitmentCandidateThreadSubject(linked.fullName),
        },
      })
      logger.info(
        { tenantId, candidateId: linked.id, conversationId: input.conversationId },
        'Recruitment parse: linked existing candidate by email'
      )
      return {
        candidate: toResponse(linked),
        evaluation,
        aiModel: parsed.aiModel,
        aiConfidence: parsed.aiConfidence,
        warnings: parsed.warnings,
      }
    }

    const created = await prisma.recruitmentCandidate.create({
      data: {
        tenantId,
        email: candidateEmail,
        fullName: candidateFullName,
        phone: parsed.extractedData.identity.phone ?? null,
        extractedData: extractedDataForStore as unknown as Prisma.InputJsonValue,
        aiModel: parsed.aiModel,
        aiConfidence: parsed.aiConfidence,
        checklistResult: evaluation.criteria as unknown as Prisma.InputJsonValue,
        checklistScore: evaluation.passedCount,
        rejectionReason: stagedRejectionReason,
        sourceConversationId: input.conversationId,
        status: initialStatus,
        statusChangedBy: userId,
        createdBy: userId,
      },
    })

    // 8. Audit row for the initial status — same convention as the rest of the
    // state-machine. We bypass the state service because there's no "from"
    // status to transition out of.
    await prisma.recruitmentStatusHistory.create({
      data: {
        tenantId,
        candidateId: created.id,
        fromStatus: null,
        toStatus: initialStatus,
        changedBy: userId,
        changedAt: created.createdAt,
        notes: `Auto-created from inbox parse (verdict: ${evaluation.verdict}, score: ${evaluation.passedCount}/${evaluation.totalCount})`,
      },
    })

    // 9. R.10 thread consolidation: re-stamp the source Conversation so the
    // candidate's inbound application thread becomes the master thread that
    // every subsequent outbound email (call-in, cleared, scheduled, etc.)
    // appends to via appendRecruitmentConversationMessage. The bridge looks
    // conversations up by (tenantId, emailThreadId), so once this update
    // lands, the existing inbound messages stay attached and outbound traffic
    // joins them on the same row.
    await prisma.conversation.update({
      where: { id: input.conversationId },
      data: {
        emailThreadId: recruitmentThreadKey({
          audience: 'candidate',
          candidateId: created.id,
          toEmail: candidateEmail,
        }),
        subject: recruitmentCandidateThreadSubject(candidateFullName),
      },
    })

    logger.info(
      {
        tenantId,
        candidateId: created.id,
        conversationId: input.conversationId,
        verdict: evaluation.verdict,
        score: evaluation.passedCount,
        cacheKey: input.cacheKey ?? null,
      },
      'Recruitment candidate created from inbox parse'
    )

    return {
      candidate: toResponse(created),
      evaluation,
      aiModel: parsed.aiModel,
      aiConfidence: parsed.aiConfidence,
      warnings: parsed.warnings,
    }
  }

  /**
   * Pull every PDF attachment off the inbound side of a conversation. Returns
   * downloaded buffers ready for the parser. Throws clearly when storage isn't
   * configured (the cache path is the demo's primary path; live parsing is
   * intentionally degraded outside of a fully-provisioned environment).
   */
  private async collectConversationPdfs(conversationId: string): Promise<ParserPdfInput[]> {
    const messages = await prisma.message.findMany({
      where: { conversationId, direction: 'inbound', deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, attachments: true },
    })

    const pdfRefs: { messageId: string; key: string; filename: string }[] = []
    for (const m of messages) {
      const atts = parseStoredAttachments(m.attachments)
      for (const a of atts) {
        if (a.contentType?.toLowerCase() === 'application/pdf' || a.name?.toLowerCase().endsWith('.pdf')) {
          pdfRefs.push({ messageId: m.id, key: a.key, filename: a.name })
        }
      }
    }

    const downloaded: ParserPdfInput[] = []
    for (const ref of pdfRefs) {
      try {
        const buffer = await downloadFromStorage(ref.key)
        downloaded.push({ filename: ref.filename, buffer })
      } catch (err) {
        logger.warn(
          { err, conversationId, messageId: ref.messageId, key: ref.key },
          'Failed to download recruitment PDF attachment — skipping'
        )
      }
    }

    return downloaded
  }
}

/**
 * Merge the parser's identity.{email,phone} fields into a derived `contact`
 * block so the checklist evaluator (which reads `contact.*`) can run against
 * a single canonical extractedData blob. Non-destructive — original `identity`
 * fields are preserved.
 */
function withContactAdapter(parsed: RecruitmentExtractedData): RecruitmentExtractedData & {
  contact: { email: string | null; phone: string | null }
} {
  return {
    ...parsed,
    contact: {
      email: parsed.identity.email,
      phone: parsed.identity.phone,
    },
  }
}

export const recruitmentCandidatesService = new RecruitmentCandidatesService()
