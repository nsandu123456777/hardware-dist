// Parses inbound quote-request messages into structured fields via Claude.
//
// Architecture:
//   - Reuses the configured Anthropic client from ai-services/claude.service
//     (no duplicated API key handling).
//   - Forces a single tool call to `record_quote_request` so the response is
//     structured JSON with the schema in email-parser.prompt.ts.
//   - Returns null on any field Claude isn't confident about — the operator
//     then fills it in via the QuoteRequest detail page.
//
// Errors are caught and returned as a structured `ParserError` rather than
// thrown — the caller (POST /security/quote-requests/parse) decides whether
// to surface to the user or fall back. Tests mock the Anthropic client.

import type Anthropic from '@anthropic-ai/sdk'
import { getAnthropicClient } from '../ai-services/claude.service.js'
import { logger } from '../../utils/logger.js'
import {
  PARSER_SYSTEM_PROMPT,
  PARSER_TOOL_NAME,
  PARSER_TOOL_SCHEMA,
  PARSER_EXAMPLES,
} from './email-parser.prompt.js'

// Model selection: stay on Sonnet 4 to match the rest of ai-services for
// the demo. Migrating to Haiku 4.5 would cut cost and latency materially —
// flagged in DEMO_TO_PRODUCTION_GAP.md item to add (#31, post-demo).
const PARSER_MODEL = 'claude-sonnet-4-20250514'
const PARSER_TIMEOUT_MS = 30_000
const PARSER_MAX_TOKENS = 1024

export type ContractorRoleEnum =
  | 'armed_guard'
  | 'unarmed_guard'
  | 'close_protection'
  | 'tactical'
  | 'driver'
  | 'escort'

export interface ParsedQuoteRequest {
  clientName: string | null
  clientEmail: string | null
  clientPhone: string | null
  personnelCount: number | null
  roleType: ContractorRoleEnum | null
  hours: number | null
  startDate: string | null
  endDate: string | null
  location: string | null
  notes: string | null
  aiConfidence: number
  aiModel: string
  /** Raw tool input JSON Claude produced — stored on SecurityQuoteRequest for diagnostics. */
  aiRawResponse: Record<string, unknown>
}

export type ParserError =
  | { type: 'api_error'; message: string; status?: number }
  | { type: 'timeout'; message: string }
  | { type: 'invalid_response'; message: string; raw?: unknown }
  | { type: 'no_tool_call'; message: string; raw?: unknown }

export type ParserResult = { ok: true; data: ParsedQuoteRequest } | { ok: false; error: ParserError }

const ALLOWED_ROLES = new Set<ContractorRoleEnum>([
  'armed_guard',
  'unarmed_guard',
  'close_protection',
  'tactical',
  'driver',
  'escort',
])

/**
 * Normalize and validate one tool-call's input. Returns a clean record or
 * throws — caller wraps in try/catch.
 */
function normalizeToolInput(raw: unknown): ParsedQuoteRequest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Tool input is not an object')
  }
  const r = raw as Record<string, unknown>

  const asStrOrNull = (v: unknown): string | null => {
    if (v === null || v === undefined) return null
    if (typeof v === 'string') return v.trim() || null
    return null
  }
  const asIntOrNull = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    if (typeof v === 'number' && Number.isFinite(v) && v >= 1) return Math.floor(v)
    return null
  }
  const asRoleOrNull = (v: unknown): ContractorRoleEnum | null => {
    if (typeof v !== 'string') return null
    return ALLOWED_ROLES.has(v as ContractorRoleEnum) ? (v as ContractorRoleEnum) : null
  }
  const asIsoOrNull = (v: unknown): string | null => {
    const s = asStrOrNull(v)
    if (!s) return null
    const t = Date.parse(s)
    if (Number.isNaN(t)) return null
    return new Date(t).toISOString()
  }
  const asConfidence = (v: unknown): number => {
    if (typeof v !== 'number') return 0
    if (v < 0) return 0
    if (v > 1) return 1
    return v
  }

  return {
    clientName: asStrOrNull(r.clientName),
    clientEmail: asStrOrNull(r.clientEmail),
    clientPhone: asStrOrNull(r.clientPhone),
    personnelCount: asIntOrNull(r.personnelCount),
    roleType: asRoleOrNull(r.roleType),
    hours: asIntOrNull(r.hours),
    startDate: asIsoOrNull(r.startDate),
    endDate: asIsoOrNull(r.endDate),
    location: asStrOrNull(r.location),
    notes: asStrOrNull(r.notes),
    aiConfidence: asConfidence(r.confidence),
    aiModel: PARSER_MODEL,
    aiRawResponse: r,
  }
}

