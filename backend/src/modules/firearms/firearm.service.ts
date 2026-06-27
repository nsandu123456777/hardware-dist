import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError, ConflictError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { logger } from '../../utils/logger.js'
import type {
  CreateFirearmInput,
  UpdateFirearmInput,
  ListFirearmsQuery,
  CreateServiceEventInput,
  FirearmResponse,
  FirearmDetailResponse,
  FirearmAllocationResponse,
  FirearmServiceEventResponse,
  ListFirearmsResponse,
} from './firearm.schema.js'

type FirearmRow = Prisma.FirearmGetPayload<object>

function toFirearmResponse(
  f: FirearmRow,
  extras?: { currentHolderName?: string | null; currentDealId?: string | null }
): FirearmResponse {
  return {
    id: f.id,
    make: f.make,
    model: f.model,
    serialNumber: f.serialNumber,
    calibre: f.calibre,
    licenceNumber: f.licenceNumber,
    licenceHolder: f.licenceHolder,
    licenceExpiryAt: f.licenceExpiryAt.toISOString(),
    status: f.status,
    storageLocation: f.storageLocation,
    notes: f.notes,
    createdAt: f.createdAt.toISOString(),
    updatedAt: f.updatedAt.toISOString(),
    currentHolderName: extras?.currentHolderName ?? null,
    currentDealId: extras?.currentDealId ?? null,
  }
}

/**
 * Recompute a firearm's status from its allocations. An allocation is "active"
 * when returnedAt is null. Manual states (in_service, decommissioned) are not
 * overridden — only the allocated <-> in_stock pair is derived. Called right
 * after an allocation is created or returned.
 */
async function recomputeStatus(tenantId: string, firearmId: string): Promise<void> {
  const firearm = await prisma.firearm.findFirst({ where: { id: firearmId, tenantId }, select: { status: true } })
  if (!firearm) return
  if (firearm.status === 'in_service' || firearm.status === 'decommissioned') return

  const activeCount = await prisma.firearmAllocation.count({
    where: { tenantId, firearmId, returnedAt: null },
  })
  const next = activeCount > 0 ? 'allocated' : 'in_stock'
  if (next !== firearm.status) {
    await prisma.firearm.update({ where: { id: firearmId }, data: { status: next } })
  }
}

