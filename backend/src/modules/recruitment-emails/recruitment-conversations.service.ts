// Recruitment outbound conversations — Phase R.8 / R.10.
//
// Every time a recruitment email is rendered + logged, we also write a
// Conversation + Message row so the activity shows up in the operator's
// inbox under the existing R.4 "Recruitment" workflow filter.
//
// Threading rule (deterministic dedup, R.10 master-thread model):
//   - Audience 'range' (booking request, confirmation, range replies): keyed
//     `recr:group:{groupId}:{rangeEmail}`. One thread per (group, range);
//     a new group = a new range correspondence.
//   - Audience 'candidate' (rejection, call-in, cleared, scheduled,
//     passed, criminal-rejection, plus the inbound parsed application
//     after we re-stamp its thread key): keyed `recr:candidate:{candidateId}`.
//     One master thread per candidate — every email landing on them appends
//     to the same Conversation regardless of which template fired or
//     whether a group is in play.
//
// The thread id is stored on `Conversation.emailThreadId`, which is already
// indexed and free-form. No schema migration required.
//
// Workflow filter visibility: we link the conversation to the tenant's
// recruitment EmailConnection (the one created from
// `tenant.settings.recruitment.intakeEmail`). That's all the R.4
// `inbox-workflow.util.deriveWorkflow` needs to surface the thread under
// the Recruitment chip — see inbox-workflow.util.ts.
//
// This helper is intentionally separate from RecruitmentEmail (the audit
// log). Both rows are written per email — RecruitmentEmail is the
// authoritative audit, Conversation/Message is the operator-visible
// presentation surface. Removing the conversation row leaves the audit row
// untouched; conversations are additive.

import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
type DbClient = Tx | typeof prisma

export interface AppendRecruitmentMessageInput {
  tenantId: string
  candidateId: string
  groupId?: string | null
  /**
   * Discriminator for the threading model (R.10). 'candidate' lands on the
   * candidate's master thread (one per candidate); 'range' lands on the
   * per-(group, range) thread. Callers know audience cheaply: derive from
   * `TEMPLATE_BY_KEY[templateKey].audience` for registered templates, or
   * pass explicitly for synthetic threads (inbound range replies, etc.).
   */
  audience: 'candidate' | 'range'
  templateKey: string
  toEmail: string
  fromEmail: string
  subject: string
  body: string
  renderedBy: string | null
  /** Override sentAt for seed historical replay. Defaults to now. */
  sentAt?: Date
  /** Inbound (e.g. seeded range reply) vs outbound (default). */
  direction?: 'inbound' | 'outbound'
  /** Optional extra emailHeaders metadata (e.g. parsedDates on inbound replies). */
  extraHeaders?: Record<string, string>
}

/**
 * Compute the deterministic emailThreadId for a recruitment email.
 * Exported for tests + the seed script + parseConversation re-stamping (so
 * inbound application threads line up with the same key future runtime
 * emails will hit).
 */
export function recruitmentThreadKey(input: {
  audience: 'candidate' | 'range'
  groupId?: string | null
  candidateId: string
  toEmail: string
}): string {
  if (input.audience === 'range') {
    const recipient = input.toEmail.trim().toLowerCase()
    // Range emails always live in a group context. If groupId is missing the
    // caller has a bug; fall back to a stable per-recipient key under the
    // candidate scope so we don't blow up at runtime.
    if (!input.groupId) return `recr:candidate:${input.candidateId}:${recipient}`
    return `recr:group:${input.groupId}:${recipient}`
  }
  // Candidate master thread — same key regardless of toEmail or groupId. This
  // is what consolidates inbound application + outbound call-in + cleared +
  // assessment_scheduled + passed/failed onto one Conversation per candidate.
  return `recr:candidate:${input.candidateId}`
}

/** Stable subject for a candidate's master thread (used on Conversation.create). */
export function recruitmentCandidateThreadSubject(candidateName: string | null | undefined): string {
  const name = (candidateName ?? '').trim() || 'Candidate'
  return `${name} — NSA recruitment`
}

/**
 * Resolve the tenant's recruitment EmailConnection id. Returns null when no
 * recruitment intake address is configured or no connection exists for it —
 * callers tolerate this (the conversation is still written, it just won't
 * appear under the workflow filter).
 */
async function resolveRecruitmentConnectionId(
  client: DbClient,
  tenantId: string
): Promise<string | null> {
  const tenant = await client.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true },
  })
  const s = (tenant?.settings ?? {}) as { recruitment?: { intakeEmail?: string } }
  const intake = s.recruitment?.intakeEmail?.toLowerCase()
  if (!intake) return null
  const conn = await client.emailConnection.findFirst({
    where: { tenantId, emailAddress: { equals: intake, mode: 'insensitive' } },
    select: { id: true },
  })
  return conn?.id ?? null
}

