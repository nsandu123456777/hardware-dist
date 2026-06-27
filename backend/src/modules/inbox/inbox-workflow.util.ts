// Conversation workflow derivation — Phase R.4.
//
// Tags each conversation with a workflow ('quoting' | 'recruitment' | null)
// based on which intake email address the inbound message hit. Used by the
// inbox header to swap between "Parse for Quote" and "Parse Candidate" CTAs,
// and to power the All / Quoting / Recruitment filter chip.
//
// The intake addresses are configured per-tenant on `Tenant.settings`:
//   settings.security.quoteIntakeEmail     → quoting
//   settings.recruitment.intakeEmail       → recruitment
// Provisioning seeds defaults via scripts/provision-nsa-tenant.cjs.

import { prisma } from '../../config/index.js'

export type ConversationWorkflow = 'quoting' | 'recruitment'

export interface TenantIntakeConfig {
  quotingIntakeEmail: string | null
  recruitmentIntakeEmail: string | null
}

const CACHE_TTL_MS = 60_000
const cache = new Map<string, { value: TenantIntakeConfig; expiresAt: number }>()

/**
 * Resolve a tenant's intake email config. Cached for one minute — settings
 * change rarely and a stale read is harmless (it would briefly mislabel a
 * single conversation's workflow until the cache expires).
 */
export async function getTenantIntakeConfig(tenantId: string): Promise<TenantIntakeConfig> {
  const now = Date.now()
  const cached = cache.get(tenantId)
  if (cached && cached.expiresAt > now) return cached.value

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true },
  })
  const s = (tenant?.settings ?? {}) as {
    security?: { quoteIntakeEmail?: string }
    recruitment?: { intakeEmail?: string }
  }
  const value: TenantIntakeConfig = {
    quotingIntakeEmail: s.security?.quoteIntakeEmail?.toLowerCase() ?? null,
    recruitmentIntakeEmail: s.recruitment?.intakeEmail?.toLowerCase() ?? null,
  }
  cache.set(tenantId, { value, expiresAt: now + CACHE_TTL_MS })
  return value
}

export function clearTenantIntakeConfigCache(tenantId?: string) {
  if (tenantId) cache.delete(tenantId)
  else cache.clear()
}

/**
 * Pure: compute a conversation's workflow given the address it landed on.
 * Returns null when the address doesn't match either configured intake.
 */
export function deriveWorkflow(
  emailConnectionAddress: string | null | undefined,
  config: TenantIntakeConfig
): ConversationWorkflow | null {
  if (!emailConnectionAddress) return null
  const addr = emailConnectionAddress.toLowerCase()
  if (config.recruitmentIntakeEmail && addr === config.recruitmentIntakeEmail) return 'recruitment'
  if (config.quotingIntakeEmail && addr === config.quotingIntakeEmail) return 'quoting'
  return null
}
