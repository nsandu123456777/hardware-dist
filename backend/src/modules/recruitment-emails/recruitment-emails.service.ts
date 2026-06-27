// Recruitment email render + audit log service — Phase R.3.
//
// For the demo, "sending" an email means:
//   1. Resolve the template by key
//   2. Substitute {{variables}} into subject + body
//   3. Write a RecruitmentEmail audit row
//
// No SMTP. Real outbound integration ships post-demo (SES/SendGrid). The
// RecruitmentEmail row IS the operator-visible artefact — the UI (R.4)
// surfaces these on the candidate detail page so the operator can see
// every email that would have been sent.
//
// All hooks are fire-and-forget: they log errors and never throw, so a
// missing email/template never blocks a state transition.

import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { TEMPLATE_BY_KEY, type EmailTemplate } from './templates/index.js'
import { appendRecruitmentConversationMessage } from './recruitment-conversations.service.js'

const DEFAULT_FROM_EMAIL = 'recruit@nsa-security.co.za'

export interface RenderResult {
  subject: string
  body: string
  templateKey: string
  toEmail: string
  fromEmail: string
}

function resolveTemplate(key: string): EmailTemplate {
  const t = TEMPLATE_BY_KEY[key]
  if (!t) throw new BadRequestError(`Unknown email template '${key}'`)
  return t
}

/**
 * Pure render: subject + body with {{var}} substituted. Throws when any
 * required variable is missing — better to fail loud than ship an email
 * with literal "{{candidateName}}" in it.
 */
export function renderTemplate(
  templateKey: string,
  variables: Record<string, string | number>
): { subject: string; body: string } {
  const t = resolveTemplate(templateKey)
  const missing = t.requiredVariables.filter((k) => !(k in variables))
  if (missing.length > 0) {
    throw new BadRequestError(`Template '${templateKey}' is missing required variable(s): ${missing.join(', ')}`)
  }

  const substitute = (text: string): string =>
    text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
      const v = variables[name]
      if (v === undefined) return `{{${name}}}` // leave literal — render-time visibility
      return String(v)
    })

  return { subject: substitute(t.subject), body: substitute(t.body) }
}

export interface SendEmailInput {
  tenantId: string
  candidateId: string
  /** Optional assessment group context (range / per-candidate group emails). */
  groupId?: string | null
  templateKey: string
  toEmail: string
  /** User-id stamped on the audit row. Defaults to the candidate's creator if not supplied. */
  renderedBy?: string
  variables: Record<string, string | number>
  /** Override the FROM address. Defaults to tenant recruitment intake email. */
  fromEmail?: string
}

/**
 * Render + persist. Returns the audit row. Throws on validation failure
 * (missing variables, unknown template, no email recipient).
 *
 * Most callers use `sendRecruitmentEmailQuiet` which wraps this with
 * error swallowing — see below.
 */
export async function renderAndLogRecruitmentEmail(
  input: SendEmailInput
): Promise<{ id: string; subject: string; body: string }> {
  if (!input.toEmail) {
    throw new BadRequestError('renderAndLogRecruitmentEmail: toEmail is required')
  }

  const rendered = renderTemplate(input.templateKey, input.variables)
  // Determine renderedBy. Prefer caller-supplied, fall back to the
  // candidate's creator so the audit row always has a user FK.
  let renderedBy = input.renderedBy
  if (!renderedBy) {
    const candidate = await prisma.recruitmentCandidate.findFirst({
      where: { id: input.candidateId, tenantId: input.tenantId },
      select: { createdBy: true },
    })
    if (!candidate) {
      throw new BadRequestError(`Candidate ${input.candidateId} not found in tenant ${input.tenantId}`)
    }
    renderedBy = candidate.createdBy
  }

  const fromEmail = input.fromEmail ?? DEFAULT_FROM_EMAIL

  const row = await prisma.recruitmentEmail.create({
    data: {
      tenantId: input.tenantId,
      candidateId: input.candidateId,
      groupId: input.groupId ?? null,
      templateKey: input.templateKey,
      toEmail: input.toEmail,
      fromEmail,
      subject: rendered.subject,
      body: rendered.body,
      variables: input.variables as unknown as Prisma.InputJsonValue,
      renderedBy,
    },
  })

  // R.8: surface the email in the operator's inbox by creating a real
  // Conversation + Message under the existing R.4 Recruitment workflow
  // filter. Wrapped in its own try/catch so a tenant missing the
  // recruitment EmailConnection still gets a clean audit row.
  // R.10: derive audience from the template so candidate-targeted templates
  // (call-in, cleared, scheduled, passed, rejection_criminal, etc.) land on
  // the candidate's master thread, while range templates (booking request,
  // booking confirmation) land on the per-(group, range) thread.
  const audience = TEMPLATE_BY_KEY[input.templateKey]?.audience ?? 'candidate'
  try {
    await appendRecruitmentConversationMessage({
      tenantId: input.tenantId,
      candidateId: input.candidateId,
      groupId: input.groupId ?? null,
      audience,
      templateKey: input.templateKey,
      toEmail: input.toEmail,
      fromEmail,
      subject: rendered.subject,
      body: rendered.body,
      renderedBy,
    })
  } catch (err) {
    logger.error(
      {
        err,
        tenantId: input.tenantId,
        candidateId: input.candidateId,
        templateKey: input.templateKey,
        auditId: row.id,
      },
      'Recruitment conversation append failed (audit row still written)'
    )
  }

  logger.info(
    {
      tenantId: input.tenantId,
      candidateId: input.candidateId,
      templateKey: input.templateKey,
      toEmail: input.toEmail,
      auditId: row.id,
    },
    'Recruitment email rendered + logged (demo — not actually sent)'
  )

  return { id: row.id, subject: rendered.subject, body: rendered.body }
}

/**
 * Fire-and-forget variant. Logs the error and resolves to null instead of
 * throwing — used by state-transition hooks so a missing template / address
 * never blocks the primary operation.
 */
export async function sendRecruitmentEmailQuiet(input: SendEmailInput): Promise<{ id: string } | null> {
  try {
    return await renderAndLogRecruitmentEmail(input)
  } catch (err) {
    logger.error(
      {
        err,
        tenantId: input.tenantId,
        candidateId: input.candidateId,
        templateKey: input.templateKey,
      },
      'Recruitment email render failed (swallowed — fire-and-forget)'
    )
    return null
  }
}
