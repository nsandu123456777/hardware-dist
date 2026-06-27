// Recruitment PDF parser — Phase R.3.
//
// Takes one or more candidate PDF buffers, calls Claude (vision-enabled
// model) with a forced tool-use turn, validates the JSON response with Zod,
// and returns the canonical RecruitmentExtractedData shape + confidence.
//
// Architecture mirrors security-quoting/email-parser.service.ts: single
// tool, strict schema, deterministic normalisation. Cost-control: capped at
// 30 PDF pages per call (warning logged if more are submitted; rest dropped).
//
// PRODUCTION GAP: live Claude vision calls cost roughly $0.10-0.30 per parse
// (varies with page count and tier). No per-tenant rate limit is enforced
// here for the demo. Add one before live traffic — see
// .planning/DEMO_TO_PRODUCTION_GAP.md (post-R.3 item).

import type Anthropic from '@anthropic-ai/sdk'
import { getAnthropicClient } from '../ai-services/claude.service.js'
import { BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { PARSER_SYSTEM_PROMPT, PARSER_TOOL_NAME, PARSER_TOOL_SCHEMA } from './recruitment-parser.prompt.js'
import {
  computeConfidence,
  recruitmentExtractedDataSchema,
  type RecruitmentExtractedData,
} from './extracted-data.schema.js'

const PARSER_MODEL = 'claude-sonnet-4-20250514'
const PARSER_TIMEOUT_MS = 60_000
const PARSER_MAX_TOKENS = 4096
export const MAX_PDF_PAGES = 30

export interface ParserPdfInput {
  filename: string
  buffer: Buffer
}

export interface ParseRecruitmentInput {
  tenantId: string
  pdfs: ParserPdfInput[]
  sourceConversationId?: string | null
  sourceMessageId?: string | null
  /**
   * When set, the parser must return the pre-computed cache entry instead of
   * calling Claude. The cache layer enforces this — the parser itself just
   * receives a `cachedData` direct injection for tests and live cache hits.
   */
  cachedData?: ParseRecruitmentResult | null
  /** Optional client override for testing. */
  client?: Anthropic
}

export interface ParseRecruitmentResult {
  extractedData: RecruitmentExtractedData
  aiModel: string
  aiConfidence: number
  aiRawResponse: Record<string, unknown> | null
  warnings: string[]
}

/**
 * Build the Anthropic content blocks for the PDF input. Each PDF is sent as
 * a `document` block with base64-encoded data — Claude Sonnet 4 natively
 * handles multi-page PDFs as inline documents.
 *
 * Returns the content blocks plus a flag indicating whether the input was
 * truncated.
 */
function buildPdfContentBlocks(pdfs: ParserPdfInput[]): {
  blocks: Anthropic.ContentBlockParam[]
  truncated: boolean
} {
  // Crude page proxy: assume ~1 page per PDF for the cap until we have a
  // real page counter (would need pdf-lib). For the demo, treat the PDF
  // *count* as the page count proxy — operators upload <= 30 PDFs in
  // practice. Document the limitation.
  const capped = pdfs.slice(0, MAX_PDF_PAGES)
  const truncated = pdfs.length > MAX_PDF_PAGES

  const blocks: Anthropic.ContentBlockParam[] = capped.map((p) => ({
    type: 'document',
    source: {
      type: 'base64',
      media_type: 'application/pdf',
      data: p.buffer.toString('base64'),
    },
  }))
  // Append the operator instruction as the last block so it isn't lost
  // in long packets.
  blocks.push({
    type: 'text',
    text: `Extract this candidate's profile per the record_candidate tool schema. ${capped.length} document(s) submitted. Return the tool call only, no preamble.`,
  })

  return { blocks, truncated }
}

/**
 * Validate Claude's tool input with Zod. Returns the typed structure or
 * throws with a descriptive message containing the validation issues.
 */
function validateExtraction(raw: unknown): RecruitmentExtractedData {
  const result = recruitmentExtractedDataSchema.safeParse(raw)
  if (!result.success) {
    const issues = result.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ')
    throw new Error(`AI response failed schema validation: ${issues}`)
  }
  return result.data
}

/**
 * Live Claude call. Mocked in tests via vi.spyOn on this module's exported
 * function (same pattern as security-quoting's parser tests).
 */
export async function parseRecruitmentPdfs(input: ParseRecruitmentInput): Promise<ParseRecruitmentResult> {
  if (input.cachedData) {
    logger.info({ tenantId: input.tenantId }, 'Returning pre-cached recruitment parse')
    return input.cachedData
  }

  if (!input.pdfs || input.pdfs.length === 0) {
    throw new BadRequestError('parseRecruitmentPdfs: at least one PDF is required')
  }

  const warnings: string[] = []
  const { blocks, truncated } = buildPdfContentBlocks(input.pdfs)
  if (truncated) {
    const msg = `PDF input truncated to first ${MAX_PDF_PAGES} document(s); ${input.pdfs.length - MAX_PDF_PAGES} dropped.`
    warnings.push('pdf_truncated')
    logger.warn(
      {
        tenantId: input.tenantId,
        submitted: input.pdfs.length,
        kept: MAX_PDF_PAGES,
      },
      msg
    )
  }

  const client = input.client ?? getAnthropicClient()

  const tools: Anthropic.Tool[] = [
    {
      name: PARSER_TOOL_NAME,
      description: 'Record a structured candidate profile extracted from the uploaded recruitment documents.',
      input_schema: PARSER_TOOL_SCHEMA as unknown as Anthropic.Tool['input_schema'],
    },
  ]

  const startedAt = Date.now()
  logger.info(
    { tenantId: input.tenantId, pdfCount: input.pdfs.length, model: PARSER_MODEL },
    'Parsing recruitment PDFs via Claude'
  )

  let response: Anthropic.Message
  try {
    response = await client.messages.create(
      {
        model: PARSER_MODEL,
        max_tokens: PARSER_MAX_TOKENS,
        system: PARSER_SYSTEM_PROMPT,
        tools,
        tool_choice: { type: 'tool', name: PARSER_TOOL_NAME },
        messages: [{ role: 'user', content: blocks }],
      },
      { timeout: PARSER_TIMEOUT_MS }
    )
  } catch (err) {
    const errAny = err as { status?: number; message?: string; name?: string }
    logger.error({ err: errAny, tenantId: input.tenantId }, 'Claude vision call failed')
    throw new Error(`Recruitment parse failed: ${errAny.message ?? 'Unknown Anthropic SDK error'}`)
  }

  const elapsedMs = Date.now() - startedAt
  logger.info(
    {
      tenantId: input.tenantId,
      elapsedMs,
      stopReason: response.stop_reason,
      inputTokens: response.usage?.input_tokens,
      outputTokens: response.usage?.output_tokens,
    },
    'Recruitment parse complete'
  )

  const toolUse = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
  if (!toolUse || toolUse.name !== PARSER_TOOL_NAME) {
    throw new Error('Claude returned no record_candidate tool call')
  }

  // Validate. We never persist unvalidated AI output.
  const extractedData = validateExtraction(toolUse.input)
  const aiConfidence = computeConfidence(extractedData)

  return {
    extractedData,
    aiModel: PARSER_MODEL,
    aiConfidence,
    aiRawResponse: toolUse.input as Record<string, unknown>,
    warnings,
  }
}