// Build the few-shot messages array. Each example is one user message
// followed by an assistant message containing the canonical tool call.
function buildFewShotMessages(): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = []
  for (let i = 0; i < PARSER_EXAMPLES.length; i++) {
    const ex = PARSER_EXAMPLES[i]
    messages.push({ role: 'user', content: ex.message })
    messages.push({
      role: 'assistant',
      content: [
        {
          type: 'tool_use',
          id: `example_${i}`,
          name: PARSER_TOOL_NAME,
          input: ex.toolInput,
        },
      ],
    })
    // Mandatory tool_result follow-up so Claude can chain to the next example.
    messages.push({
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: `example_${i}`, content: 'recorded' },
      ],
    })
  }
  return messages
}

export interface ParseInput {
  text: string
  /** Optional client override for testing. */
  client?: Anthropic
}

export async function parseQuoteRequestEmail(input: ParseInput): Promise<ParserResult> {
  const { text } = input
  if (!text || !text.trim()) {
    return {
      ok: false,
      error: { type: 'invalid_response', message: 'Empty input text' },
    }
  }

  const client = input.client ?? getAnthropicClient()

  // Tool definition. Cast through unknown because Anthropic.Tool's
  // input_schema type is narrower than the actual JSON Schema features
  // we're using (e.g. union types like ['string','null']).
  const tools: Anthropic.Tool[] = [
    {
      name: PARSER_TOOL_NAME,
      description: 'Record a structured security quote request extracted from a client message.',
      input_schema: PARSER_TOOL_SCHEMA as unknown as Anthropic.Tool['input_schema'],
    },
  ]

  const messages: Anthropic.MessageParam[] = [
    ...buildFewShotMessages(),
    { role: 'user', content: text },
  ]

  const startedAt = Date.now()
  logger.info({ textLength: text.length, model: PARSER_MODEL }, 'Parsing quote request via Claude')

  let response: Anthropic.Message
  try {
    response = await client.messages.create(
      {
        model: PARSER_MODEL,
        max_tokens: PARSER_MAX_TOKENS,
        system: PARSER_SYSTEM_PROMPT,
        tools,
        tool_choice: { type: 'tool', name: PARSER_TOOL_NAME },
        messages,
      },
      { timeout: PARSER_TIMEOUT_MS }
    )
  } catch (err) {
    const errAny = err as { status?: number; message?: string; name?: string }
    const isTimeout = errAny.name === 'AbortError' || /timeout/i.test(String(errAny.message ?? ''))
    logger.error({ err: errAny }, 'Claude API call failed during quote-request parse')
    if (isTimeout) {
      return { ok: false, error: { type: 'timeout', message: errAny.message ?? 'Request timed out' } }
    }
    return {
      ok: false,
      error: {
        type: 'api_error',
        message: errAny.message ?? 'Unknown Anthropic SDK error',
        status: errAny.status,
      },
    }
  }

  const elapsedMs = Date.now() - startedAt
  logger.info(
    {
      elapsedMs,
      stopReason: response.stop_reason,
      inputTokens: response.usage?.input_tokens,
      outputTokens: response.usage?.output_tokens,
    },
    'Claude parse complete'
  )

  // Find the tool_use block. With tool_choice forced, there should be exactly one.
  const toolUse = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
  if (!toolUse) {
    return {
      ok: false,
      error: { type: 'no_tool_call', message: 'Claude returned no tool_use block', raw: response.content },
    }
  }
  if (toolUse.name !== PARSER_TOOL_NAME) {
    return {
      ok: false,
      error: {
        type: 'no_tool_call',
        message: `Unexpected tool: ${toolUse.name}`,
        raw: response.content,
      },
    }
  }

  try {
    const parsed = normalizeToolInput(toolUse.input)
    return { ok: true, data: parsed }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to normalize tool input'
    return {
      ok: false,
      error: { type: 'invalid_response', message, raw: toolUse.input },
    }
  }
}
