/**
 * Recruitment outbound conversations — Phase R.8 / R.10.
 *
 * Coverage:
 *   - renderAndLogRecruitmentEmail also creates a Conversation + Message
 *   - R.10 candidate-master-thread: every email to a candidate (any template,
 *     any recipient address) appends to a single Conversation
 *   - Range threads remain per-(group, range): different groups to the same
 *     range produce different threads
 *   - Outbound conversation is associated with the tenant's recruitment
 *     EmailConnection so the R.4 workflow filter picks it up
 *   - Candidate conversation subject is the static "{name} — NSA recruitment"
 *     pattern and is not overwritten as new templates fire
 *   - Tenant isolation
 *   - Live-parse fallback returns 200 with cached extraction when conversation
 *     has no PDFs and no cacheKey
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import {
  setupTestDatabase,
  teardownTestDatabase,
  cleanDatabase,
  getPrismaClient,
} from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import {
  appendRecruitmentConversationMessage,
  recruitmentThreadKey,
  renderAndLogRecruitmentEmail,
} from '../../../src/modules/recruitment-emails/index.js'

async function seedCandidate(ctx: TenantContext, opts: { email?: string } = {}) {
  const prisma = getPrismaClient()
  return prisma.recruitmentCandidate.create({
    data: {
      tenantId: ctx.tenant.id,
      email: opts.email ?? `cand-${Date.now()}-${Math.random()}@test.local`,
      fullName: 'Cand Idate',
      status: 'pending_review',
      createdBy: ctx.user.id,
    },
  })
}

async function seedRange(ctx: TenantContext, name: string) {
  const prisma = getPrismaClient()
  return prisma.shootingRange.create({
    data: {
      tenantId: ctx.tenant.id,
      name,
      contactEmail: `${name.toLowerCase().replace(/\s+/g, '-')}@test.local`,
      active: true,
    },
  })
}

async function ensureRecruitmentIntake(ctx: TenantContext, address = 'recruit@test.local') {
  const prisma = getPrismaClient()
  // Set the tenant's recruitment intake address.
  await prisma.tenant.update({
    where: { id: ctx.tenant.id },
    data: {
      settings: { recruitment: { intakeEmail: address } } as unknown as object,
    },
  })
  // And create the matching EmailConnection so deriveWorkflow resolves it.
  const existing = await prisma.emailConnection.findFirst({
    where: { tenantId: ctx.tenant.id, emailAddress: address },
  })
  if (existing) return existing
  return prisma.emailConnection.create({
    data: {
      tenantId: ctx.tenant.id,
      name: 'Recruitment Intake',
      emailAddress: address,
      provider: 'gmail',
      status: 'pending',
    },
  })
}

describe('Recruitment outbound conversations — Phase R.8', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('recruitmentThreadKey (pure)', () => {
    it('derives a stable key for the range audience including groupId + lowercased recipient', () => {
      const k = recruitmentThreadKey({
        audience: 'range',
        groupId: 'g1',
        candidateId: 'c1',
        toEmail: 'Range@Example.COM',
      })
      expect(k).toBe('recr:group:g1:range@example.com')
    })

    it('R.10: candidate audience returns a master thread keyed only on candidateId', () => {
      const k = recruitmentThreadKey({ audience: 'candidate', candidateId: 'c1', toEmail: 'a@b.co' })
      expect(k).toBe('recr:candidate:c1')
    })

    it('R.10: candidate audience ignores recipient address (one master thread per candidate)', () => {
      const a = recruitmentThreadKey({ audience: 'candidate', candidateId: 'c1', toEmail: 'Foo@Bar.io' })
      const b = recruitmentThreadKey({ audience: 'candidate', candidateId: 'c1', toEmail: 'foo@bar.io' })
      const c = recruitmentThreadKey({ audience: 'candidate', candidateId: 'c1', toEmail: 'other@example.org' })
      expect(a).toBe(b)
      expect(b).toBe(c)
      expect(a).toBe('recr:candidate:c1')
    })

    it('R.10: candidate audience ignores groupId — assessment_scheduled still lands on the master thread', () => {
      const withGroup = recruitmentThreadKey({
        audience: 'candidate',
        candidateId: 'c1',
        groupId: 'g7',
        toEmail: 'cand@example.co.za',
      })
      const withoutGroup = recruitmentThreadKey({ audience: 'candidate', candidateId: 'c1', toEmail: 'cand@example.co.za' })
      expect(withGroup).toBe(withoutGroup)
      expect(withGroup).toBe('recr:candidate:c1')
    })
  })

  describe('appendRecruitmentConversationMessage', () => {
    it('creates a new Conversation + Message on first call, then appends', async () => {
      const ctx = await createTenantContext('conv-append')
      const candidate = await seedCandidate(ctx)
      await ensureRecruitmentIntake(ctx)
      const prisma = getPrismaClient()

      const first = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        audience: 'candidate',
        templateKey: 'recruitment_call_in',
        toEmail: candidate.email,
        fromEmail: 'recruit@test.local',
        subject: 'Interview invitation',
        body: 'You are invited',
        renderedBy: ctx.user.id,
      })
      expect(first.created).toBe(true)

      const second = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        audience: 'candidate',
        templateKey: 'recruitment_cleared',
        toEmail: candidate.email,
        fromEmail: 'recruit@test.local',
        subject: 'Cleared',
        body: 'You are cleared',
        renderedBy: ctx.user.id,
      })
      expect(second.created).toBe(false)
      expect(second.conversationId).toBe(first.conversationId)

      const messages = await prisma.message.findMany({
        where: { conversationId: first.conversationId },
        orderBy: { createdAt: 'asc' },
      })
      expect(messages).toHaveLength(2)
      expect(messages.every((m) => m.direction === 'outbound')).toBe(true)

      // R.10: subject is the static candidate-centric pattern set on create
      // and is NOT overwritten by the second email's subject.
      const conv = await prisma.conversation.findUniqueOrThrow({ where: { id: first.conversationId } })
      expect(conv.subject).toBe('Cand Idate — NSA recruitment')
    })

    it('R.10: emails from different templates with different toEmail values still land on the same candidate thread', async () => {
      const ctx = await createTenantContext('conv-master-thread')
      const candidate = await seedCandidate(ctx, { email: 'primary@candidate.test' })
      await ensureRecruitmentIntake(ctx)
      const prisma = getPrismaClient()

      const first = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        audience: 'candidate',
        templateKey: 'recruitment_call_in',
        toEmail: candidate.email,
        fromEmail: 'recruit@test.local',
        subject: 'Interview invitation',
        body: 'A',
        renderedBy: ctx.user.id,
      })
      // Simulate a later template sent to a different address (e.g. secondary
      // contact) — under R.10 the candidate master thread is keyed only on
      // candidateId so this still joins the same Conversation.
      const second = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        audience: 'candidate',
        templateKey: 'assessment_scheduled',
        toEmail: 'forwarded@example.co.za',
        fromEmail: 'recruit@test.local',
        subject: 'You are scheduled',
        body: 'B',
        renderedBy: ctx.user.id,
      })
      expect(second.conversationId).toBe(first.conversationId)

      const messages = await prisma.message.findMany({
        where: { conversationId: first.conversationId },
        orderBy: { createdAt: 'asc' },
      })
      expect(messages).toHaveLength(2)
    })

    it('associates the conversation with the tenant recruitment EmailConnection', async () => {
      const ctx = await createTenantContext('conv-conn')
      const candidate = await seedCandidate(ctx)
      const conn = await ensureRecruitmentIntake(ctx)
      const prisma = getPrismaClient()

      const r = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        audience: 'candidate',
        templateKey: 'recruitment_call_in',
        toEmail: candidate.email,
        fromEmail: 'recruit@test.local',
        subject: 'X',
        body: 'Y',
        renderedBy: ctx.user.id,
      })
      const conv = await prisma.conversation.findUniqueOrThrow({
        where: { id: r.conversationId },
      })
      expect(conv.emailConnectionId).toBe(conn.id)
      expect(conv.channel).toBe('email')
    })

    it('group+range thread is separate from group+candidate thread', async () => {
      const ctx = await createTenantContext('conv-distinct')
      const candidate = await seedCandidate(ctx)
      const range = await seedRange(ctx, 'Test Range')
      await ensureRecruitmentIntake(ctx)
      const prisma = getPrismaClient()

      // Stand in a real assessment group row so resolveConversationIdentity
      // can read the range association.
      const group = await prisma.assessmentGroup.create({
        data: {
          tenantId: ctx.tenant.id,
          groupNumber: 99,
          status: 'forming',
          shootingRangeId: range.id,
          createdBy: ctx.user.id,
        },
      })

      const toRange = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        groupId: group.id,
        audience: 'range',
        templateKey: 'range_booking_request',
        toEmail: range.contactEmail,
        fromEmail: 'recruit@test.local',
        subject: 'Booking request',
        body: 'Need a date',
        renderedBy: ctx.user.id,
      })
      const toCandidate = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        groupId: group.id,
        audience: 'candidate',
        templateKey: 'assessment_scheduled',
        toEmail: candidate.email,
        fromEmail: 'recruit@test.local',
        subject: 'You are scheduled',
        body: 'Your date',
        renderedBy: ctx.user.id,
      })
      expect(toRange.conversationId).not.toBe(toCandidate.conversationId)
    })

    it('inbound message bumps unreadCount and lands on the same thread', async () => {
      const ctx = await createTenantContext('conv-inbound')
      const candidate = await seedCandidate(ctx)
      const range = await seedRange(ctx, 'Inbound Range')
      await ensureRecruitmentIntake(ctx)
      const prisma = getPrismaClient()

      const group = await prisma.assessmentGroup.create({
        data: {
          tenantId: ctx.tenant.id,
          groupNumber: 1,
          status: 'range_contacted',
          shootingRangeId: range.id,
          createdBy: ctx.user.id,
        },
      })

      await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        groupId: group.id,
        audience: 'range',
        templateKey: 'range_booking_request',
        toEmail: range.contactEmail,
        fromEmail: 'recruit@test.local',
        subject: 'Need a date',
        body: 'Outbound body',
        renderedBy: ctx.user.id,
      })

      const replied = await appendRecruitmentConversationMessage({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        groupId: group.id,
        audience: 'range',
        templateKey: 'range_response_reply',
        toEmail: range.contactEmail,
        fromEmail: range.contactEmail,
        subject: 'Re: Need a date',
        body: 'Inbound reply',
        renderedBy: null,
        direction: 'inbound',
        extraHeaders: {
          'X-Recruitment-Parsed-Dates': JSON.stringify(['2026-06-12']),
        },
      })

      const conv = await prisma.conversation.findUniqueOrThrow({
        where: { id: replied.conversationId },
      })
      expect(conv.unreadCount).toBe(1)

      const messages = await prisma.message.findMany({
        where: { conversationId: replied.conversationId },
        orderBy: { createdAt: 'asc' },
      })
      expect(messages).toHaveLength(2)
      expect(messages[0].direction).toBe('outbound')
      expect(messages[1].direction).toBe('inbound')
      const headers = messages[1].emailHeaders as Record<string, string>
      expect(headers['X-Recruitment-Parsed-Dates']).toBe(JSON.stringify(['2026-06-12']))
    })

    it('tenant isolation — A and B do not share conversations', async () => {
      const ctxA = await createTenantContext('conv-iso-a')
      const ctxB = await createTenantContext('conv-iso-b')
      const candA = await seedCandidate(ctxA, { email: 'shared@example.com' })
      const candB = await seedCandidate(ctxB, { email: 'shared@example.com' })
      await ensureRecruitmentIntake(ctxA)
      await ensureRecruitmentIntake(ctxB)
      const prisma = getPrismaClient()

      const a = await appendRecruitmentConversationMessage({
        tenantId: ctxA.tenant.id,
        candidateId: candA.id,
        audience: 'candidate',
        templateKey: 'recruitment_call_in',
        toEmail: candA.email,
        fromEmail: 'recruit@test.local',
        subject: 'A',
        body: 'A',
        renderedBy: ctxA.user.id,
      })
      const b = await appendRecruitmentConversationMessage({
        tenantId: ctxB.tenant.id,
        candidateId: candB.id,
        audience: 'candidate',
        templateKey: 'recruitment_call_in',
        toEmail: candB.email,
        fromEmail: 'recruit@test.local',
        subject: 'B',
        body: 'B',
        renderedBy: ctxB.user.id,
      })
      expect(a.conversationId).not.toBe(b.conversationId)

      const convsA = await prisma.conversation.findMany({ where: { tenantId: ctxA.tenant.id } })
      expect(convsA).toHaveLength(1)
      expect(convsA[0].id).toBe(a.conversationId)
    })
  })

  describe('renderAndLogRecruitmentEmail wires both audit + conversation', () => {
    it('writes the audit row AND a Conversation + Message in one call', async () => {
      const ctx = await createTenantContext('render-wires-conv')
      const candidate = await seedCandidate(ctx)
      await ensureRecruitmentIntake(ctx)
      const prisma = getPrismaClient()

      const result = await renderAndLogRecruitmentEmail({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        templateKey: 'recruitment_rejection',
        toEmail: candidate.email,
        renderedBy: ctx.user.id,
        variables: { candidateName: 'Cand', reason: 'No fingerprint clearance' },
      })

      // Audit row.
      const audit = await prisma.recruitmentEmail.findUniqueOrThrow({ where: { id: result.id } })
      expect(audit.subject).toBe(result.subject)

      // Conversation + message.
      const expectedKey = recruitmentThreadKey({
        audience: 'candidate',
        candidateId: candidate.id,
        toEmail: candidate.email,
      })
      const conv = await prisma.conversation.findFirstOrThrow({
        where: { tenantId: ctx.tenant.id, emailThreadId: expectedKey },
        include: { messages: true },
      })
      expect(conv.messages).toHaveLength(1)
      expect(conv.messages[0].content).toBe(result.body)
      expect(conv.messages[0].direction).toBe('outbound')
    })
  })
})
