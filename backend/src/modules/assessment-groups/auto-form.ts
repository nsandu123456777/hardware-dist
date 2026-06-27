// Incremental auto-form trigger — Phase R.12.
//
// On every candidate transition to 'awaiting_assessment', drain the awaiting
// pool into open 'forming' group(s). Each candidate is routed to 'grouped'
// the moment they hit awaiting_assessment, so the awaiting pool is
// effectively transient and the operator watches groups fill on the
// Forming tab.
//
// No range email is sent here. The operator clicks "Send to Range" on a
// fully-filled forming group (assessmentGroupsService.sendToRange) to
// trigger the booking email and the demo-mode range auto-response.
//
// Guards:
//   - In-process tenant lock prevents concurrent transitions from racing.
//   - Env var NSA_DISABLE_RECRUITMENT_AUTOFORM=1 disables (set during seed
//     so the seed can hand-craft groups B/C/D directly).
//   - Drain loop is hard-bounded to 50 iterations as a safety net.
//   - Errors logged and swallowed; never roll back the parent transition.

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { recruitmentStateService } from '../recruitment/recruitment-state.service.js'
import { selectNextRange } from '../shooting-ranges/shooting-ranges.service.js'
import { GROUP_SIZE } from './assessment-groups.schema.js'

const inFlight = new Set<string>()

/**
 * Fire-and-forget trigger. Caller is `recruitmentStateService` post-commit,
 * after a candidate has transitioned to awaiting_assessment.
 */
export async function tryAutoFormGroup(tenantId: string, userId: string): Promise<void> {
  if (process.env.NSA_DISABLE_RECRUITMENT_AUTOFORM === '1') return
  if (inFlight.has(tenantId)) return
  inFlight.add(tenantId)
  try {
    for (let i = 0; i < 50; i++) {
      const candidate = await prisma.recruitmentCandidate.findFirst({
        where: { tenantId, status: 'awaiting_assessment' },
        orderBy: { statusChangedAt: 'asc' },
        select: { id: true },
      })
      if (!candidate) break
      await routeIntoFormingGroup(tenantId, userId, candidate.id)
    }
  } catch (err) {
    logger.error({ err, tenantId }, 'Incremental auto-form failed (swallowed)')
  } finally {
    inFlight.delete(tenantId)
  }
}

async function routeIntoFormingGroup(
  tenantId: string,
  userId: string,
  candidateId: string
): Promise<void> {
  // Find an existing forming group with room. Oldest first so groups fill
  // in creation order rather than spreading members across many groups.
  const open = await prisma.assessmentGroup.findFirst({
    where: { tenantId, status: 'forming' },
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { members: true } } },
  })

  let groupId: string
  let groupNumber: number
  if (open && open._count.members < GROUP_SIZE) {
    groupId = open.id
    groupNumber = open.groupNumber
  } else {
    // No room — create a new forming group. Pre-assign the round-robin
    // range so the operator sees which range will be contacted at send time.
    const range = await selectNextRange(tenantId)
    const last = await prisma.assessmentGroup.findFirst({
      where: { tenantId },
      orderBy: { groupNumber: 'desc' },
      select: { groupNumber: true },
    })
    groupNumber = (last?.groupNumber ?? 0) + 1
    const created = await prisma.assessmentGroup.create({
      data: {
        tenantId,
        groupNumber,
        status: 'forming',
        shootingRangeId: range?.id ?? null,
        createdBy: userId,
      },
      select: { id: true },
    })
    groupId = created.id
    if (range) {
      await prisma.shootingRange.update({
        where: { id: range.id },
        data: { lastAssignedAt: new Date() },
      })
    }
  }

  // Atomic: add the member + transition candidate to 'grouped'. State
  // service writes the history row inside the same transaction.
  await prisma.$transaction(async (tx) => {
    await tx.assessmentGroupMember.create({
      data: { tenantId, candidateId, groupId },
    })
    await recruitmentStateService.transitionCandidate(
      tenantId,
      candidateId,
      'grouped',
      userId,
      `Auto-added to group #${groupNumber}`,
      tx
    )
  })

  logger.info(
    { tenantId, groupId, groupNumber, candidateId },
    'Auto-form: candidate routed to forming group'
  )
}
