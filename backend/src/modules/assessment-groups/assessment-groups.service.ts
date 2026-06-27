import type { FastifyRequest } from 'fastify'
import type {
  AssessmentGroup,
  AssessmentGroupMember,
  ContactType,
  Prisma,
  PsiraGrade,
  RecruitmentCandidate,
  ShootingRange,
} from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { logger } from '../../utils/logger.js'
import { recruitmentStateService } from '../recruitment/recruitment-state.service.js'
import { selectNextRange } from '../shooting-ranges/shooting-ranges.service.js'
import { sendRecruitmentEmailQuiet } from '../recruitment-emails/recruitment-emails.service.js'
import { scheduleRangeAutoResponse } from '../recruitment-emails/range-auto-response.js'
import {
  GROUP_SIZE,
  type CancelGroupInput,
  type FormGroupInput,
  type GroupMemberResponse,
  type GroupResponse,
  type ListGroupsQuery,
  type OutcomeRecordingResult,
  type RecordOutcomesInput,
  type RecordRangeResponseInput,
  type SelectDateInput,
} from './assessment-groups.schema.js'
type GroupRow = Prisma.AssessmentGroupGetPayload<{
  include: {
    shootingRange: { select: { id: true; name: true } }
    members: {
      include: {
        candidate: { select: { id: true; fullName: true; email: true } }
      }
    }
  }
}>

function toMemberResponse(m: GroupRow['members'][number]): GroupMemberResponse {
  return {
    id: m.id,
    candidateId: m.candidateId,
    candidateName: m.candidate.fullName,
    candidateEmail: m.candidate.email,
    outcome: m.outcome,
    outcomeNotes: m.outcomeNotes,
    recordedAt: m.recordedAt?.toISOString() ?? null,
    recordedBy: m.recordedBy,
  }
}

function toGroupResponse(g: GroupRow): GroupResponse {
  return {
    id: g.id,
    tenantId: g.tenantId,
    groupNumber: g.groupNumber,
    status: g.status,
    proposedDates: (g.proposedDates as string[] | null) ?? null,
    selectedDate: g.selectedDate?.toISOString() ?? null,
    shootingRangeId: g.shootingRangeId,
    shootingRangeName: g.shootingRange?.name ?? null,
    members: g.members.map(toMemberResponse),
    createdBy: g.createdBy,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
    completedAt: g.completedAt?.toISOString() ?? null,
  }
}

const groupInclude = {
  shootingRange: { select: { id: true, name: true } },
  members: {
    include: {
      candidate: { select: { id: true, fullName: true, email: true } },
    },
  },
} as const

// Parse a candidate's fullName into first/last for the Contact row. Contacts
// require firstName and lastName; recruitment carries a single fullName.
function splitName(fullName: string): { firstName: string; lastName: string } {
  const trimmed = fullName.trim()
  if (!trimmed) return { firstName: 'Candidate', lastName: '' }
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) return { firstName: parts[0], lastName: '' }
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
}