class FirearmService {
  async list(request: FastifyRequest, query: ListFirearmsQuery): Promise<ListFirearmsResponse> {
    const tenantId = request.tenant!.id

    const where: Prisma.FirearmWhereInput = { tenantId }
    if (query.status) where.status = query.status
    if (query.search) {
      const s = query.search.trim()
      where.OR = [
        { serialNumber: { contains: s, mode: 'insensitive' } },
        { make: { contains: s, mode: 'insensitive' } },
        { model: { contains: s, mode: 'insensitive' } },
        { licenceHolder: { contains: s, mode: 'insensitive' } },
      ]
    }

    const [total, firearms] = await Promise.all([
      prisma.firearm.count({ where }),
      prisma.firearm.findMany({
        where,
        orderBy: [{ status: 'asc' }, { serialNumber: 'asc' }],
        take: query.limit,
        skip: (query.page - 1) * query.limit,
      }),
    ])

    // Resolve current holder for allocated firearms in a single batch.
    const allocatedIds = firearms.filter((f) => f.status === 'allocated').map((f) => f.id)
    const activeAllocations = allocatedIds.length
      ? await prisma.firearmAllocation.findMany({
          where: { tenantId, firearmId: { in: allocatedIds }, returnedAt: null },
          select: { firearmId: true, contractorId: true, dealId: true },
        })
      : []
    const contactIds = Array.from(new Set(activeAllocations.map((a) => a.contractorId)))
    const contacts = contactIds.length
      ? await prisma.contact.findMany({
          where: { id: { in: contactIds }, tenantId },
          select: { id: true, firstName: true, lastName: true },
        })
      : []
    const contactName = new Map(contacts.map((c) => [c.id, `${c.firstName} ${c.lastName}`.trim()]))
    const holderByFirearm = new Map(
      activeAllocations.map((a) => [a.firearmId, { name: contactName.get(a.contractorId) ?? null, dealId: a.dealId }])
    )

    const items = firearms.map((f) =>
      toFirearmResponse(f, {
        currentHolderName: holderByFirearm.get(f.id)?.name ?? null,
        currentDealId: holderByFirearm.get(f.id)?.dealId ?? null,
      })
    )

    return {
      items,
      pagination: buildPaginationMeta(total, { page: query.page, limit: query.limit, sortOrder: 'asc' }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<FirearmDetailResponse> {
    const tenantId = request.tenant!.id

    const firearm = await prisma.firearm.findFirst({ where: { id, tenantId } })
    if (!firearm) throw new NotFoundError('Firearm', id)

    const [allocations, serviceEvents] = await Promise.all([
      prisma.firearmAllocation.findMany({
        where: { tenantId, firearmId: id },
        orderBy: { startAt: 'desc' },
      }),
      prisma.firearmServiceEvent.findMany({
        where: { tenantId, firearmId: id },
        orderBy: { recordedAt: 'desc' },
      }),
    ])

    // Resolve contractor + deal names + service-event recorder names in batches.
    const contactIds = Array.from(new Set(allocations.map((a) => a.contractorId)))
    const dealIds = Array.from(new Set(allocations.map((a) => a.dealId)))
    const userIds = Array.from(new Set(serviceEvents.map((e) => e.recordedByUserId)))

    const [contacts, profiles, deals, users] = await Promise.all([
      contactIds.length
        ? prisma.contact.findMany({
            where: { id: { in: contactIds }, tenantId },
            select: { id: true, firstName: true, lastName: true },
          })
        : Promise.resolve([]),
      contactIds.length
        ? prisma.contractorProfile.findMany({
            where: { contactId: { in: contactIds }, tenantId, deletedAt: null },
            select: { contactId: true, idNumber: true, psiraNumber: true },
          })
        : Promise.resolve([]),
      dealIds.length
        ? prisma.deal.findMany({ where: { id: { in: dealIds }, tenantId }, select: { id: true, name: true } })
        : Promise.resolve([]),
      userIds.length
        ? prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, firstName: true, lastName: true } })
        : Promise.resolve([]),
    ])
    const contactName = new Map(contacts.map((c) => [c.id, `${c.firstName} ${c.lastName}`.trim()]))
    const contactIdNumber = new Map(profiles.map((p) => [p.contactId, p.idNumber]))
    const contactPsira = new Map(profiles.map((p) => [p.contactId, p.psiraNumber]))
    const dealName = new Map(deals.map((d) => [d.id, d.name]))
    const userName = new Map(users.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()]))

    const allocationResponses: FirearmAllocationResponse[] = allocations.map((a) => ({
      id: a.id,
      firearmId: a.firearmId,
      contractorAssignmentId: a.contractorAssignmentId,
      dealId: a.dealId,
      dealName: dealName.get(a.dealId) ?? null,
      contractorId: a.contractorId,
      contractorName: contactName.get(a.contractorId) ?? null,
      contractorIdNumber: contactIdNumber.get(a.contractorId) ?? null,
      contractorPsiraNumber: contactPsira.get(a.contractorId) ?? null,
      startAt: a.startAt.toISOString(),
      endAt: a.endAt.toISOString(),
      isOverride: a.isOverride,
      overrideReason: a.overrideReason,
      returnedAt: a.returnedAt ? a.returnedAt.toISOString() : null,
      active: a.returnedAt === null,
      createdAt: a.createdAt.toISOString(),
    }))

    const serviceEventResponses: FirearmServiceEventResponse[] = serviceEvents.map((e) => ({
      id: e.id,
      firearmId: e.firearmId,
      description: e.description,
      recordedByUserId: e.recordedByUserId,
      recordedByName: userName.get(e.recordedByUserId) ?? null,
      recordedAt: e.recordedAt.toISOString(),
    }))

    const currentAllocation = allocationResponses.find((a) => a.active) ?? null

    return {
      ...toFirearmResponse(firearm, {
        currentHolderName: currentAllocation?.contractorName ?? null,
        currentDealId: currentAllocation?.dealId ?? null,
      }),
      allocations: allocationResponses,
      serviceEvents: serviceEventResponses,
      currentAllocation,
    }
  }

  async create(request: FastifyRequest, input: CreateFirearmInput): Promise<FirearmResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const existing = await prisma.firearm.findFirst({
      where: { tenantId, serialNumber: input.serialNumber },
      select: { id: true },
    })
    if (existing) {
      throw new ConflictError(`A firearm with serial number ${input.serialNumber} already exists`)
    }

    const firearm = await prisma.firearm.create({
      data: {
        tenantId,
        make: input.make,
        model: input.model,
        serialNumber: input.serialNumber,
        calibre: input.calibre,
        licenceNumber: input.licenceNumber,
        licenceHolder: input.licenceHolder,
        licenceExpiryAt: new Date(input.licenceExpiryAt),
        status: input.status ?? 'in_stock',
        storageLocation: input.storageLocation,
        notes: input.notes ?? null,
        createdBy: userId,
      },
    })

    logger.info({ firearmId: firearm.id, tenantId }, 'Firearm created')
    return toFirearmResponse(firearm)
  }

  async update(request: FastifyRequest, id: string, input: UpdateFirearmInput): Promise<FirearmResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.firearm.findFirst({ where: { id, tenantId }, select: { id: true } })
    if (!existing) throw new NotFoundError('Firearm', id)

    if (input.serialNumber) {
      const clash = await prisma.firearm.findFirst({
        where: { tenantId, serialNumber: input.serialNumber, NOT: { id } },
        select: { id: true },
      })
      if (clash) throw new ConflictError(`A firearm with serial number ${input.serialNumber} already exists`)
    }

    const firearm = await prisma.firearm.update({
      where: { id },
      data: {
        make: input.make,
        model: input.model,
        serialNumber: input.serialNumber,
        calibre: input.calibre,
        licenceNumber: input.licenceNumber,
        licenceHolder: input.licenceHolder,
        licenceExpiryAt: input.licenceExpiryAt ? new Date(input.licenceExpiryAt) : undefined,
        status: input.status,
        storageLocation: input.storageLocation,
        notes: input.notes === undefined ? undefined : input.notes,
      },
    })

    return toFirearmResponse(firearm)
  }

  async addServiceEvent(
    request: FastifyRequest,
    firearmId: string,
    input: CreateServiceEventInput
  ): Promise<FirearmServiceEventResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const firearm = await prisma.firearm.findFirst({ where: { id: firearmId, tenantId }, select: { id: true } })
    if (!firearm) throw new NotFoundError('Firearm', firearmId)

    const event = await prisma.firearmServiceEvent.create({
      data: { tenantId, firearmId, description: input.description, recordedByUserId: userId },
    })

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true },
    })

    return {
      id: event.id,
      firearmId: event.firearmId,
      description: event.description,
      recordedByUserId: event.recordedByUserId,
      recordedByName: user ? `${user.firstName} ${user.lastName}`.trim() : null,
      recordedAt: event.recordedAt.toISOString(),
    }
  }

  async getAllocations(request: FastifyRequest, firearmId: string): Promise<FirearmAllocationResponse[]> {
    const detail = await this.getById(request, firearmId)
    return detail.allocations
  }

  // ============================================
  // Allocation (Part 4 — firearm allocation during staffing)
  // ============================================

  /**
   * Allocate a firearm to a contractor assignment. Enforces:
   *  - the contractor is firearm-competent (firearmCompetent=true)
   *  - the firearm has no overlapping active allocation unless isOverride+reason
   *  - the firearm is not in_service / decommissioned
   */
  async allocateToAssignment(
    request: FastifyRequest,
    dealId: string,
    assignmentId: string,
    input: { firearmId: string; isOverride?: boolean; overrideReason?: string }
  ): Promise<FirearmAllocationResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const assignment = await prisma.contractorAssignment.findFirst({
      where: { id: assignmentId, dealId, tenantId },
      include: { firearmAllocation: { select: { id: true } } },
    })
    if (!assignment) throw new NotFoundError('Assignment', assignmentId)
    if (assignment.firearmAllocation) {
      throw new BadRequestError('This assignment already has a firearm allocated')
    }

    const firearm = await prisma.firearm.findFirst({ where: { id: input.firearmId, tenantId } })
    if (!firearm) throw new NotFoundError('Firearm', input.firearmId)
    if (firearm.status === 'in_service' || firearm.status === 'decommissioned') {
      throw new BadRequestError(`Firearm is ${firearm.status} and cannot be allocated`)
    }

    // Qualification: contractor (Contact) must have a firearm-competent profile
    const profile = await prisma.contractorProfile.findFirst({
      where: { contactId: assignment.contractorId, tenantId, deletedAt: null },
      select: { firearmCompetent: true, idNumber: true, psiraNumber: true },
    })
    if (!profile || !profile.firearmCompetent) {
      throw new BadRequestError('Contractor lacks current firearm competency')
    }

    // Overlap detection against other active allocations of the same firearm
    const overlaps = await prisma.firearmAllocation.findMany({
      where: {
        tenantId,
        firearmId: input.firearmId,
        returnedAt: null,
        AND: [{ startAt: { lt: assignment.endAt } }, { endAt: { gt: assignment.startAt } }],
      },
      select: { id: true, startAt: true, endAt: true, dealId: true },
    })
    if (overlaps.length > 0 && !input.isOverride) {
      throw new ConflictError(
        `Firearm has an overlapping allocation (${overlaps.length}). Re-submit with an override reason to proceed.`
      )
    }
    if (overlaps.length > 0 && input.isOverride && !input.overrideReason) {
      throw new BadRequestError('An override reason is required to allocate a conflicting firearm')
    }

    const allocation = await prisma.firearmAllocation.create({
      data: {
        tenantId,
        firearmId: input.firearmId,
        contractorAssignmentId: assignmentId,
        dealId,
        contractorId: assignment.contractorId,
        startAt: assignment.startAt,
        endAt: assignment.endAt,
        isOverride: overlaps.length > 0,
        overrideReason: overlaps.length > 0 ? (input.overrideReason ?? null) : null,
        createdBy: userId,
      },
    })
    await recomputeStatus(tenantId, input.firearmId)

    logger.info(
      { firearmId: input.firearmId, assignmentId, dealId, tenantId, override: overlaps.length > 0 },
      'Firearm allocated to assignment'
    )

    const [contact, deal] = await Promise.all([
      prisma.contact.findUnique({
        where: { id: assignment.contractorId },
        select: { firstName: true, lastName: true },
      }),
      prisma.deal.findUnique({ where: { id: dealId }, select: { name: true } }),
    ])

    return {
      id: allocation.id,
      firearmId: allocation.firearmId,
      contractorAssignmentId: allocation.contractorAssignmentId,
      dealId: allocation.dealId,
      dealName: deal?.name ?? null,
      contractorId: allocation.contractorId,
      contractorName: contact ? `${contact.firstName} ${contact.lastName}`.trim() : null,
      contractorIdNumber: profile.idNumber ?? null,
      contractorPsiraNumber: profile.psiraNumber ?? null,
      startAt: allocation.startAt.toISOString(),
      endAt: allocation.endAt.toISOString(),
      isOverride: allocation.isOverride,
      overrideReason: allocation.overrideReason,
      returnedAt: null,
      active: true,
      createdAt: allocation.createdAt.toISOString(),
    }
  }

  /**
   * Deallocate (return) the firearm on an assignment. Sets returnedAt and
   * recomputes the firearm status back to in_stock when no active allocations remain.
   */
  async deallocateFromAssignment(request: FastifyRequest, dealId: string, assignmentId: string): Promise<void> {
    const tenantId = request.tenant!.id

    const allocation = await prisma.firearmAllocation.findFirst({
      where: { tenantId, contractorAssignmentId: assignmentId, dealId, returnedAt: null },
      select: { id: true, firearmId: true },
    })
    if (!allocation) throw new NotFoundError('Firearm allocation', assignmentId)

    await prisma.firearmAllocation.update({
      where: { id: allocation.id },
      data: { returnedAt: new Date() },
    })
    await recomputeStatus(tenantId, allocation.firearmId)

    logger.info({ allocationId: allocation.id, assignmentId, dealId, tenantId }, 'Firearm deallocated')
  }
}

export const firearmService = new FirearmService()
