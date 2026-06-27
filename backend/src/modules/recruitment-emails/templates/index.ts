// Recruitment email templates — Phase R.3 / R.10.
//
// Nine hard-coded templates (7 from R.3 + 2 added in R.10). Each export
// defines:
//   - subject: short, operational, signed off as NSA Security Consultants
//   - body: 3-5 short paragraphs, professional tone
//   - variables: declared keys the renderer must supply
//
// Variables use {{name}} substitution — no template engine, just string
// replace. Missing variables throw at render time.
//
// FROM address comes from tenant.settings.recruitment.intakeEmail
// (seeded by scripts/provision-nsa-tenant.cjs). Templates use {{from}} when
// they want to identify the sender's name; the renderer fills it.

export interface EmailTemplate {
  /** Stable key persisted on RecruitmentEmail.templateKey — see schema. */
  key: string
  /** Subject template with {{var}} placeholders. */
  subject: string
  /** Body template with {{var}} placeholders. */
  body: string
  /** Required variable keys. Renderer enforces presence. */
  requiredVariables: readonly string[]
  /** Audience: candidate (per-recipient) or range (operational counterparty). */
  audience: 'candidate' | 'range'
}

const NSA_SIGNATURE = `Kind regards,
NSA Security Consultants
Recruitment Office
+27 11 234 5678
recruit@nsa-security.co.za`

// Welcome / manpower-onboarding sign-off — used by assessment_passed only.
// Operations owns the onboarding flow after the assessment passes, so the
// from-address pivots from recruitment to operations to match how a candidate
// would actually be contacted next.
const NSA_OPERATIONS_SIGNATURE = `Kind regards,
NSA Security Consultants
Operations Office
+27 11 234 5678
operations@nsa-security.co.za`

// 1. Rejection — to candidate after checklist or operator decision.
export const RECRUITMENT_REJECTION: EmailTemplate = {
  key: 'recruitment_rejection',
  audience: 'candidate',
  requiredVariables: ['candidateName', 'reason'],
  subject: 'Your application to NSA Security Consultants',
  body: `Dear {{candidateName}},

Thank you for your interest in joining NSA Security Consultants. After a careful review of the documents you submitted, we are unable to move your application forward at this time.

Reason: {{reason}}

This decision is final for the current intake. You are welcome to reapply once the matter above has been resolved — please ensure all certifications are current and a full document packet is included.

If you have questions, you can reach our recruitment office on the number below.

${NSA_SIGNATURE}`,
}

// 2. Call-in — to candidate after checklist passed.
export const RECRUITMENT_CALL_IN: EmailTemplate = {
  key: 'recruitment_call_in',
  audience: 'candidate',
  requiredVariables: ['candidateName', 'interviewDate', 'interviewTime', 'officeAddress'],
  subject: 'NSA Security Consultants — Interview invitation',
  body: `Dear {{candidateName}},

Your application has cleared our initial document review. We would like to invite you to an in-person interview and fingerprint clearance appointment at our office.

Date: {{interviewDate}}
Time: {{interviewTime}}
Where: {{officeAddress}}

Please bring your original ID document, original PSIRA certificate, and your original firearm competency certificate. Allow 90 minutes for the appointment.

If you cannot make this time, reply to this email or call the recruitment office on the number below and we will reschedule.

${NSA_SIGNATURE}`,
}

// 3. Cleared — to candidate after fingerprint clearance returns clean.
export const RECRUITMENT_CLEARED: EmailTemplate = {
  key: 'recruitment_cleared',
  audience: 'candidate',
  requiredVariables: ['candidateName', 'expectedAssessmentWindow'],
  subject: 'NSA Security Consultants — Background check cleared',
  body: `Dear {{candidateName}},

Your fingerprint clearance has come back without flags. You are now in our assessment queue.

The next step is the firearm proficiency assessment at one of our approved shooting ranges. We expect to schedule your assessment within {{expectedAssessmentWindow}}. You will receive a separate email with the date, time, and range address once your group has been formed.

In the meantime, please keep your firearm competency current. If anything changes (new PSIRA grade, expired medical, etc.), let us know as soon as possible.

${NSA_SIGNATURE}`,
}

// 4. Range booking request — to shooting range when group forms.
export const RANGE_BOOKING_REQUEST: EmailTemplate = {
  key: 'range_booking_request',
  audience: 'range',
  requiredVariables: ['rangeName', 'candidateCount', 'tenantName', 'groupNumber', 'reqRespondBy'],
  subject: 'NSA Security Consultants — Assessment booking request (Group #{{groupNumber}})',
  body: `Dear {{rangeName}} team,

{{tenantName}} would like to book a firearm proficiency assessment for a group of {{candidateCount}} candidates (Group #{{groupNumber}}).

Could you please propose two or three available dates within the next four weeks? We need a full range slot, with handgun and rifle scoring per the standard NSA protocol.

Please respond by {{reqRespondBy}} so we can confirm with the candidates. Costs are on our usual purchase order — invoice as completed.

${NSA_SIGNATURE}`,
}

