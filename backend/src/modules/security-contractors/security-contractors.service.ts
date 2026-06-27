import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { NotFoundError, ConflictError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import type {
  CreateContractorInput,
  UpdateContractorInput,
  ListContractorsQuery,
  ContractorResponse,
  ContractorDocument,
  ContractorStatusInfo,
  ContractorStatusAssignmentPreview,
  ContractorAssignmentRow,
  ContractorAssignmentsResponse,
  ContractorAssignmentsQuery,
  ContractorRecruitmentSource,
} from './security-contractors.schema.js'

// Row shape returned by the Contact-with-profile include used everywhere.
type ContractorRow = Prisma.ContactGetPayload<{
  include: {
    contractorProfile: true
    primaryBranch: { select: { id: true; name: true; code: true } }
  }
}>

// Phase 8.5 — assignment shape used by the status computation. Kept minimal so
// the batch query for the list page stays cheap.
interface StatusAssignment {
  id: string
  contractorId: string // Contact.id
  dealId: string
  dealName: string
  role: string
  startAt: Date
  endAt: Date
  status: string
  isOverride: boolean
}

/**
 * Pure status computation from (active, assignments). Used both per-row in
 * the detail endpoints and batched in the list endpoint. Order of precedence:
 *   off_roster > on_duty > booked > available.
 *
 * "on_duty" is strictly status='on_site' (manual, authoritative — matches the
 * Phase 8.1 state machine where the operator flips the assignment to on_site
 * when the contractor physically arrives). Time-active assigned/confirmed
 * windows count toward "current" but NOT toward on_duty.
 */
function computeContractorStatus(
  active: boolean,
  assignments: StatusAssignment[],
  now: Date = new Date()
): ContractorStatusInfo {
  if (!active) {
    return { status: 'off_roster', currentAssignment: null, nextAssignmentStart: null, totalUpcoming: 0 }
  }

  const t = now.getTime()
  const onSite = assignments.filter((a) => a.status === 'on_site')
  const timeActive = assignments.filter(
    (a) =>
      (a.status === 'assigned' || a.status === 'confirmed') &&
      a.startAt.getTime() <= t &&
      a.endAt.getTime() > t
  )
  const upcoming = assignments.filter(
    (a) => (a.status === 'assigned' || a.status === 'confirmed') && a.startAt.getTime() > t
  )

  const preview = (a: StatusAssignment | undefined): ContractorStatusAssignmentPreview | null =>
    a
      ? {
          id: a.id,
          dealId: a.dealId,
          dealName: a.dealName,
          role: a.role,
          startAt: a.startAt.toISOString(),
          endAt: a.endAt.toISOString(),
          status: a.status,
          isOverride: a.isOverride,
        }
      : null

  upcoming.sort((a, b) => a.startAt.getTime() - b.startAt.getTime())

  if (onSite.length > 0) {
    return {
      status: 'on_duty',
      currentAssignment: preview(onSite[0]),
      nextAssignmentStart: upcoming[0]?.startAt.toISOString() ?? null,
      totalUpcoming: upcoming.length,
    }
  }
  if (timeActive.length > 0 || upcoming.length > 0) {
    return {
      status: 'booked',
      currentAssignment: preview(timeActive[0]),
      nextAssignmentStart: upcoming[0]?.startAt.toISOString() ?? null,
      totalUpcoming: upcoming.length,
    }
  }
  return { status: 'available', currentAssignment: null, nextAssignmentStart: null, totalUpcoming: 0 }
}

/**
 * Batch-fetch the assignments needed to compute status for a set of
 * contractors, then run computeContractorStatus per row. Single query, no N+1.
 * Returns a Map keyed by Contact.id (matches ContractorAssignment.contractorId).
 *
 * Filters at the DB level: tenant scope, contact ids in scope, status not in
 * (cancelled, completed). We deliberately don't filter by time here — the
 * computeStatus function decides what's current vs upcoming based on `now`.
 */
async function fetchStatusAssignmentsForContacts(
  tenantId: string,
  contactIds: string[]
): Promise<Map<string, StatusAssignment[]>> {
  if (contactIds.length === 0) return new Map()
  const rows = await prisma.contractorAssignment.findMany({
    where: {
      tenantId,
      contractorId: { in: contactIds },
      status: { notIn: ['cancelled', 'completed'] },
    },
    select: {
      id: true,
      contractorId: true,
      dealId: true,
      role: true,
      startAt: true,
      endAt: true,
      status: true,
      isOverride: true,
      deal: { select: { name: true } },
    },
  })
  const m = new Map<string, StatusAssignment[]>()
  for (const r of rows) {
    const arr = m.get(r.contractorId) ?? []
    arr.push({
      id: r.id,
      contractorId: r.contractorId,
      dealId: r.dealId,
      dealName: r.deal.name,
      role: r.role,
      startAt: r.startAt,
      endAt: r.endAt,
      status: r.status,
      isOverride: r.isOverride,
    })
    m.set(r.contractorId, arr)
  }
  return m
}

function toResponse(
  row: ContractorRow,
  status: ContractorStatusInfo,
  recruitmentSource?: ContractorRecruitmentSource | null
): ContractorResponse {
  // Profile is nullable in TS but always present at runtime — every contractor
  // is created with one via the transaction in create(). Throw if not.
  if (!row.contractorProfile) {
    throw new Error(`ContractorProfile missing for contact ${row.id}. Data integrity bug.`)
  }
  const p = row.contractorProfile
  return {
    id: p.id,
    contactId: row.id,
    tenantId: row.tenantId,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    phone: row.phone,
    mobile: row.mobile,
    primaryBranchId: row.primaryBranchId,
    primaryBranch: row.primaryBranch
      ? { id: row.primaryBranch.id, name: row.primaryBranch.name, code: row.primaryBranch.code }
      : null,
    psiraGrade: p.psiraGrade,
    psiraNumber: p.psiraNumber,
    firearmCompetent: p.firearmCompetent,
    firstAidCertified: p.firstAidCertified,
    defensiveDriving: p.defensiveDriving,
    documents: (p.documents as unknown as ContractorDocument[]) ?? [],
    notes: p.notes,
    active: p.active,
    psiraExpiryAt: p.psiraExpiryAt?.toISOString() ?? null,
    firearmCompetencyExpiryAt: p.firearmCompetencyExpiryAt?.toISOString() ?? null,
    firstAidExpiryAt: p.firstAidExpiryAt?.toISOString() ?? null,
    medicalExpiryAt: p.medicalExpiryAt?.toISOString() ?? null,
    idDocumentExpiryAt: p.idDocumentExpiryAt?.toISOString() ?? null,
    driversLicenseExpiryAt: p.driversLicenseExpiryAt?.toISOString() ?? null,
    idNumber: p.idNumber,
    dateOfBirth: p.dateOfBirth?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    status,
    // Only present on the detail endpoint — list/create/update don't set this.
    ...(recruitmentSource !== undefined ? { recruitmentSource } : {}),
  }
}

/**
 * Phase R.6 — load the recruitment lineage for a contractor profile, if it
 * has one. Returns null when the contractor was created manually (no
 * RecruitmentCandidate.promotedContractorProfileId pointing at this profile).
 *
 * Picks the AssessmentGroup the candidate passed at via the
 * `passed`-outcome member row; that's the lineage the operator actually
 * cares about. Earlier do-not-use group memberships are intentionally not
 * surfaced here.
 */
async function fetchRecruitmentSourceForProfile(
  tenantId: string,
  contractorProfileId: string
): Promise<ContractorRecruitmentSource | null> {
  const candidate = await prisma.recruitmentCandidate.findFirst({
    where: { tenantId, promotedContractorProfileId: contractorProfileId },
    select: {
      id: true,
      fullName: true,
      promotedAt: true,
      groupMemberships: {
        where: { outcome: 'passed' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          group: {
            select: {
              id: true,
              groupNumber: true,
              selectedDate: true,
              shootingRange: { select: { name: true } },
            },
          },
        },
      },
    },
  })
  if (!candidate) return null
  const membership = candidate.groupMemberships[0]
  const group = membership?.group ?? null
  return {
    candidateId: candidate.id,
    candidateFullName: candidate.fullName,
    // promotedAt is set in the same transaction as promotedContractorProfileId,
    // so non-null in practice — fall back to now() defensively.
    promotedAt: (candidate.promotedAt ?? new Date()).toISOString(),
    assessmentGroup: group
      ? {
          id: group.id,
          groupNumber: group.groupNumber,
          selectedDate: group.selectedDate ? group.selectedDate.toISOString() : null,
          shootingRangeName: group.shootingRange?.name ?? null,
        }
      : null,
  }
}

const contractorInclude = {
  contractorProfile: true,
  primaryBranch: { select: { id: true, name: true, code: true } },
} as const

export class SecurityContractorsService {
  async list(
    request: FastifyRequest,
    query: ListContractorsQuery
  ): Promise<{ items: ContractorResponse[]; pagination: ReturnType<typeof buildPaginationMeta> }> {
    const tenantId = request.tenant!.id
    const {
      page,
      limit,
      search,
      psiraGrade,
      firearmCompetent,
      firstAidCertified,
      defensiveDriving,
      active,
      primaryBranchId,
      sortBy,
      sortOrder,
    } = query

    // Filter base: tenant-scoped, contactType=contractor, not soft-deleted.
    // ContractorProfile filters get nested under contractorProfile.is.
    const profileFilter: Prisma.ContractorProfileWhereInput = { deletedAt: null }
    if (psiraGrade !== undefined) profileFilter.psiraGrade = psiraGrade
    if (firearmCompetent !== undefined) profileFilter.firearmCompetent = firearmCompetent
    if (firstAidCertified !== undefined) profileFilter.firstAidCertified = firstAidCertified
    if (defensiveDriving !== undefined) profileFilter.defensiveDriving = defensiveDriving
    if (active !== undefined) profileFilter.active = active

    const where: Prisma.ContactWhereInput = {
      tenantId,
      contactType: 'contractor',
      deletedAt: null,
      contractorProfile: { is: profileFilter },
    }

    if (primaryBranchId) where.primaryBranchId = primaryBranchId

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ]
    }

    // Sort: most fields live on Contact, psiraGrade lives on ContractorProfile.
    const orderBy: Prisma.ContactOrderByWithRelationInput =
      sortBy === 'psiraGrade'
        ? { contractorProfile: { psiraGrade: sortOrder } }
        : { [sortBy]: sortOrder }

    const [rows, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        include: contractorInclude,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.contact.count({ where }),
    ])

    // Phase 8.5 — bake calculated status into every row. One batch query
    // for assignments across the page (NOT one per row), then in-memory
    // compute.
    const contactIds = rows.map((r) => r.id)
    const byContactId = await fetchStatusAssignmentsForContacts(tenantId, contactIds)

    return {
      items: rows.map((row) => {
        const active = row.contractorProfile?.active ?? false
        const status = computeContractorStatus(active, byContactId.get(row.id) ?? [])
        return toResponse(row, status)
      }),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, contractorProfileId: string): Promise<ContractorResponse> {
    const tenantId = request.tenant!.id

    // Look up by ContractorProfile.id (the public-facing id) — anchor through
    // the profile and then resolve the underlying Contact.
    const profile = await prisma.contractorProfile.findFirst({
      where: { id: contractorProfileId, tenantId, deletedAt: null },
      select: { contactId: true },
    })
    if (!profile) throw new NotFoundError('Contractor', contractorProfileId)

    const row = await prisma.contact.findFirst({
      where: { id: profile.contactId, tenantId, deletedAt: null, contactType: 'contractor' },
      include: contractorInclude,
    })
    if (!row) throw new NotFoundError('Contractor', contractorProfileId)

    const [byContactId, recruitmentSource] = await Promise.all([
      fetchStatusAssignmentsForContacts(tenantId, [row.id]),
      fetchRecruitmentSourceForProfile(tenantId, contractorProfileId),
    ])
    const status = computeContractorStatus(
      row.contractorProfile?.active ?? false,
      byContactId.get(row.id) ?? []
    )
    return toResponse(row, status, recruitmentSource)
  }

  async create(request: FastifyRequest, data: CreateContractorInput): Promise<ContractorResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Tenant-unique email check (Contact has @@unique([tenantId, email]))
    if (data.email) {
      const existing = await prisma.contact.findFirst({
        where: { tenantId, email: data.email, deletedAt: null },
        select: { id: true },
      })
      if (existing) throw new ConflictError('A contact with this email already exists')
    }

    if (data.primaryBranchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: data.primaryBranchId, tenantId, deletedAt: null },
        select: { id: true },
      })
      if (!branch) throw new NotFoundError('Branch', data.primaryBranchId)
    }

    const row = await prisma.$transaction(async (tx) => {
      const contact = await tx.contact.create({
        data: {
          tenantId,
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email ?? null,
          phone: data.phone ?? null,
          mobile: data.mobile ?? null,
          primaryBranchId: data.primaryBranchId ?? null,
          contactType: 'contractor',
          ownerId: userId,
          createdBy: userId,
        },
      })

      await tx.contractorProfile.create({
        data: {
          tenantId,
          contactId: contact.id,
          psiraGrade: data.psiraGrade ?? null,
          psiraNumber: data.psiraNumber ?? null,
          firearmCompetent: data.firearmCompetent ?? false,
          firstAidCertified: data.firstAidCertified ?? false,
          defensiveDriving: data.defensiveDriving ?? false,
          documents: (data.documents ?? []) as unknown as Prisma.InputJsonValue,
          notes: data.notes ?? null,
          active: data.active ?? true,
          createdBy: userId,
        },
      })

      return tx.contact.findUniqueOrThrow({
        where: { id: contact.id },
        include: contractorInclude,
      })
    })

    // Brand-new contractor has no assignments yet — status is purely
    // determined by active flag.
    const status = computeContractorStatus(row.contractorProfile?.active ?? false, [])
    return toResponse(row, status)
  }

  async update(
    request: FastifyRequest,
    contractorProfileId: string,
    data: UpdateContractorInput
  ): Promise<ContractorResponse> {
    const tenantId = request.tenant!.id

    const profile = await prisma.contractorProfile.findFirst({
      where: { id: contractorProfileId, tenantId, deletedAt: null },
      select: { id: true, contactId: true },
    })
    if (!profile) throw new NotFoundError('Contractor', contractorProfileId)

    // Email uniqueness on change
    if (data.email !== undefined && data.email !== null) {
      const existing = await prisma.contact.findFirst({
        where: { tenantId, email: data.email, deletedAt: null, id: { not: profile.contactId } },
        select: { id: true },
      })
      if (existing) throw new ConflictError('A contact with this email already exists')
    }

    if (data.primaryBranchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: data.primaryBranchId, tenantId, deletedAt: null },
        select: { id: true },
      })
      if (!branch) throw new NotFoundError('Branch', data.primaryBranchId)
    }

    // Partition fields onto each table.
    const contactUpdate: Prisma.ContactUpdateInput = {}
    if (data.firstName !== undefined) contactUpdate.firstName = data.firstName
    if (data.lastName !== undefined) contactUpdate.lastName = data.lastName
    if (data.email !== undefined) contactUpdate.email = data.email
    if (data.phone !== undefined) contactUpdate.phone = data.phone
    if (data.mobile !== undefined) contactUpdate.mobile = data.mobile
    if (data.primaryBranchId !== undefined) {
      contactUpdate.primaryBranch = data.primaryBranchId
        ? { connect: { id: data.primaryBranchId } }
        : { disconnect: true }
    }

    const profileUpdate: Prisma.ContractorProfileUpdateInput = {}
    if (data.psiraGrade !== undefined) profileUpdate.psiraGrade = data.psiraGrade
    if (data.psiraNumber !== undefined) profileUpdate.psiraNumber = data.psiraNumber
    if (data.firearmCompetent !== undefined) profileUpdate.firearmCompetent = data.firearmCompetent
    if (data.firstAidCertified !== undefined) profileUpdate.firstAidCertified = data.firstAidCertified
    if (data.defensiveDriving !== undefined) profileUpdate.defensiveDriving = data.defensiveDriving
    if (data.documents !== undefined) profileUpdate.documents = data.documents as unknown as Prisma.InputJsonValue
    if (data.notes !== undefined) profileUpdate.notes = data.notes
    if (data.active !== undefined) profileUpdate.active = data.active
    // R.13 compliance expiries — accept ISO date strings, store as DateTime
    const toDate = (v: string | null | undefined) => (v === undefined ? undefined : v === null ? null : new Date(v))
    if (data.psiraExpiryAt !== undefined) profileUpdate.psiraExpiryAt = toDate(data.psiraExpiryAt)
    if (data.firearmCompetencyExpiryAt !== undefined) profileUpdate.firearmCompetencyExpiryAt = toDate(data.firearmCompetencyExpiryAt)
    if (data.firstAidExpiryAt !== undefined) profileUpdate.firstAidExpiryAt = toDate(data.firstAidExpiryAt)
    if (data.medicalExpiryAt !== undefined) profileUpdate.medicalExpiryAt = toDate(data.medicalExpiryAt)
    if (data.idDocumentExpiryAt !== undefined) profileUpdate.idDocumentExpiryAt = toDate(data.idDocumentExpiryAt)
    if (data.driversLicenseExpiryAt !== undefined) profileUpdate.driversLicenseExpiryAt = toDate(data.driversLicenseExpiryAt)
    if (data.idNumber !== undefined) profileUpdate.idNumber = data.idNumber
    if (data.dateOfBirth !== undefined) profileUpdate.dateOfBirth = toDate(data.dateOfBirth)

    const row = await prisma.$transaction(async (tx) => {
      if (Object.keys(contactUpdate).length > 0) {
        await tx.contact.update({ where: { id: profile.contactId }, data: contactUpdate })
      }
      if (Object.keys(profileUpdate).length > 0) {
        await tx.contractorProfile.update({ where: { id: profile.id }, data: profileUpdate })
      }
      return tx.contact.findUniqueOrThrow({
        where: { id: profile.contactId },
        include: contractorInclude,
      })
    })

    const byContactId = await fetchStatusAssignmentsForContacts(tenantId, [row.id])
    const status = computeContractorStatus(
      row.contractorProfile?.active ?? false,
      byContactId.get(row.id) ?? []
    )
    return toResponse(row, status)
  }

  async delete(request: FastifyRequest, contractorProfileId: string): Promise<void> {
    const tenantId = request.tenant!.id

    const profile = await prisma.contractorProfile.findFirst({
      where: { id: contractorProfileId, tenantId, deletedAt: null },
      select: { id: true, contactId: true },
    })
    if (!profile) throw new NotFoundError('Contractor', contractorProfileId)

    const now = new Date()
    await prisma.$transaction([
      prisma.contractorProfile.update({ where: { id: profile.id }, data: { deletedAt: now } }),
      prisma.contact.update({ where: { id: profile.contactId }, data: { deletedAt: now } }),
    ])
  }

  /**
   * Phase 8.5 — calculated status for a single contractor. Cheap (one query for
   * active assignments). Powers the prominent badge on the detail page header
   * and is also used standalone by the contractor list page if the operator
   * wants a fresh recompute without re-fetching the full row.
   */
  async getStatus(request: FastifyRequest, contractorProfileId: string): Promise<ContractorStatusInfo> {
    const tenantId = request.tenant!.id
    const profile = await prisma.contractorProfile.findFirst({
      where: { id: contractorProfileId, tenantId, deletedAt: null },
      select: { contactId: true, active: true },
    })
    if (!profile) throw new NotFoundError('Contractor', contractorProfileId)

    const byContactId = await fetchStatusAssignmentsForContacts(tenantId, [profile.contactId])
    return computeContractorStatus(profile.active, byContactId.get(profile.contactId) ?? [])
  }

  /**
   * Phase 8.5 — assignment buckets for the detail page.
   *
   *   - current:  active right now (status=on_site OR assigned/confirmed inside window)
   *   - upcoming: assigned/confirmed with startAt strictly in the future
   *   - history:  completed/cancelled OR endAt has passed; paginated DESC by startAt
   *
   * Tenant-scoped via the contractor lookup. The history bucket is paginated
   * because a long-serving contractor can have hundreds of past assignments;
   * current+upcoming are inherently small (capped by reality) so we return
   * those whole.
   */
  async getAssignments(
    request: FastifyRequest,
    contractorProfileId: string,
    query: ContractorAssignmentsQuery
  ): Promise<ContractorAssignmentsResponse> {
    const tenantId = request.tenant!.id
    const profile = await prisma.contractorProfile.findFirst({
      where: { id: contractorProfileId, tenantId, deletedAt: null },
      select: { contactId: true },
    })
    if (!profile) throw new NotFoundError('Contractor', contractorProfileId)

    const now = new Date()

    // Pull every non-terminal assignment for this contractor — used to build
    // current + upcoming. Small set; no pagination here.
    const activeRows = await prisma.contractorAssignment.findMany({
      where: {
        tenantId,
        contractorId: profile.contactId,
        status: { notIn: ['cancelled', 'completed'] },
      },
      orderBy: { startAt: 'asc' },
      include: {
        deal: { select: { id: true, name: true, stage: { select: { name: true, color: true } } } },
        firearmAllocation: firearmAllocationInclude,
      },
    })

    const current: ContractorAssignmentRow[] = []
    const upcoming: ContractorAssignmentRow[] = []
    for (const r of activeRows) {
      const t = now.getTime()
      const isOnSite = r.status === 'on_site'
      const inWindow =
        (r.status === 'assigned' || r.status === 'confirmed') &&
        r.startAt.getTime() <= t &&
        r.endAt.getTime() > t
      const isUpcoming =
        (r.status === 'assigned' || r.status === 'confirmed') && r.startAt.getTime() > t

      const mapped = toAssignmentRow(r)
      if (isOnSite || inWindow) current.push(mapped)
      else if (isUpcoming) upcoming.push(mapped)
      // Anything else (assigned/confirmed with endAt <= now — i.e. stale)
      // falls through to history below.
    }

    // History: terminal OR finished. Counted + paginated DESC by startAt.
    const historyWhere: Prisma.ContractorAssignmentWhereInput = {
      tenantId,
      contractorId: profile.contactId,
      OR: [
        { status: { in: ['cancelled', 'completed'] } },
        // Stale assigned/confirmed assignments — endAt passed without manual flip.
        {
          status: { in: ['assigned', 'confirmed'] },
          endAt: { lte: now },
        },
      ],
    }

    const [historyRows, historyTotal] = await Promise.all([
      prisma.contractorAssignment.findMany({
        where: historyWhere,
        orderBy: { startAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          deal: { select: { id: true, name: true, stage: { select: { name: true, color: true } } } },
          firearmAllocation: firearmAllocationInclude,
        },
      }),
      prisma.contractorAssignment.count({ where: historyWhere }),
    ])

    return {
      current,
      upcoming,
      history: {
        items: historyRows.map(toAssignmentRow),
        page: query.page,
        limit: query.limit,
        total: historyTotal,
      },
    }
  }
}

