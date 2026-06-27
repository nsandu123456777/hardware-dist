/* End-to-end test: staffing progress (X of Y per role) + Confirmed→Staffed
 * auto-advance + inbox "View quote" lookup. Drives the live API on :4002.
 * Run AFTER a fresh clean+seed. node --import tsx --env-file=.env scripts/test-staffing-flow.ts
 */
import { getPrisma } from '../src/config/database.js'

const BASE = 'http://localhost:4002/v1'
const prisma = getPrisma()
let token = ''

async function api(method: string, path: string, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      'X-Tenant-Slug': 'nsa-security',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const json = (await res.json().catch(() => ({}))) as { data?: unknown; message?: string }
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${json.message ?? JSON.stringify(json)}`)
  return json.data as Record<string, unknown>
}

type Staffing = {
  stageName: string
  required: number
  filled: number
  isFullyStaffed: boolean
  byRole: Record<string, { required: number; filled: number }>
  canAdvanceToStaffed: boolean
}
const staffingOf = (dealId: string) =>
  api('GET', `/security/deals/${dealId}/assignments/staffing`) as Promise<Staffing>

const results: string[] = []
const check = (label: string, ok: boolean, detail = '') =>
  results.push(`${ok ? '✅' : '❌'} ${label}${detail ? ` — ${detail}` : ''}`)

async function main() {
  const login = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'joseph@zorah.ai', password: 'Dealer2026!Access' }),
  }).then((r) => r.json() as Promise<{ data: { accessToken: string } }>)
  token = login.data.accessToken

  const tenant = (await prisma.tenant.findFirst({ where: { slug: 'nsa-security' }, select: { id: true } }))!
  const hilton = await prisma.deal.findFirst({
    where: { tenantId: tenant.id, name: 'Hilton Sandton VIP Stay', deletedAt: null },
    select: { id: true },
  })
  if (!hilton) throw new Error('Hilton Sandton VIP Stay deal not found — run the seed first')

  // Initial staffing state — Confirmed, requirements present, nothing filled.
  const s0 = await staffingOf(hilton.id)
  check('Confirmed job exposes requirements', s0.required === 4, `required=${s0.required} (expected 4)`)
  check('Starts at 0 filled', s0.filled === 0, `filled=${s0.filled}`)
  check('Per-role required: CP 2 + AG 2', s0.byRole.close_protection?.required === 2 && s0.byRole.armed_guard?.required === 2)
  check('Stage is Confirmed', s0.stageName === 'Confirmed', `stage=${s0.stageName}`)

  // Pick 4 distinct contractor PROFILES (assignment API keys on ContractorProfile id).
  const profiles = await prisma.contractorProfile.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
    select: { id: true },
    take: 4,
  })
  if (profiles.length < 4) throw new Error('Need at least 4 contractor profiles')

  // A conflict-free window well clear of the seeded assignments (~day +50).
  const start = new Date(); start.setDate(start.getDate() + 50); start.setHours(8, 0, 0, 0)
  const end = new Date(); end.setDate(end.getDate() + 51); end.setHours(18, 0, 0, 0)
  const plan = [
    { role: 'close_protection', p: profiles[0] },
    { role: 'close_protection', p: profiles[1] },
    { role: 'armed_guard', p: profiles[2] },
    { role: 'armed_guard', p: profiles[3] },
  ]

  let lastStaffing: Staffing = s0
  for (let i = 0; i < plan.length; i++) {
    await api('POST', `/security/deals/${hilton.id}/assignments`, {
      contractorId: plan[i].p.id,
      role: plan[i].role,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      overrideReason: 'test staffing flow',
    })
    lastStaffing = await staffingOf(hilton.id)
    check(`After assigning ${i + 1}/4 → filled = ${i + 1}`, lastStaffing.filled === i + 1, `filled=${lastStaffing.filled}`)
  }

  check('Job is fully staffed', lastStaffing.isFullyStaffed, `filled=${lastStaffing.filled}/${lastStaffing.required}`)

  // Auto-advance runs fire-and-forget on the server, so poll briefly for it.
  let advanced = lastStaffing
  for (let i = 0; i < 10 && advanced.stageName !== 'Staffed'; i++) {
    await new Promise((r) => setTimeout(r, 300))
    advanced = await staffingOf(hilton.id)
  }
  check('Auto-advanced Confirmed → Staffed', advanced.stageName === 'Staffed', `stage=${advanced.stageName}`)

  // Inbox lookup: a quoted quote request tied to a conversation should resolve so
  // the inbox can show "View quote".
  const quotedQr = await prisma.securityQuoteRequest.findFirst({
    where: { tenantId: tenant.id, status: 'quoted', conversationId: { not: null }, quoteId: { not: null } },
    select: { conversationId: true, quoteId: true },
  })
  if (quotedQr?.conversationId) {
    const list = (await api(
      'GET',
      `/security/quote-requests?conversationId=${quotedQr.conversationId}&limit=1`
    )) as unknown as Array<{ status: string; quoteId: string | null }>
    // list endpoint returns data as an array
    const first = Array.isArray(list) ? list[0] : undefined
    check('Inbox lookup finds the quoted request', first?.status === 'quoted' && !!first?.quoteId, `status=${first?.status}`)
  } else {
    check('Inbox lookup: a quoted QR with a conversation exists', false, 'none found in seed')
  }

  console.log('\n========== STAFFING + INBOX RESULTS ==========')
  results.forEach((r) => console.log(r))
  const failed = results.filter((r) => r.startsWith('❌')).length
  console.log(`\n${failed === 0 ? 'ALL PASSED' : `${failed} FAILED`}`)
}

main()
  .catch((e) => { console.error('TEST ERROR:', e); process.exitCode = 1 })
  .finally(() => process.exit(process.exitCode ?? 0))
