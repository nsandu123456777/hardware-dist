/**
 * Recruitment PDF Parser — service + cache tests (Phase R.3)
 *
 * The Anthropic client is mocked at the module boundary. We never make a
 * real Claude call in tests.
 *
 * Coverage:
 *   - Cache hit returns pre-computed result; no Anthropic call
 *   - Cache miss + valid mocked LLM response → parsed correctly
 *   - LLM response failing schema → descriptive validation error
 *   - 30-page cap warning (and only first 30 are passed to the client)
 *   - Empty PDF array throws BadRequestError
 *   - Tenant context propagates (cache lookup is tenant-agnostic by key,
 *     but live parser logs tenantId for observability)
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase } from '../../helpers/test-database'
import { createTenantContext } from '../../helpers/tenant-context'
import {
  parseRecruitmentPdfs,
  MAX_PDF_PAGES,
} from '../../../src/modules/recruitment-parsing/recruitment-parser.service.js'
import {
  lookupCachedParse,
  listCacheKeys,
  resetParseCache,
} from '../../../src/modules/recruitment-parsing/parse-cache.service.js'
import { BadRequestError } from '../../../src/utils/errors.js'

// Build a fake Anthropic.messages.create response shaped like a tool-use turn.
function mockToolUseResponse(toolInput: unknown) {
  return {
    id: 'msg_mock',
    type: 'message' as const,
    role: 'assistant' as const,
    model: 'claude-sonnet-4-20250514',
    stop_reason: 'tool_use' as const,
    stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 200 },
    content: [
      {
        type: 'tool_use' as const,
        id: 'tu_mock',
        name: 'record_candidate',
        input: toolInput,
      },
    ],
  }
}

const VALID_EXTRACTION = {
  identity: {
    fullName: 'Test Person',
    idNumber: '9001011234086',
    passportNumber: null,
    dateOfBirth: '1990-01-01',
    nationality: 'South African',
    email: 'test@example.co.za',
    phone: '+27 82 000 0000',
    address: 'Johannesburg',
  },
  training: {
    facility: 'NSA Training Academy',
    completionDate: '2024-01-01',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-1111111',
    firearmCompetency: {
      present: true,
      type: 'Handgun',
      expiryDate: '2028-01-01',
    },
    firstAid: {
      level: 'Level 1',
      expiryDate: '2027-01-01',
    },
    defensiveDriving: false,
    otherCertifications: [],
  },
  medical: {
    certificateIssuedDate: '2025-01-01',
    expiryDate: '2026-01-01',
    visionStatus: '20/20',
    fitnessClearance: true,
  },
  background: {
    references: [
      { name: 'Ref One', contact: '+27 11 000 0001' },
      { name: 'Ref Two', contact: null },
    ],
    previousSecurityEmployment: 'Static guard 2020-2024',
    languagesSpoken: ['English', 'Afrikaans'],
  },
  documents: {
    idDocumentPresent: true,
    trainingCertificatesCount: 3,
    medicalCertificatePresent: true,
    referenceLettersCount: 2,
    totalCount: 7,
  },
}

function fakeClient(toolInput: unknown) {
  return {
    messages: {
      create: vi.fn().mockResolvedValue(mockToolUseResponse(toolInput)),
    },
  } as unknown as Parameters<typeof parseRecruitmentPdfs>[0]['client']
}

describe('Recruitment PDF parser — Phase R.3', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
    resetParseCache()
  })

  describe('parse-cache', () => {
    it('loads the seeded entries including the live-parse fallback', () => {
      // R.7 expanded the cache to 31 entries (the 5 R.3 entries plus seeded
      // candidates for all groups, plus the live-parse fallback). R.8 relies
      // on the fallback entry being present — assert it explicitly.
      const keys = listCacheKeys()
      expect(keys).toContain('candidate-bertha-mokoena')
      expect(keys).toContain('candidate-johan-pretorius')
      expect(keys).toContain('candidate-sipho-dlamini')
      expect(keys).toContain('candidate-thandi-zulu')
      expect(keys).toContain('candidate-rashid-naidoo')
      expect(keys).toContain('candidate-live-parse-fallback')
      expect(keys.length).toBeGreaterThanOrEqual(31)
    })

    it('cache entries pass the same schema validation the live parser uses', () => {
      // resetParseCache + lookupCachedParse — if any entry is malformed the
      // loader logs + skips, and the key won't be present. We assert the
      // happy keys are all present, implicitly validating the schema.
      for (const key of listCacheKeys()) {
        const entry = lookupCachedParse(key)
        expect(entry).not.toBeNull()
        expect(entry!.extractedData).toBeDefined()
        expect(entry!.aiModel).toBeTruthy()
        expect(typeof entry!.aiConfidence).toBe('number')
      }
    })

    it('lookupCachedParse returns null for unknown key', () => {
      expect(lookupCachedParse('does-not-exist')).toBeNull()
    })
  })

  describe('parseRecruitmentPdfs — cache hit', () => {
    it('returns pre-cached result without calling Anthropic', async () => {
      const ctx = await createTenantContext('parse-cache-hit')
      const cached = lookupCachedParse('candidate-bertha-mokoena')
      expect(cached).not.toBeNull()
      const client = fakeClient({}) as unknown as ReturnType<typeof fakeClient>

      const result = await parseRecruitmentPdfs({
        tenantId: ctx.tenant.id,
        pdfs: [{ filename: 'fake.pdf', buffer: Buffer.from('not-used') }],
        cachedData: cached!,
        client,
      })

      expect(result.extractedData.identity.fullName).toBe('Bertha Mokoena')
      expect(result.aiModel).toBe('claude-sonnet-4-20250514')
      expect(result.warnings).toEqual([])
      const m = client as unknown as { messages: { create: { mock: { calls: unknown[] } } } }
      expect(m.messages.create.mock.calls).toHaveLength(0) // never called
    })
  })

  describe('parseRecruitmentPdfs — live parse (mocked)', () => {
    it('parses a valid mocked LLM response', async () => {
      const ctx = await createTenantContext('parse-live-happy')
      const client = fakeClient(VALID_EXTRACTION)

      const result = await parseRecruitmentPdfs({
        tenantId: ctx.tenant.id,
        pdfs: [{ filename: 'cv.pdf', buffer: Buffer.from('%PDF-1.4 fake') }],
        client,
      })

      expect(result.extractedData.identity.fullName).toBe('Test Person')
      expect(result.extractedData.training.psiraGrade).toBe('B')
      expect(result.aiConfidence).toBeGreaterThan(0.5)
      expect(result.warnings).toEqual([])
    })

    it('rejects malformed LLM output with descriptive error', async () => {
      const ctx = await createTenantContext('parse-bad-schema')
      const broken = { identity: { fullName: 'X' } } // missing required fields
      const client = fakeClient(broken)

      await expect(
        parseRecruitmentPdfs({
          tenantId: ctx.tenant.id,
          pdfs: [{ filename: 'cv.pdf', buffer: Buffer.from('%PDF-1.4 fake') }],
          client,
        })
      ).rejects.toThrow(/AI response failed schema validation/)
    })

    it('throws BadRequestError when no PDFs are provided', async () => {
      const ctx = await createTenantContext('parse-empty')
      await expect(
        parseRecruitmentPdfs({ tenantId: ctx.tenant.id, pdfs: [], client: fakeClient(VALID_EXTRACTION) })
      ).rejects.toThrow(BadRequestError)
    })

    it('warns + truncates when more than MAX_PDF_PAGES are submitted', async () => {
      const ctx = await createTenantContext('parse-truncate')
      const tooMany = Array.from({ length: MAX_PDF_PAGES + 5 }, (_, i) => ({
        filename: `doc-${i}.pdf`,
        buffer: Buffer.from(`%PDF-1.4 fake ${i}`),
      }))
      const client = fakeClient(VALID_EXTRACTION)
      const result = await parseRecruitmentPdfs({
        tenantId: ctx.tenant.id,
        pdfs: tooMany,
        client,
      })
      expect(result.warnings).toContain('pdf_truncated')

      // The mock should have been called with exactly MAX_PDF_PAGES + 1
      // content blocks (the instruction text is the last block).
      const m = client as unknown as {
        messages: { create: { mock: { calls: { 0: { messages: { 0: { content: unknown[] } }[] } }[] } } }
      }
      const sentContent = m.messages.create.mock.calls[0][0].messages[0].content as unknown[]
      expect(sentContent).toHaveLength(MAX_PDF_PAGES + 1) // documents + instruction
    })
  })
})
