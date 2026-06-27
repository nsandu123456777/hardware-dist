// System prompt + tool schema for the security quote-request email parser.
//
// Claude is given a forced tool-use turn — we define a single
// `record_quote_request` tool with a strict JSON schema, and tell Claude
// to call it exactly once with whatever it can extract. Fields it can't
// confidently extract come back as null.

export const PARSER_SYSTEM_PROMPT = `You are an extraction assistant for a South African security services company (NSA Security Consultants). Operators paste inbound emails and chat messages from clients asking about security services; your job is to extract a structured quote request from the message so the operator can review and convert it into a quote.

Hard rules:
- Always call the \`record_quote_request\` tool exactly once.
- For ANY field you cannot extract with high confidence from the message, return null. Do NOT guess, infer indirectly, or hallucinate values. The operator will fill in missing fields.
- \`personnelCount\` must be a positive integer (e.g. 6), not a phrase.
- \`hours\` must be a positive integer total deployment hours per shift (e.g. 8 for an 8-hour shift, 24 for a 24-hour deployment per day).
- \`roleType\` must be exactly ONE of: armed_guard, unarmed_guard, close_protection, tactical, driver, escort. Map common synonyms (e.g. "bodyguard" → close_protection, "VIP protection" → close_protection, "CIT" / "cash-in-transit" → tactical, "static guard" → unarmed_guard or armed_guard depending on whether firearms are mentioned). If the message describes multiple distinct roles, pick the primary one and mention the rest in \`notes\`.
- \`startDate\` and \`endDate\` must be ISO 8601 datetime strings in UTC (e.g. "2026-06-12T18:00:00Z"). If a date is given without a time, default the time to 08:00 UTC. If only a date range is given without specific times, set startDate to 08:00 UTC of the first day and endDate to 20:00 UTC of the last day. The current date is 2026-05-18 — interpret "tomorrow", "next week", "this Saturday" relative to that.
- \`location\` should be a short freeform string (suburb, city, venue) suitable for display. Don't include the full address unless the message provides one.
- \`clientName\` and \`clientEmail\` come from the sender or message body. Don't fabricate.
- \`confidence\` is your self-rating from 0 to 1 for the overall extraction quality. Be honest — a vague message should score 0.3, a precise message 0.9+.
- \`notes\` is a freeform string for anything the operator should know (multi-role, special requirements, ambiguity flags). Null if nothing to add.`

// Anthropic tool-use schema. Reference: https://docs.anthropic.com/en/docs/build-with-claude/tool-use
//
// IMPORTANT: we cast to `unknown` then to `Anthropic.Tool` at the call site
// because the SDK types are stricter than the runtime allows. Keeping the
// schema as a literal here makes it easy to read and tweak.
export const PARSER_TOOL_NAME = 'record_quote_request'

export const PARSER_TOOL_SCHEMA = {
  type: 'object',
  properties: {
    clientName: {
      type: ['string', 'null'],
      description: "The requesting client's name (person or company). Null if not mentioned.",
    },
    clientEmail: {
      type: ['string', 'null'],
      description: 'Client email if present in the message. Null otherwise.',
    },
    clientPhone: {
      type: ['string', 'null'],
      description: 'Client phone number if present (any format). Null otherwise.',
    },
    personnelCount: {
      type: ['integer', 'null'],
      minimum: 1,
      description: 'Number of personnel requested. Positive integer. Null if not specified.',
    },
    roleType: {
      type: ['string', 'null'],
      enum: ['armed_guard', 'unarmed_guard', 'close_protection', 'tactical', 'driver', 'escort', null],
      description: 'Primary role requested. Null if the role cannot be confidently mapped.',
    },
    hours: {
      type: ['integer', 'null'],
      minimum: 1,
      description: 'Total deployment hours per shift. Null if the duration is unclear.',
    },
    startDate: {
      type: ['string', 'null'],
      description: 'Start datetime, ISO 8601 UTC. Null if absent.',
    },
    endDate: {
      type: ['string', 'null'],
      description: 'End datetime, ISO 8601 UTC. Null if absent.',
    },
    location: {
      type: ['string', 'null'],
      description: 'Short location string (suburb, city, venue). Null if absent.',
    },
    notes: {
      type: ['string', 'null'],
      description: 'Freeform observations, ambiguity flags, secondary requirements. Null if nothing to add.',
    },
    confidence: {
      type: 'number',
      minimum: 0,
      maximum: 1,
      description: 'Self-rated extraction quality, 0..1. Required.',
    },
  },
  required: ['confidence'],
} as const

// Few-shot examples shown as a synthetic user/assistant exchange before the
// real message. Claude treats these as canonical for the extraction format.
//
// Each example pairs an inbound message (as the operator would paste it)
// with the tool call Claude SHOULD make. Three cases chosen to teach the
// edge cases:
//   1. Precise message with all fields → high confidence
//   2. Vague message with several missing fields → low confidence, nulls
//   3. Multi-role with synonyms (e.g. "bodyguards") → primary role + notes
export interface FewShotExample {
  message: string
  toolInput: Record<string, unknown>
}

export const PARSER_EXAMPLES: FewShotExample[] = [
  {
    message:
      'Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.',
    toolInput: {
      clientName: 'Sarah / Acme Events Co.',
      clientEmail: 'sarah@acmeevents.co.za',
      clientPhone: '011-555-0123',
      personnelCount: 6,
      roleType: 'armed_guard',
      hours: 8,
      startDate: '2026-06-12T18:00:00Z',
      endDate: '2026-06-13T02:00:00Z',
      location: 'Sandton Convention Centre',
      notes: null,
      confidence: 0.95,
    },
  },
  {
    message:
      'Hey, do you guys do bodyguard work? We might need someone for a few days next month. Can you get back to me?',
    toolInput: {
      clientName: null,
      clientEmail: null,
      clientPhone: null,
      personnelCount: null,
      roleType: 'close_protection',
      hours: null,
      startDate: null,
      endDate: null,
      location: null,
      notes: 'Vague request — operator should reply asking for dates, headcount, location, and contact details.',
      confidence: 0.35,
    },
  },
  {
    message:
      "We need an armed escort vehicle for cash-in-transit between our Centurion and Midrand branches every weekday morning, 06:00-10:00, starting Monday 25 May. Two tactical operators plus a driver. Contact: Reza Patel, reza@discoveryhealth.co.za.",
    toolInput: {
      clientName: 'Reza Patel / Discovery Health',
      clientEmail: 'reza@discoveryhealth.co.za',
      clientPhone: null,
      personnelCount: 2,
      roleType: 'tactical',
      hours: 4,
      startDate: '2026-05-25T06:00:00Z',
      endDate: '2026-05-25T10:00:00Z',
      location: 'Centurion → Midrand',
      notes:
        'Recurring weekday CIT run; also requires a driver (separate role). Operator should confirm whether the recurrence and additional driver should be quoted as separate line items.',
      confidence: 0.85,
    },
  },
]
