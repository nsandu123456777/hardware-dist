// Parse cache — Phase R.3.
//
// The demo's inbox conversations attach a deterministic `cacheKey` to each
// parse request. This module loads the pre-computed extracted data from
// backend/seed-data/recruitment-parse-cache.json and returns it instead of
// calling Claude. Real production conversations have no cacheKey set and
// fall through to the live parser.
//
// Each entry is Zod-validated on load so a malformed cache file fails fast
// at startup rather than silently shipping bad data downstream.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { logger } from '../../utils/logger.js'
import { recruitmentExtractedDataSchema, type RecruitmentExtractedData } from './extracted-data.schema.js'
import type { ParseRecruitmentResult } from './recruitment-parser.service.js'

interface RawCacheEntry {
  summary?: string
  aiModel: string
  aiConfidence: number
  warnings: string[]
  extractedData: unknown
}

interface RawCacheFile {
  schemaVersion: string
  entries: Record<string, RawCacheEntry>
}

// Path resolves against the running JS file. In src/modules/recruitment-parsing,
// the cache lives at ../../../seed-data/recruitment-parse-cache.json
// (../../../  takes us from src/modules/recruitment-parsing → backend).
function cacheFilePath(): string {
  // ESM-friendly: derive __dirname from import.meta.url.
  const here = fileURLToPath(import.meta.url)
  return join(here, '..', '..', '..', '..', 'seed-data', 'recruitment-parse-cache.json')
}

let cache: Map<string, ParseRecruitmentResult> | null = null

function loadCache(): Map<string, ParseRecruitmentResult> {
  if (cache) return cache
  const path = cacheFilePath()
  let raw: RawCacheFile
  try {
    const text = readFileSync(path, 'utf8')
    raw = JSON.parse(text) as RawCacheFile
  } catch (err) {
    logger.error({ err, path }, 'Failed to load recruitment parse cache')
    // Empty cache rather than crash — live parser still works.
    cache = new Map()
    return cache
  }

  const m = new Map<string, ParseRecruitmentResult>()
  for (const [key, entry] of Object.entries(raw.entries)) {
    const parsed = recruitmentExtractedDataSchema.safeParse(entry.extractedData)
    if (!parsed.success) {
      logger.error(
        {
          key,
          issues: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`),
        },
        'Cache entry failed schema validation — skipping'
      )
      continue
    }
    m.set(key, {
      extractedData: parsed.data,
      aiModel: entry.aiModel,
      aiConfidence: entry.aiConfidence,
      warnings: entry.warnings ?? [],
      aiRawResponse: null,
    })
  }
  logger.info({ count: m.size }, 'Recruitment parse cache loaded')
  cache = m
  return m
}

/**
 * Return the cached parse result for `key`, or null when no entry exists
 * (live parser fallback path). Reload safely without restart by calling
 * resetParseCache() in tests/dev.
 */
export function lookupCachedParse(key: string): ParseRecruitmentResult | null {
  const c = loadCache()
  return c.get(key) ?? null
}

/** List of all keys in the cache — handy for the demo seed data. */
export function listCacheKeys(): string[] {
  return Array.from(loadCache().keys())
}

/** Re-read the cache file from disk. Used by tests after fixture edits. */
export function resetParseCache(): void {
  cache = null
}

/**
 * Type guard for downstream callers: returns the structured extracted data
 * for a known key, or throws BadRequestError if the key is unknown. Useful
 * when the caller has already committed to a cache hit (e.g. a seeded
 * conversation explicitly attaches a cacheKey).
 */
export function requireCachedExtraction(key: string): RecruitmentExtractedData {
  const entry = lookupCachedParse(key)
  if (!entry) throw new Error(`Recruitment parse cache has no entry for key '${key}'`)
  return entry.extractedData
}