function parseDateOrNull(v: unknown): Date | null {
  if (typeof v !== 'string' || !v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

function monthsFromNow(n: number): Date {
  const d = new Date()
  d.setMonth(d.getMonth() + n)
  return d
}

interface ContractorExpiries {
  firearmCompetent: boolean
  firstAidCertified: boolean
  psiraExpiryAt: Date | null
  firearmCompetencyExpiryAt: Date | null
  firstAidExpiryAt: Date | null
  medicalExpiryAt: Date | null
  idDocumentExpiryAt: Date | null
  driversLicenseExpiryAt: Date | null
  idNumber: string | null
  dateOfBirth: Date | null
}

// R.13: derive contractor compliance fields from a candidate's extractedData.
// Medical / first-aid / firearm-competency expiries + idNumber + DOB come from
// the parsed CV; PSIRA / ID-document / driver's-licence expiries are not present
// in extractedData, so sensible renewal-window defaults are applied.
export function extractExpiriesFromCandidate(extractedData: unknown): ContractorExpiries {
  const ed = (extractedData ?? {}) as {
    medical?: { expiryDate?: string | null } | null
    identity?: { idNumber?: string | null; dateOfBirth?: string | null } | null
    training?: {
      defensiveDriving?: boolean | null
      firstAid?: { expiryDate?: string | null } | null
      firearmCompetency?: { present?: boolean | null; expiryDate?: string | null } | null
    } | null
  }
  const training = ed.training ?? {}
  const fc = training.firearmCompetency ?? null
  const fa = training.firstAid ?? null
  const firearmCompetent = !!fc && fc.present !== false
  const firstAidCertified = !!fa
  return {
    firearmCompetent,
    firstAidCertified,
    psiraExpiryAt: monthsFromNow(24),
    firearmCompetencyExpiryAt: firearmCompetent ? parseDateOrNull(fc?.expiryDate) : null,
    firstAidExpiryAt: firstAidCertified ? parseDateOrNull(fa?.expiryDate) : null,
    medicalExpiryAt: parseDateOrNull(ed.medical?.expiryDate),
    idDocumentExpiryAt: monthsFromNow(60),
    driversLicenseExpiryAt: training.defensiveDriving ? monthsFromNow(48) : null,
    idNumber: ed.identity?.idNumber ?? null,
    dateOfBirth: parseDateOrNull(ed.identity?.dateOfBirth),
  }
}

// Per-candidate promotion. Runs inside a transaction so the (Contact create
// or update) + ContractorProfile create + RecruitmentCandidate update +
// state transition all commit together — or none do.
async function promoteCandidate(
  tenantId: string,
  candidateId: string,
  userId: string,
  notes: string | null | undefined
): Promise<{ contractorProfileId: string; contactId: string; warnings: string[] }> {
  return prisma.$transaction(async (tx) => {
    const candidate = await tx.recruitmentCandidate.findFirst({
      where: { id: candidateId, tenantId },
    })
    if (!candidate) throw new NotFoundError('RecruitmentCandidate', candidateId)
    if (candidate.status !== 'assessment_booked') {
      throw new BadRequestError(
        `Cannot promote: candidate ${candidateId} is in '${candidate.status}', expected 'assessment_booked'`
      )
    }
    if (candidate.promotedContractorProfileId) {
      throw new ConflictError(`Candidate ${candidateId} has already been promoted`)
    }

    const warnings: string[] = []
    const extracted = (candidate.extractedData ?? {}) as {
      training?: { psiraGrade?: PsiraGrade | null; psiraNumber?: string | null }
      identity?: { fullName?: string | null }
    }

    const psiraGrade = extracted.training?.psiraGrade ?? null
    const psiraNumber = extracted.training?.psiraNumber ?? null
    // Architectural call (R.2): leave psiraGrade null when unknown, surface
    // a warning so the operator can fill it in on the contractor page.
    if (!psiraGrade) warnings.push('psira_grade_missing')
    if (!psiraNumber) warnings.push('psira_number_missing')

    // Find an existing contact with this email (tenant-scoped).
    const existingContact = await tx.contact.findFirst({
      where: { tenantId, email: candidate.email, deletedAt: null },
      include: { contractorProfile: true },
    })

    let contactId: string

    if (existingContact) {
      const t = existingContact.contactType as ContactType | null
      if (t === 'contractor' && existingContact.contractorProfile) {
        throw new ConflictError(
          `Contact ${existingContact.id} (email ${candidate.email}) is already a promoted contractor`
        )
      }
      // Per architectural call: allow upgrades from null/'lead', error on any other set type.
      if (t !== null && t !== 'lead' && t !== 'contractor') {
        throw new ConflictError(
          `Contact ${existingContact.id} already exists as '${t}'. Operator must reconcile before promotion.`
        )
      }
      contactId = existingContact.id
      // Bump to contractor if not already.
      if (t !== 'contractor') {
        await tx.contact.update({
          where: { id: existingContact.id },
          data: { contactType: 'contractor' },
        })
      }
    } else {
      // No matching contact — create one.
      const { firstName, lastName } = splitName(candidate.fullName)
      const newContact = await tx.contact.create({
        data: {
          tenantId,
          firstName,
          lastName,
          email: candidate.email,
          phone: candidate.phone ?? null,
          contactType: 'contractor',
          ownerId: userId,
          createdBy: userId,
        },
      })
      contactId = newContact.id
    }

    // Create the ContractorProfile. firearmCompetent/firstAidCertified are
    // copied from extractedData when present so the contractor row matches
    // what the checklist said about them. R.13: certification expiries are
    // carried through from extractedData (medical / first aid / firearm
    // competency / id number / DOB). PSIRA, ID-document and driver's-licence
    // expiries are not present in extractedData, so sensible renewal-window
    // defaults are set so the contractor's compliance surface is complete.
    const exp = extractExpiriesFromCandidate(candidate.extractedData)
    const profile = await tx.contractorProfile.create({
      data: {
        tenantId,
        contactId,
        psiraGrade,
        psiraNumber,
        firearmCompetent: exp.firearmCompetent,
        firstAidCertified: exp.firstAidCertified,
        psiraExpiryAt: exp.psiraExpiryAt,
        firearmCompetencyExpiryAt: exp.firearmCompetencyExpiryAt,
        firstAidExpiryAt: exp.firstAidExpiryAt,
        medicalExpiryAt: exp.medicalExpiryAt,
        idDocumentExpiryAt: exp.idDocumentExpiryAt,
        driversLicenseExpiryAt: exp.driversLicenseExpiryAt,
        idNumber: exp.idNumber,
        dateOfBirth: exp.dateOfBirth,
        active: true,
        createdBy: userId,
      },
    })

    // Link the candidate row and set promotion timestamps.
    await tx.recruitmentCandidate.update({
      where: { id: candidateId },
      data: {
        contactId,
        promotedContractorProfileId: profile.id,
        promotedAt: new Date(),
      },
    })

    // State transition to passed_assessment — uses the state machine inside
    // the same transaction so the history row commits atomically.
    await recruitmentStateService.transitionCandidate(
      tenantId,
      candidateId,
      'passed_assessment',
      userId,
      notes ?? undefined,
      tx
    )

    return { contractorProfileId: profile.id, contactId, warnings }
  })
}

export class AssessmentGroupsService {
  async list(
    request: FastifyRequest,
    query: ListGroupsQuery
  ): Promise<{
    items: GroupResponse[]
    pagination: ReturnType<typeof buildPaginationMeta>
  }> {
    const tenantId = request.tenant!.id

    const where: Prisma.AssessmentGroupWhereInput = { tenantId }
    if (query.status) where.status = query.status

    const [rows, total] = await Promise.all([
      prisma.assessmentGroup.findMany({
        where,
        include: groupInclude,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.assessmentGroup.count({ where }),
    ])

    return {
      items: rows.map(toGroupResponse),
      pagination: buildPaginationMeta(total, {
        page: query.page,
        limit: query.limit,
        sortOrder: query.sortOrder,
      }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<GroupResponse> {
    const tenantId = request.tenant!.id
    const row = await prisma.assessmentGroup.findFirst({
      where: { id, tenantId },
      include: groupInclude,
    })
    if (!row) throw new NotFoundError('AssessmentGroup', id)
    return toGroupResponse(row)
  }

  /**
   * R.8: Return the range conversation thread for this group — the same
   * data the inbox surfaces under the Recruitment filter, contextualised
   * for the group detail page so the operator can see the range's actual
   * reply (and click proposed dates directly from the message).
   */
  async getRangeConversation(
    request: FastifyRequest,
    id: string
  ): Promise<{
    groupId: string
    groupNumber: number
    conversationId: string | null
    conversationSubject: string | null
    rangeEmail: string | null
    rangeName: string | null
    messages: Array<{
      id: string
      direction: 'inbound' | 'outbound'
      content: string
      createdAt: string
      templateKey: string | null
      parsedDates: string[] | null
      subject: string | null
    }>
  }> {
    const tenantId = request.tenant!.id
    const group = await prisma.assessmentGroup.findFirst({
      where: { id, tenantId },
      include: { shootingRange: { select: { name: true, contactEmail: true } } },
    })
    if (!group) throw new NotFoundError('AssessmentGroup', id)

    const rangeEmail = group.shootingRange?.contactEmail?.toLowerCase() ?? null
    if (!rangeEmail) {
      return {
        groupId: group.id,
        groupNumber: group.groupNumber,
        conversationId: null,
        conversationSubject: null,
        rangeEmail: null,
        rangeName: group.shootingRange?.name ?? null,
        messages: [],
      }
    }

    const threadKey = `recr:group:${group.id}:${rangeEmail}`
    const conv = await prisma.conversation.findFirst({
      where: { tenantId, emailThreadId: threadKey, deletedAt: null },
      include: { messages: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } } },
    })

    const messages =
      conv?.messages.map((m) => {
        const headers = (m.emailHeaders ?? {}) as Record<string, string>
        const parsedRaw = headers['X-Recruitment-Parsed-Dates']
        let parsedDates: string[] | null = null
        if (parsedRaw) {
          try {
            const arr = JSON.parse(parsedRaw)
            if (Array.isArray(arr)) parsedDates = arr.map(String)
          } catch {
            parsedDates = null
          }
        }
        return {
          id: m.id,
          direction: m.direction as 'inbound' | 'outbound',
          content: m.content,
          createdAt: m.createdAt.toISOString(),
          templateKey: headers['X-Recruitment-Template'] ?? null,
          parsedDates,
          subject: headers['X-Recruitment-Subject'] ?? null,
        }
      }) ?? []

    return {
      groupId: group.id,
      groupNumber: group.groupNumber,
      conversationId: conv?.id ?? null,
      conversationSubject: conv?.subject ?? null,
      rangeEmail,
      rangeName: group.shootingRange?.name ?? null,
      messages,
    }
  }

  /**
   * R.8: Tell the UI whether enough candidates are pooled in
   * 'awaiting_assessment' to auto-form a group. Returns the next round-robin
   * range so the banner can show "Auto-form Group #N — Brakpan Range" with
   * one click. When fewer than GROUP_SIZE candidates are awaiting, the
   * banner stays hidden (eligible=false).
   */
  async getAutoFormSuggestion(
    request: FastifyRequest
  ): Promise<{
    eligible: boolean
    awaitingCount: number
    groupSize: number
    candidateIds: string[]
    nextGroupNumber: number
    suggestedRange: { id: string; name: string } | null
  }> {
    const tenantId = request.tenant!.id

    const awaiting = await prisma.recruitmentCandidate.findMany({
      where: { tenantId, status: 'awaiting_assessment' },
      orderBy: { statusChangedAt: 'asc' }, // oldest-waiting first
      select: { id: true },
      take: 6, // GROUP_SIZE — only need the leading edge for the banner
    })

    const awaitingCount = await prisma.recruitmentCandidate.count({
      where: { tenantId, status: 'awaiting_assessment' },
    })

    const range = awaitingCount >= 6 ? await selectNextRange(tenantId) : null
    const last = await prisma.assessmentGroup.findFirst({
      where: { tenantId },
      orderBy: { groupNumber: 'desc' },
      select: { groupNumber: true },
    })

    return {
      eligible: awaitingCount >= 6,
      awaitingCount,
      groupSize: 6,
      candidateIds: awaiting.slice(0, 6).map((c) => c.id),
      nextGroupNumber: (last?.groupNumber ?? 0) + 1,
      suggestedRange: range ? { id: range.id, name: range.name } : null,
    }
  }

  /**
   * Form a new group of exactly GROUP_SIZE candidates. All candidates must
   * be in 'awaiting_assessment' status and same tenant. Range is round-robin
   * unless an explicit shootingRangeId is provided (and validated).
   *
   * Single transaction: group + members + per-candidate state transitions +
   * range.lastAssignedAt update.
   */
  async formGroup(request: FastifyRequest, input: FormGroupInput): Promise<GroupResponse> {
    return this.formGroupInternal({
      tenantId: request.tenant!.id,
      userId: request.user!.userId,
      tenantSlug: request.tenant!.slug,
      input,
    })
  }

  /**
   * R.11: Internal entry — same logic as formGroup() but driven by
   * (tenantId, userId, tenantSlug) so the server-side strict auto-form
   * trigger can call this without a Fastify request object.
   */
  async formGroupInternal(args: {
    tenantId: string
    userId: string
    tenantSlug: string
    input: FormGroupInput
  }): Promise<GroupResponse> {
    const { tenantId, userId, tenantSlug, input } = args

    // Dedupe — same candidate cannot appear twice in the same group.
    const uniqueIds = new Set(input.candidateIds)
    if (uniqueIds.size !== input.candidateIds.length) {
      throw new BadRequestError('Duplicate candidate id in formGroup payload')
    }

    // Validate every candidate is awaiting_assessment and tenant-owned.
    const candidates = await prisma.recruitmentCandidate.findMany({
      where: { tenantId, id: { in: input.candidateIds } },
      select: { id: true, status: true, fullName: true, email: true },
    })
    if (candidates.length !== input.candidateIds.length) {
      const found = new Set(candidates.map((c) => c.id))
      const missing = input.candidateIds.filter((id) => !found.has(id))
      throw new BadRequestError(`Candidate(s) not found in this tenant: ${missing.join(', ')}`)
    }
    const wrongStatus = candidates.filter((c) => c.status !== 'awaiting_assessment')
    if (wrongStatus.length > 0) {
      throw new BadRequestError(
        `Cannot form group: ${wrongStatus
          .map((c) => `${c.id} is '${c.status}'`)
          .join(', ')}. All candidates must be in 'awaiting_assessment'.`
      )
    }

    // Resolve range. Explicit choice wins; otherwise round-robin.
    let range: ShootingRange | null = null
    if (input.shootingRangeId) {
      const r = await prisma.shootingRange.findFirst({
        where: { id: input.shootingRangeId, tenantId },
      })
      if (!r) throw new NotFoundError('ShootingRange', input.shootingRangeId)
      if (!r.active) {
        throw new BadRequestError(`ShootingRange ${r.id} is inactive`)
      }
      range = r
    } else {
      range = await selectNextRange(tenantId)
      // It's OK for range to be null here — group is created at 'forming' and
      // operator can assign a range later. Most demos seed 3 ranges, so this
      // is mostly defensive.
    }

    const created = await prisma.$transaction(async (tx) => {
      // Compute next groupNumber for this tenant (max + 1).
      const last = await tx.assessmentGroup.findFirst({
        where: { tenantId },
        orderBy: { groupNumber: 'desc' },
        select: { groupNumber: true },
      })
      const groupNumber = (last?.groupNumber ?? 0) + 1

      // R.12: groups always start at 'forming'. The range booking email is
      // deferred until the operator clicks "Send to Range" on a full group
      // (see sendToRange below). Pre-assigning the range here just records
      // which range the booking will go to — no email fires yet.
      const group = await tx.assessmentGroup.create({
        data: {
          tenantId,
          groupNumber,
          status: 'forming',
          shootingRangeId: range?.id ?? null,
          createdBy: userId,
          members: {
            create: input.candidateIds.map((candidateId) => ({
              tenantId,
              candidateId,
            })),
          },
        },
      })

      // Transition every candidate to 'grouped' (passes through state machine
      // so history rows are written atomically with the membership rows).
      for (const c of candidates) {
        await recruitmentStateService.transitionCandidate(
          tenantId,
          c.id,
          'grouped',
          userId,
          `Added to group #${groupNumber}`,
          tx
        )
      }

      // Bump range.lastAssignedAt for round-robin fairness.
      if (range) {
        await tx.shootingRange.update({
          where: { id: range.id },
          data: { lastAssignedAt: new Date() },
        })
      }

      return tx.assessmentGroup.findUniqueOrThrow({
        where: { id: group.id },
        include: groupInclude,
      })
    })

    logger.info(
      {
        tenantId,
        groupId: created.id,
        groupNumber: created.groupNumber,
        shootingRangeId: created.shootingRangeId,
        memberCount: input.candidateIds.length,
      },
      'Assessment group formed'
    )

    // R.12: range booking email is deferred to sendToRange(). Group sits
    // in 'forming' with the pre-assigned range until the operator clicks
    // "Send to Range" on the full group.

    return toGroupResponse(created)
  }

  /**
   * R.12: Operator-triggered send. Validates the group is a full forming
   * group with a pre-assigned range, fires the range booking email, schedules
   * the demo-mode auto-response, and transitions to 'range_contacted'.
   *
   * Called when the operator clicks "Send to Range" on the Group detail page.
   * Members are NOT transitioned here (they're already 'grouped' from when
   * they were added to the forming group).
   */
  async sendToRange(request: FastifyRequest, id: string): Promise<GroupResponse> {
    const tenantId = request.tenant!.id
    const tenantSlug = request.tenant!.slug
    const userId = request.user!.userId

    const group = await prisma.assessmentGroup.findFirst({
      where: { id, tenantId },
      include: groupInclude,
    })
    if (!group) throw new NotFoundError('AssessmentGroup', id)
    if (group.status !== 'forming') {
      throw new BadRequestError(
        `Cannot send to range: group is in '${group.status}'. Expected 'forming'.`
      )
    }
    if (group.members.length !== GROUP_SIZE) {
      throw new BadRequestError(
        `Cannot send to range: group has ${group.members.length} of ${GROUP_SIZE} members.`
      )
    }
    if (!group.shootingRangeId) {
      throw new BadRequestError(
        'Cannot send to range: group has no assigned shooting range. Assign a range first.'
      )
    }
    const range = await prisma.shootingRange.findFirst({
      where: { id: group.shootingRangeId, tenantId },
    })
    if (!range) throw new NotFoundError('ShootingRange', group.shootingRangeId)
    if (!range.active) {
      throw new BadRequestError(`Assigned shooting range '${range.name}' is inactive.`)
    }

    const updated = await prisma.assessmentGroup.update({
      where: { id },
      data: { status: 'range_contacted' },
      include: groupInclude,
    })

    const respondBy = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    await sendRecruitmentEmailQuiet({
      tenantId,
      candidateId: group.members[0].candidateId,
      groupId: updated.id,
      templateKey: 'range_booking_request',
      toEmail: range.contactEmail,
      renderedBy: userId,
      variables: {
        rangeName: range.name,
        candidateCount: group.members.length,
        tenantName: tenantSlug,
        groupNumber: updated.groupNumber,
        reqRespondBy: respondBy.toISOString().slice(0, 10),
      },
    })

    await scheduleRangeAutoResponse({
      tenantId,
      groupId: updated.id,
      candidateId: group.members[0].candidateId,
      groupNumber: updated.groupNumber,
      rangeId: range.id,
      rangeName: range.name,
      rangeEmail: range.contactEmail,
    })

    logger.info(
      { tenantId, groupId: updated.id, groupNumber: updated.groupNumber, rangeId: range.id },
      'Range booking sent (operator-triggered)'
    )

    return toGroupResponse(updated)
  }

  /**
   * Operator records the range's email reply. Stores proposedDates on the
   * group; transitions 'forming' → 'range_contacted' if no range was assigned
   * at formation (operator manually contacted one). Otherwise no state change.
   */
  async recordRangeResponse(
    request: FastifyRequest,
    id: string,
    input: RecordRangeResponseInput
  ): Promise<GroupResponse> {
    const tenantId = request.tenant!.id
    const group = await prisma.assessmentGroup.findFirst({
      where: { id, tenantId },
      select: { id: true, status: true },
    })
    if (!group) throw new NotFoundError('AssessmentGroup', id)
    if (group.status !== 'forming' && group.status !== 'range_contacted') {
      throw new BadRequestError(
        `Cannot record range response: group is in '${group.status}'. Expected 'forming' or 'range_contacted'.`
      )
    }

    const updated = await prisma.assessmentGroup.update({
      where: { id },
      data: {
        proposedDates: input.proposedDates as unknown as Prisma.InputJsonValue,
        status: 'range_contacted',
      },
      include: groupInclude,
    })
    return toGroupResponse(updated)
  }

  /**
   * Operator confirms a date from the range's proposals (or a manually-
   * negotiated alternative). Transitions group to 'confirmed' and bulk-
   * transitions all member candidates from 'grouped' → 'assessment_booked'.
   *
   * Per the R.2 architectural call: range responding with dates IS implicit
   * confirmation; operator picking one IS final confirmation. No separate
   * "range agreed" step.
   */
  async selectDate(request: FastifyRequest, id: string, input: SelectDateInput): Promise<GroupResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const group = await prisma.assessmentGroup.findFirst({
      where: { id, tenantId },
      include: { members: { select: { candidateId: true } } },
    })
    if (!group) throw new NotFoundError('AssessmentGroup', id)
    if (group.status !== 'range_contacted' && group.status !== 'date_selected') {
      throw new BadRequestError(`Cannot select date: group is in '${group.status}'. Expected 'range_contacted'.`)
    }

    const selected = new Date(input.selectedDate)
    if (Number.isNaN(selected.getTime())) {
      throw new BadRequestError(`Invalid selectedDate '${input.selectedDate}'`)
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.assessmentGroup.update({
        where: { id },
        data: {
          selectedDate: selected,
          status: 'confirmed',
        },
      })

      for (const m of group.members) {
        await recruitmentStateService.transitionCandidate(
          tenantId,
          m.candidateId,
          'assessment_booked',
          userId,
          `Group #${group.groupNumber} confirmed for ${selected.toISOString()}`,
          tx
        )
      }

      return tx.assessmentGroup.findUniqueOrThrow({
        where: { id },
        include: groupInclude,
      })
    })

    logger.info({ tenantId, groupId: id, selectedDate: selected.toISOString() }, 'Assessment group date confirmed')

    // R.3 emails — fire post-commit. Range gets one confirmation; each
    // member candidate gets a personalised "your assessment is scheduled"
    // email. All fire-and-forget; failures are logged but don't roll back
    // the transition.
    //
    // The groupInclude only selects the range's id + name to keep GET
    // payloads lean. For email purposes we need the range's contactEmail,
    // so re-fetch the range row directly when present.
    const rangeRow = updated.shootingRangeId
      ? await prisma.shootingRange.findFirst({ where: { id: updated.shootingRangeId, tenantId } })
      : null

    if (rangeRow) {
      const candidateNames = updated.members.map((m) => m.candidate.fullName).join(', ')
      await sendRecruitmentEmailQuiet({
        tenantId,
        candidateId: updated.members[0]?.candidateId ?? '',
        groupId: updated.id,
        templateKey: 'range_booking_confirmation',
        toEmail: rangeRow.contactEmail,
        renderedBy: userId,
        variables: {
          rangeName: rangeRow.name,
          assessmentDate: selected.toISOString().slice(0, 10),
          candidateNames,
          groupNumber: updated.groupNumber,
          tenantName: request.tenant!.slug,
        },
      })
    }

    // Per-candidate scheduled emails. Time defaults to 09:00 — operator
    // refines in R.4 when the UI lands.
    const assessmentDate = selected.toISOString().slice(0, 10)
    const assessmentTime = '09:00'
    const rangeAddress = rangeRow?.name ?? 'Address to be confirmed'
    for (const m of updated.members) {
      await sendRecruitmentEmailQuiet({
        tenantId,
        candidateId: m.candidateId,
        groupId: updated.id,
        templateKey: 'assessment_scheduled',
        toEmail: m.candidate.email,
        renderedBy: userId,
        variables: {
          candidateName: m.candidate.fullName,
          assessmentDate,
          assessmentTime,
          rangeName: rangeRow?.name ?? 'TBD',
          rangeAddress,
          groupNumber: updated.groupNumber,
        },
      })
    }

    return toGroupResponse(updated)
  }

  /**
   * Record per-candidate outcomes after the assessment runs. Passed
   * candidates are promoted to ContractorProfile (atomic per candidate);
   * failed candidates transition to do_not_use. Group transitions to
   * completed. Per-candidate failures are surfaced in the response without
   * blocking the rest of the batch.
   */
  async recordOutcomes(
    request: FastifyRequest,
    id: string,
    input: RecordOutcomesInput
  ): Promise<OutcomeRecordingResult> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const group = await prisma.assessmentGroup.findFirst({
      where: { id, tenantId },
      include: { members: true, shootingRange: { select: { name: true } } },
    })
    if (!group) throw new NotFoundError('AssessmentGroup', id)
    if (group.status !== 'confirmed') {
      throw new BadRequestError(`Cannot record outcomes: group is in '${group.status}'. Expected 'confirmed'.`)
    }

    // R.10: range name + assessment date are used by both the assessment_passed
    // (welcome to manpower) and assessment_failed templates.
    const rangeName = group.shootingRange?.name ?? 'the shooting range'
    const assessmentDateStr = group.selectedDate ? group.selectedDate.toISOString().slice(0, 10) : 'recently'

    // Map outcomes by candidateId for lookup.
    const outcomeByCandidate = new Map(input.outcomes.map((o) => [o.candidateId, o]))
    const memberByCandidate = new Map(group.members.map((m) => [m.candidateId, m]))

    // Validate every outcome's candidateId is actually in this group.
    for (const o of input.outcomes) {
      if (!memberByCandidate.has(o.candidateId)) {
        throw new BadRequestError(`Candidate ${o.candidateId} is not a member of group ${id}`)
      }
    }

    const promotions: OutcomeRecordingResult['promotions'] = []
    const failures: OutcomeRecordingResult['failures'] = []
    const now = new Date()

    // Step 1: per-member outcome record + state transitions. Each candidate
    // is handled in its own try/catch — one failure doesn't block siblings.
    for (const [candidateId, o] of outcomeByCandidate) {
      const member = memberByCandidate.get(candidateId)!
      try {
        if (o.outcome === 'passed') {
          // Promotion (transactional) — also writes the state transition.
          const result = await promoteCandidate(tenantId, candidateId, userId, o.notes)
          await prisma.assessmentGroupMember.update({
            where: { id: member.id },
            data: {
              outcome: 'passed',
              outcomeNotes: o.notes ?? null,
              recordedBy: userId,
              recordedAt: now,
            },
          })
          promotions.push({ candidateId, ...result })
          // R.10: post-commit, fire the assessment_passed (welcome to manpower)
          // email. Look up the candidate's contact details from the same row
          // we already touched so we keep one round-trip per branch.
          const promoted = await prisma.recruitmentCandidate.findFirst({
            where: { id: candidateId, tenantId },
            select: { fullName: true, email: true },
          })
          if (promoted) {
            await sendRecruitmentEmailQuiet({
              tenantId,
              candidateId,
              groupId: group.id,
              templateKey: 'assessment_passed',
              toEmail: promoted.email,
              renderedBy: userId,
              variables: {
                candidateName: promoted.fullName,
                rangeName,
                assessmentDate: assessmentDateStr,
              },
            })
          }
        } else {
          // Failed: do_not_use + member outcome.
          await prisma.$transaction(async (tx) => {
            await tx.assessmentGroupMember.update({
              where: { id: member.id },
              data: {
                outcome: 'failed',
                outcomeNotes: o.notes ?? null,
                recordedBy: userId,
                recordedAt: now,
              },
            })
            await recruitmentStateService.transitionCandidate(
              tenantId,
              candidateId,
              'do_not_use',
              userId,
              o.notes ?? `Failed assessment in group #${group.groupNumber}`,
              tx
            )
            await tx.recruitmentCandidate.update({
              where: { id: candidateId },
              data: { doNotUseReason: o.notes ?? 'Failed firearm assessment' },
            })
          })
          // R.3: post-commit, fire the assessment_failed email. We look up
          // the candidate again rather than reuse `member` (member doesn't
          // carry fullName/email — those live on the candidate row).
          const cand = await prisma.recruitmentCandidate.findFirst({
            where: { id: candidateId, tenantId },
            select: { fullName: true, email: true },
          })
          if (cand) {
            await sendRecruitmentEmailQuiet({
              tenantId,
              candidateId,
              groupId: group.id,
              templateKey: 'assessment_failed',
              toEmail: cand.email,
              renderedBy: userId,
              variables: {
                candidateName: cand.fullName,
                assessmentDate: group.selectedDate ? group.selectedDate.toISOString().slice(0, 10) : 'recently',
              },
            })
          }
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'unknown error'
        failures.push({ candidateId, reason })
        logger.error(
          { tenantId, groupId: id, candidateId, err, outcome: o.outcome },
          'Failed to record outcome for candidate'
        )
      }
    }

    // Step 2: flip group to completed regardless (operator can re-attempt
    // failed candidates individually via the candidate detail page).
    const updated = await prisma.assessmentGroup.update({
      where: { id },
      data: { status: 'completed', completedAt: now },
      include: groupInclude,
    })

    return { group: toGroupResponse(updated), promotions, failures }
  }

  /**
   * Cancel a group from any non-terminal state. Members in 'grouped' or
   * 'assessment_booked' transition back to 'awaiting_assessment' so they
   * can be regrouped. Promoted candidates (passed_assessment) are not
   * touched — promotion is irreversible at this layer.
   */
  async cancel(request: FastifyRequest, id: string, input: CancelGroupInput): Promise<GroupResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const group = await prisma.assessmentGroup.findFirst({
      where: { id, tenantId },
      include: { members: true },
    })
    if (!group) throw new NotFoundError('AssessmentGroup', id)
    if (group.status === 'completed' || group.status === 'cancelled') {
      throw new BadRequestError(`Cannot cancel: group is already in '${group.status}'`)
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.assessmentGroup.update({
        where: { id },
        data: { status: 'cancelled', completedAt: new Date() },
      })

      // Revert candidate statuses. Read fresh status from DB inside tx — a
      // member could already have been transitioned by another flow (e.g.
      // manual recording) since we loaded `group` above.
      const memberIds = group.members.map((m) => m.candidateId)
      const fresh = await tx.recruitmentCandidate.findMany({
        where: { tenantId, id: { in: memberIds } },
        select: { id: true, status: true },
      })
      for (const c of fresh) {
        if (c.status === 'grouped' || c.status === 'assessment_booked') {
          await recruitmentStateService.transitionCandidate(
            tenantId,
            c.id,
            'awaiting_assessment',
            userId,
            input.reason ?? `Group #${group.groupNumber} cancelled`,
            tx
          )
        }
      }

      return tx.assessmentGroup.findUniqueOrThrow({
        where: { id },
        include: groupInclude,
      })
    })

    logger.info({ tenantId, groupId: id, reason: input.reason ?? null }, 'Assessment group cancelled')

    return toGroupResponse(updated)
  }
}

export const assessmentGroupsService = new AssessmentGroupsService()

// Re-export the candidate type so route handlers can return it.
export type { RecruitmentCandidate, AssessmentGroup, AssessmentGroupMember }
export { GROUP_SIZE } from './assessment-groups.schema.js'