// 5. Range booking confirmation — to range after operator picks a date.
export const RANGE_BOOKING_CONFIRMATION: EmailTemplate = {
  key: 'range_booking_confirmation',
  audience: 'range',
  requiredVariables: ['rangeName', 'assessmentDate', 'candidateNames', 'groupNumber', 'tenantName'],
  subject: 'NSA — Confirmed: Group #{{groupNumber}} assessment on {{assessmentDate}}',
  body: `Dear {{rangeName}} team,

Confirming the firearm proficiency assessment for {{tenantName}} Group #{{groupNumber}}:

Date: {{assessmentDate}}
Candidates ({{candidateNames}}).

Our standard scoring protocol applies. Please email the score sheets to our recruitment office on the day of assessment — we record outcomes immediately so candidates can be onboarded without delay.

${NSA_SIGNATURE}`,
}

// 6. Assessment scheduled — to each candidate after the date is confirmed.
export const ASSESSMENT_SCHEDULED: EmailTemplate = {
  key: 'assessment_scheduled',
  audience: 'candidate',
  requiredVariables: ['candidateName', 'assessmentDate', 'assessmentTime', 'rangeName', 'rangeAddress', 'groupNumber'],
  subject: 'NSA Security Consultants — Your firearm assessment is scheduled',
  body: `Dear {{candidateName}},

Your firearm proficiency assessment has been scheduled. You will be assessed alongside the other members of Group #{{groupNumber}}.

Date: {{assessmentDate}}
Time: {{assessmentTime}}
Range: {{rangeName}}
Address: {{rangeAddress}}

Please bring:
- Your original PSIRA certificate
- Your original firearm competency certificate
- Government-issued photo ID
- Your own ear and eye protection (or notify us 48 hours in advance and we will provide)

Arrive 30 minutes before your assessment time. If you cannot attend, reply to this email or call the recruitment office immediately so we can rebook you with another group.

${NSA_SIGNATURE}`,
}

// 7. Assessment failed — to candidate after failed outcome recorded.
export const ASSESSMENT_FAILED: EmailTemplate = {
  key: 'assessment_failed',
  audience: 'candidate',
  requiredVariables: ['candidateName', 'assessmentDate'],
  subject: 'NSA Security Consultants — Assessment outcome',
  body: `Dear {{candidateName}},

Thank you for attending the firearm proficiency assessment on {{assessmentDate}}.

Unfortunately, your scores did not meet the threshold required for placement with NSA Security Consultants. This decision is final for the current intake.

If you would like to discuss the result or request the assessor's notes, please call our recruitment office on the number below within 14 days.

${NSA_SIGNATURE}`,
}

// 8. Assessment passed — to candidate after passing the firearm proficiency
// assessment. Welcomes them onto NSA's manpower roster and sets expectations
// for onboarding paperwork + PSIRA registration. Added in R.10.
export const ASSESSMENT_PASSED: EmailTemplate = {
  key: 'assessment_passed',
  audience: 'candidate',
  requiredVariables: ['candidateName', 'rangeName', 'assessmentDate'],
  subject: 'Welcome to NSA Security Consultants — Manpower roster',
  body: `Dear {{candidateName}},

Congratulations on passing your firearm proficiency assessment at {{rangeName}} on {{assessmentDate}}. You have officially been added to NSA Security Consultants' manpower roster.

Next steps:
- Onboarding paperwork will be sent to you within the next 3 business days
- Your PSIRA registration with NSA will be processed within 7-14 days
- Initial assignment will be communicated based on availability and skill match
- Operations briefing date will be confirmed once paperwork is complete

Please ensure your contact details, banking information, and emergency contacts are current. The operations team will be in touch shortly to schedule your first deployment briefing.

Welcome aboard.

${NSA_OPERATIONS_SIGNATURE}`,
}

// 9. Rejection — fingerprint / criminal-record specific. Used on the
// called_in → do_not_use path when background check returns flags. Kept
// separate from the generic RECRUITMENT_REJECTION so the operator picks
// the right voice for the right reason. Added in R.10.
export const RECRUITMENT_REJECTION_CRIMINAL: EmailTemplate = {
  key: 'recruitment_rejection_criminal',
  audience: 'candidate',
  requiredVariables: ['candidateName'],
  subject: 'Your application to NSA Security Consultants',
  body: `Dear {{candidateName}},

Thank you for your time during the interview and fingerprint check.

After review of your background check results, we are unable to proceed with your application at this time.

We wish you the best in your future endeavours.

${NSA_SIGNATURE}`,
}

export const ALL_TEMPLATES: readonly EmailTemplate[] = [
  RECRUITMENT_REJECTION,
  RECRUITMENT_CALL_IN,
  RECRUITMENT_CLEARED,
  RANGE_BOOKING_REQUEST,
  RANGE_BOOKING_CONFIRMATION,
  ASSESSMENT_SCHEDULED,
  ASSESSMENT_FAILED,
  ASSESSMENT_PASSED,
  RECRUITMENT_REJECTION_CRIMINAL,
] as const

export const TEMPLATE_BY_KEY: Readonly<Record<string, EmailTemplate>> = Object.fromEntries(
  ALL_TEMPLATES.map((t) => [t.key, t])
)
