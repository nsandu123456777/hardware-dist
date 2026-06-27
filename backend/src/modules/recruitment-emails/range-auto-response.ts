// Range auto-response (demo) — Phase R.10.
//
// After a range_booking_request fires, schedule a fake inbound response from
// the range on the SAME conversation thread, ~1.5–2.2 seconds later. The
// operator sees the range reply appear live during the demo so they can
// immediately click "Select date" and continue the flow.
//
// Gated on a tenant flag — `tenant.settings.recruitment.demoMode.autoRangeResponse`.
// Default `true` for NSA, absent (defaults false) for every other tenant. In
// production with real IMAP the flag stays off and inbound traffic comes
// through the normal inbox parser.
//
// setTimeout in-process is intentional. The API response returns before the
// timer fires, so the operator sees the range reply land just after they
// dismiss the "Group formed" toast. Not production-grade (no persistence, no
// retry, no horizontal scale) — but perfect for a single-process demo box.

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { appendRecruitmentConversationMessage } from './recruitment-conversations.service.js'

const MIN_DELAY_MS = 1500
const DELAY_JITTER_MS = 700 // total range: 1500–2200ms

interface ScheduleArgs {
  tenantId: string
  groupId: string
  candidateId: string // any group member; the bridge uses this only as an FK anchor for the conversation
  groupNumber: number
  rangeId: string
  rangeName: string
  rangeEmail: string
}

interface DeliverArgs extends ScheduleArgs {
  dates: Date[]
  subject: string
  body: string
}

/** Tenant flag accessor. Cached implicitly via the same tenant.settings read. */
async function tenantHasAutoRangeResponse(tenantId: string): Promise<boolean> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true },
  })
  const s = (tenant?.settings ?? {}) as {
    recruitment?: { demoMode?: { autoRangeResponse?: boolean } }
  }
  return s.recruitment?.demoMode?.autoRangeResponse === true
}

/**
 * Three Saturdays 14–28 days from now, deterministic per-group so re-runs of
 * the demo against the same group never shuffle the proposed dates under the
 * operator's feet. Saturday because that's the working assumption across NSA's
 * partner ranges (no commercial bookings interfere).
 */
function proposeAssessmentDates(groupSeed: number): Date[] {
  const out: Date[] = []
  const now = new Date()
  for (let i = 0; i < 3; i++) {
    const baseOffset = 14 + (groupSeed % 4) + i * 7 // 14, 21, 28 with a per-group jitter
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + baseOffset)
    // Snap forward to the next Saturday (day 6).
    const snap = (6 - d.getDay() + 7) % 7
    d.setDate(d.getDate() + snap)
    out.push(d)
  }
  return out
}

function hashGroupId(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

/**
 * Per-range body so threads look distinct in the demo. Three live ranges seed
 * with stable names; any other range falls back to a neutral voice.
 */
function composeRangeReply(args: ScheduleArgs, dates: Date[]): { subject: string; body: string } {
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  const dateLines = dates.map((d) => `  - ${fmt(d)}`).join('\n')
  const lowerName = args.rangeName.toLowerCase()

  let opening: string
  let closing: string
  if (lowerName.includes('brakpan')) {
    opening = `Hi NSA team,\n\nThanks for the booking request. We can host Group #${args.groupNumber} on any of the following Saturdays:`
    closing = `Let me know which one works best and I'll lock the slot in.\n\nRegards,\nPieter\nBrakpan Shooting Range`
  } else if (lowerName.includes('magaliesberg')) {
    opening = `Good afternoon,\n\nHere are three Saturdays we have open for the Group #${args.groupNumber} firearm assessment:`
    closing = `Standard NSA scoring protocol applies and pricing is unchanged from the last batch. Looking forward to your confirmation.\n\nKind regards,\nAnneke\nMagaliesberg Tactical Range`
  } else if (lowerName.includes('vanderbijl')) {
    opening = `Hello NSA recruitment,\n\nThe range has the following Saturdays open for Group #${args.groupNumber}:`
    closing = `Please confirm one of the dates and we'll prepare the slot, score sheets included.\n\nThanks,\nSipho\nVanderbijlpark Practical Shooting Club`
  } else {
    opening = `Hello,\n\nWe can accommodate Group #${args.groupNumber} on the following Saturdays:`
    closing = `Please reply with your preferred date.\n\n${args.rangeName}`
  }

  const body = `${opening}\n\n${dateLines}\n\nAll slots are 09:00–14:00 with handgun and rifle scoring per the standard NSA protocol.\n\n${closing}`
  return {
    subject: `Re: NSA Security Consultants — Assessment booking request (Group #${args.groupNumber})`,
    body,
  }
}

/**
 * Public entry point. Checks the tenant flag, builds the response, schedules
 * the setTimeout. Returns immediately — the caller never awaits delivery.
 * Failures inside the timer log but do not surface.
 */
export async function scheduleRangeAutoResponse(args: ScheduleArgs): Promise<void> {
  if (!(await tenantHasAutoRangeResponse(args.tenantId))) return

  const dates = proposeAssessmentDates(hashGroupId(args.groupId))
  const { subject, body } = composeRangeReply(args, dates)
  const delayMs = MIN_DELAY_MS + Math.floor(Math.random() * DELAY_JITTER_MS)

  setTimeout(() => {
    void deliverAutoResponse({ ...args, dates, subject, body }).catch((err) => {
      logger.error(
        { err, tenantId: args.tenantId, groupId: args.groupId },
        'Range auto-response delivery failed'
      )
    })
  }, delayMs)
}

async function deliverAutoResponse(args: DeliverArgs): Promise<void> {
  // Idempotency: only deliver if no inbound message with our marker is already
  // on the thread. Re-running formGroup against the same group (shouldn't
  // happen, but) won't produce duplicate range replies.
  const existing = await prisma.message.findFirst({
    where: {
      conversation: { tenantId: args.tenantId },
      direction: 'inbound',
      emailHeaders: { path: ['X-Recruitment-Auto-Response'], equals: args.groupId },
    },
    select: { id: true },
  })
  if (existing) return

  // Populate proposedDates + flip status so the group detail page renders the
  // clickable date buttons immediately. Swallow errors — group may have been
  // moved past range_contacted by the operator manually pasting a reply.
  try {
    await prisma.assessmentGroup.update({
      where: { id: args.groupId },
      data: {
        proposedDates: args.dates.map((d) => d.toISOString()) as unknown as object,
        status: 'range_contacted',
      },
    })
  } catch (err) {
    logger.warn(
      { err, groupId: args.groupId },
      'Range auto-response: group state update skipped (likely already advanced)'
    )
  }

  await appendRecruitmentConversationMessage({
    tenantId: args.tenantId,
    candidateId: args.candidateId,
    groupId: args.groupId,
    audience: 'range',
    templateKey: 'range_response_reply',
    toEmail: args.rangeEmail,
    fromEmail: args.rangeEmail,
    subject: args.subject,
    body: args.body,
    renderedBy: null,
    direction: 'inbound',
    extraHeaders: {
      'X-Recruitment-Auto-Response': args.groupId,
      'X-Recruitment-Parsed-Dates': JSON.stringify(args.dates.map((d) => d.toISOString())),
      'X-Recruitment-Range-Name': args.rangeName,
      'X-Recruitment-Group-Number': String(args.groupNumber),
    },
  })

  logger.info(
    {
      tenantId: args.tenantId,
      groupId: args.groupId,
      rangeName: args.rangeName,
      proposedDates: args.dates.map((d) => d.toISOString().slice(0, 10)),
    },
    'Range auto-response delivered (demo-mode)'
  )
}