type ContractorAssignmentDbRow = Prisma.ContractorAssignmentGetPayload<{
  include: {
    deal: { select: { id: true; name: true; stage: { select: { name: true; color: true } } } }
    firearmAllocation: {
      select: { returnedAt: true; firearm: { select: { id: true; make: true; model: true; serialNumber: true } } }
    }
  }
}>

function toAssignmentRow(r: ContractorAssignmentDbRow): ContractorAssignmentRow {
  const alloc = r.firearmAllocation && r.firearmAllocation.returnedAt === null ? r.firearmAllocation : null
  return {
    id: r.id,
    dealId: r.dealId,
    dealName: r.deal.name,
    dealStageName: r.deal.stage?.name ?? '',
    dealStageColor: r.deal.stage?.color ?? null,
    role: r.role,
    startAt: r.startAt.toISOString(),
    endAt: r.endAt.toISOString(),
    status: r.status,
    notes: r.notes,
    isOverride: r.isOverride,
    overrideReason: r.overrideReason,
    slotIndex: r.slotIndex,
    firearm: alloc
      ? { firearmId: alloc.firearm.id, make: alloc.firearm.make, model: alloc.firearm.model, serialNumber: alloc.firearm.serialNumber }
      : null,
  }
}

const firearmAllocationInclude = {
  select: { returnedAt: true, firearm: { select: { id: true, make: true, model: true, serialNumber: true } } },
} as const
