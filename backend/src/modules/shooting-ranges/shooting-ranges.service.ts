import type { FastifyRequest } from 'fastify'
import type { Prisma, ShootingRange } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { ConflictError, NotFoundError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import type {
  CreateRangeInput,
  ListRangesQuery,
  RangeResponse,
  RangeWithStats,
  UpdateRangeInput,
} from './shooting-ranges.schema.js'

function toResponse(r: ShootingRange): RangeResponse {
  return {
    id: r.id,
    tenantId: r.tenantId,
    name: r.name,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    capacity: r.capacity,
    active: r.active,
    notes: r.notes,
    lastAssignedAt: r.lastAssignedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

/**
 * Round-robin selector — pure, no I/O performed by caller. Returns the range
 * (active only) with the oldest lastAssignedAt; NULL is treated as "never
 * assigned" and ranks oldest. Ties broken alphabetically by name for
 * determinism. Caller is responsible for setting lastAssignedAt on the
 * returned range after committing whatever assignment they're making.
 *
 * Returns null when no active ranges exist for the tenant — callers must
 * handle this (typically by surfacing "no ranges configured" to the operator).
 */
export async function selectNextRange(tenantId: string): Promise<ShootingRange | null> {
  // Two-step ORDER BY: NULLs first (treated as oldest), then alphabetical.
  // Prisma doesn't expose NULLS FIRST/LAST in the type-safe API for all
  // adapters, so we fetch active ranges and sort in JS — bounded list (the
  // tenant has at most a few dozen ranges).
  const ranges = await prisma.shootingRange.findMany({
    where: { tenantId, active: true },
  })
  if (ranges.length === 0) return null
  ranges.sort((a, b) => {
    const ta = a.lastAssignedAt?.getTime() ?? -Infinity
    const tb = b.lastAssignedAt?.getTime() ?? -Infinity
    if (ta !== tb) return ta - tb
    return a.name.localeCompare(b.name)
  })
  return ranges[0]
}

export class ShootingRangesService {
  async list(
    request: FastifyRequest,
    query: ListRangesQuery
  ): Promise<{
    items: RangeResponse[]
    pagination: ReturnType<typeof buildPaginationMeta>
  }> {
    const tenantId = request.tenant!.id

    const where: Prisma.ShootingRangeWhereInput = { tenantId }
    if (query.active !== undefined) where.active = query.active

    const [rows, total] = await Promise.all([
      prisma.shootingRange.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.shootingRange.count({ where }),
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

  async getById(request: FastifyRequest, id: string): Promise<RangeWithStats> {
    const tenantId = request.tenant!.id
    const row = await prisma.shootingRange.findFirst({
      where: { id, tenantId },
    })
    if (!row) throw new NotFoundError('ShootingRange', id)

    const [totalGroupsAssigned, upcomingGroups] = await Promise.all([
      prisma.assessmentGroup.count({ where: { tenantId, shootingRangeId: id } }),
      prisma.assessmentGroup.count({
        where: {
          tenantId,
          shootingRangeId: id,
          status: { in: ['range_contacted', 'date_selected', 'confirmed'] },
        },
      }),
    ])

    return { ...toResponse(row), stats: { totalGroupsAssigned, upcomingGroups } }
  }

  async create(request: FastifyRequest, data: CreateRangeInput): Promise<RangeResponse> {
    const tenantId = request.tenant!.id

    // Tenant-soft uniqueness on name — avoids accidentally creating two rows
    // for the same range with subtly different metadata.
    const existing = await prisma.shootingRange.findFirst({
      where: { tenantId, name: data.name },
      select: { id: true },
    })
    if (existing) {
      throw new ConflictError(`A shooting range named '${data.name}' already exists`)
    }

    const row = await prisma.shootingRange.create({
      data: {
        tenantId,
        name: data.name,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone ?? null,
        capacity: data.capacity ?? 6,
        active: data.active ?? true,
        notes: data.notes ?? null,
      },
    })
    return toResponse(row)
  }

  async update(request: FastifyRequest, id: string, data: UpdateRangeInput): Promise<RangeResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.shootingRange.findFirst({
      where: { id, tenantId },
      select: { id: true, name: true },
    })
    if (!existing) throw new NotFoundError('ShootingRange', id)

    if (data.name !== undefined && data.name !== existing.name) {
      const conflict = await prisma.shootingRange.findFirst({
        where: { tenantId, name: data.name, id: { not: id } },
        select: { id: true },
      })
      if (conflict) {
        throw new ConflictError(`Another shooting range named '${data.name}' already exists`)
      }
    }

    const row = await prisma.shootingRange.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.contactEmail !== undefined && { contactEmail: data.contactEmail }),
        ...(data.contactPhone !== undefined && { contactPhone: data.contactPhone }),
        ...(data.capacity !== undefined && { capacity: data.capacity }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.active !== undefined && { active: data.active }),
      },
    })
    return toResponse(row)
  }

  /**
   * R.8: Return the conversation threads for this range, plus the assessment
   * groups currently in flight. Used by the range detail page to surface the
   * booking history in one panel.
   *
   * The thread key convention (see recruitment-conversations.service.ts) is
   * `recr:group:{groupId}:{rangeEmail}`. We resolve "range conversations"
   * by joining group→range, then matching the conversation by emailThreadId.
   */
  async getThreads(
    request: FastifyRequest,
    id: string
  ): Promise<{
    range: RangeResponse
    threads: Array<{
      groupId: string
      groupNumber: number
      groupStatus: string
      conversationId: string | null
      conversationSubject: string | null
      conversationLastMessageAt: string | null
      messages: Array<{
        id: string
        direction: 'inbound' | 'outbound'
        content: string
        createdAt: string
        templateKey: string | null
        parsedDates: string[] | null
        subject: string | null
      }>
    }>
    upcomingBookings: Array<{
      id: string
      groupNumber: number
      status: string
      selectedDate: string | null
      proposedDates: string[] | null
      memberCount: number
    }>
  }> {
    const tenantId = request.tenant!.id
    const row = await prisma.shootingRange.findFirst({ where: { id, tenantId } })
    if (!row) throw new NotFoundError('ShootingRange', id)

    // All groups assigned to this range, newest first.
    const groups = await prisma.assessmentGroup.findMany({
      where: { tenantId, shootingRangeId: id },
      orderBy: { createdAt: 'desc' },
      include: { members: { select: { id: true } } },
    })

    const recipient = row.contactEmail.toLowerCase()
    const threadKeys = groups.map((g) => `recr:group:${g.id}:${recipient}`)

    const conversations = threadKeys.length
      ? await prisma.conversation.findMany({
          where: { tenantId, emailThreadId: { in: threadKeys }, deletedAt: null },
          include: {
            messages: {
              where: { deletedAt: null },
              orderBy: { createdAt: 'asc' },
            },
          },
        })
      : []

    const convByThread = new Map(conversations.map((c) => [c.emailThreadId!, c]))

    const threads = groups.map((g) => {
      const key = `recr:group:${g.id}:${recipient}`
      const conv = convByThread.get(key) ?? null
      return {
        groupId: g.id,
        groupNumber: g.groupNumber,
        groupStatus: g.status,
        conversationId: conv?.id ?? null,
        conversationSubject: conv?.subject ?? null,
        conversationLastMessageAt: conv?.lastMessageAt?.toISOString() ?? null,
        messages:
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
          }) ?? [],
      }
    })

    const upcomingBookings = groups
      .filter((g) => ['range_contacted', 'date_selected', 'confirmed'].includes(g.status))
      .map((g) => ({
        id: g.id,
        groupNumber: g.groupNumber,
        status: g.status,
        selectedDate: g.selectedDate?.toISOString() ?? null,
        proposedDates: Array.isArray(g.proposedDates) ? (g.proposedDates as string[]) : null,
        memberCount: g.members.length,
      }))

    return { range: toResponse(row), threads, upcomingBookings }
  }

  /**
   * Soft delete via active=false. We never hard-delete because past
   * AssessmentGroup rows reference the range via FK (onDelete: SetNull
   * would orphan them and lose historical context).
   */
  async softDelete(request: FastifyRequest, id: string): Promise<RangeResponse> {
    const tenantId = request.tenant!.id
    const existing = await prisma.shootingRange.findFirst({
      where: { id, tenantId },
      select: { id: true },
    })
    if (!existing) throw new NotFoundError('ShootingRange', id)
    const row = await prisma.shootingRange.update({
      where: { id },
      data: { active: false },
    })
    return toResponse(row)
  }
}

export const shootingRangesService = new ShootingRangesService()