interface ConversationIdentity {
  senderName: string | null
  contactId: string | null
}

async function resolveConversationIdentity(
  client: DbClient,
  input: AppendRecruitmentMessageInput
): Promise<ConversationIdentity> {
  // When the recipient is a shooting range (only possible inside a group
  // context), surface the range name as the conversation "sender". When the
  // recipient is the candidate, surface the candidate name + link the
  // contact if one is attached.
  if (input.groupId) {
    const group = await client.assessmentGroup.findFirst({
      where: { id: input.groupId, tenantId: input.tenantId },
      include: { shootingRange: { select: { name: true, contactEmail: true } } },
    })
    const recipient = input.toEmail.trim().toLowerCase()
    if (group?.shootingRange?.contactEmail?.toLowerCase() === recipient) {
      return { senderName: group.shootingRange.name, contactId: null }
    }
  }
  const candidate = await client.recruitmentCandidate.findFirst({
    where: { id: input.candidateId, tenantId: input.tenantId },
    select: { contactId: true, fullName: true },
  })
  return { senderName: candidate?.fullName ?? null, contactId: candidate?.contactId ?? null }
}

/**
 * Find-or-create the conversation thread and append a message. Outbound by
 * default; inbound used by the seed when staging a range reply.
 *
 * Throws on database errors — caller (sendRecruitmentEmailQuiet) wraps in
 * try/catch so this never blocks the audit row insert.
 */
export async function appendRecruitmentConversationMessage(
  input: AppendRecruitmentMessageInput,
  client: DbClient = prisma
): Promise<{ conversationId: string; messageId: string; created: boolean }> {
  const threadKey = recruitmentThreadKey(input)
  const sentAt = input.sentAt ?? new Date()
  const direction = input.direction ?? 'outbound'

  const emailConnectionId = await resolveRecruitmentConnectionId(client, input.tenantId)

  const existing = await client.conversation.findFirst({
    where: { tenantId: input.tenantId, emailThreadId: threadKey, deletedAt: null },
    select: { id: true },
  })

  let conversationId: string
  let created = false
  if (existing) {
    conversationId = existing.id
    await client.conversation.update({
      where: { id: existing.id },
      data: {
        lastMessageAt: sentAt,
        // R.10: candidate master threads keep their static
        // "{name} — NSA recruitment" subject across every appended message
        // (call-in, cleared, scheduled, passed, etc.) so the inbox preview
        // stays candidate-centric. Range threads retain the R.8 behavior
        // (latest-subject-wins) since each range thread is per-booking.
        ...(input.audience === 'range' ? { subject: input.subject } : {}),
        // Inbound messages bump unreadCount; outbound don't.
        ...(direction === 'inbound' ? { unreadCount: { increment: 1 } } : {}),
      },
    })
  } else {
    const identity = await resolveConversationIdentity(client, input)
    // Candidate master threads use a stable identity-driven subject so the
    // operator sees "{candidateName} — NSA recruitment" in the inbox preview
    // regardless of which template fires first.
    const conversationSubject =
      input.audience === 'candidate' ? recruitmentCandidateThreadSubject(identity.senderName) : input.subject
    const conv = await client.conversation.create({
      data: {
        tenantId: input.tenantId,
        channel: 'email',
        status: 'open',
        subject: conversationSubject,
        senderEmail: input.toEmail.trim().toLowerCase(),
        senderName: identity.senderName,
        contactId: identity.contactId,
        emailConnectionId,
        emailThreadId: threadKey,
        lastMessageAt: sentAt,
        unreadCount: direction === 'inbound' ? 1 : 0,
      },
      select: { id: true },
    })
    conversationId = conv.id
    created = true
  }

  const headers: Record<string, string> = {
    'X-Recruitment-Template': input.templateKey,
    'X-Recruitment-Candidate-Id': input.candidateId,
    ...(input.groupId ? { 'X-Recruitment-Group-Id': input.groupId } : {}),
    ...(input.extraHeaders ?? {}),
  }
  // Subject is normally on Conversation; copy onto the message header too so
  // a single message rendered in isolation (e.g. range detail page list)
  // still shows the right line.
  headers['X-Recruitment-Subject'] = input.subject

  const message = await client.message.create({
    data: {
      conversationId,
      direction,
      channel: 'email',
      content: input.body,
      sentBy: direction === 'outbound' ? input.renderedBy : null,
      createdAt: sentAt,
      emailHeaders: headers as unknown as Prisma.InputJsonValue,
    },
    select: { id: true },
  })

  logger.debug(
    {
      tenantId: input.tenantId,
      conversationId,
      messageId: message.id,
      threadKey,
      templateKey: input.templateKey,
      direction,
      created,
    },
    'Recruitment conversation message appended'
  )

  return { conversationId, messageId: message.id, created }
}
