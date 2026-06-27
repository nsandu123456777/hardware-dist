/* End-to-end test of the unified Job pipeline (Inquiry → Quoted → Confirmed).
 * Drives the live API on :4002 and asserts DB state with Prisma.
 * Run: node --import tsx --env-file=.env scripts/test-unified-flow.ts
 */
import { getPrisma } from '../src/config/database.js'

const BASE = 'http://localhost:4002/v1'
const prisma = getPrisma()
let token = ''
const H = (hasBody: boolean) => ({
  ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
  Authorization: `Bearer ${token}`,
  'X-Tenant-Slug': 'nsa-security',
})

async function api(method: string, path: string, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: H(body !== undefined),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const json = (await res.json()) as { success?: boolean; data?: unknown; message?: string }
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${json.message ?? JSON.stringify(json)}`)
  return json.data as Record<string, unknown>
}

async function dealStage(dealId: string): Promise<string> {
  const d = await prisma.deal.findUnique({
    where: { id: dealId },
    select: { stage: { select: { name: true } }, name: true, sourceInvoiceId: true },
  })
  return d?.stage?.name ?? '(none)'
}

const results: string[] = []
function check(label: string, ok: boolean, detail = '') {
  results.push(`${ok ? '✅' : '❌'} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) console.error(`FAIL: ${label} ${detail}`)
}

async function main() {
  // Login
  const login = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'joseph@zorah.ai', password: 'Dealer2026!Access' }),
  }).then((r) => r.json() as Promise<{ data: { accessToken: string } }>)
  token = login.data.accessToken

  const stamp = Date.now()
  const email = `unified-test-${stamp}@example.com`
  const text = `Hi, this is Test Client ${stamp} from Acme Test Corp (${email}). We need 4 armed guards for 8 hours at our Sandton office on 20 July 2026. Please quote.`

  // 1. Parse → expect a Job in Inquiry
  const parseData = (await api('POST', '/security/quote-requests/parse', { text })) as {
    quoteRequest: { id: string; dealId: string | null; status: string }
  }
  const qr = parseData.quoteRequest
  check('Quote request created', !!qr.id, `status=${qr.status}`)
  check('Inquiry Job created + linked', !!qr.dealId, `dealId=${qr.dealId}`)
  if (qr.dealId) {
    const stage = await dealStage(qr.dealId)
    check('Job starts in Inquiry', stage === 'Inquiry', `stage=${stage}`)
  }

  // Patch in priceable fields if the parser missed them (so approve can price)
  await api('PATCH', `/security/quote-requests/${qr.id}`, {
    roleType: 'armed_guard',
    personnelCount: 4,
    hours: 8,
    clientName: `Test Client ${stamp}`,
    clientEmail: email,
  })

  // 2. Approve → expect SAME Job advanced to Quoted + a quote
  const approved = (await api('POST', `/security/quote-requests/${qr.id}/approve`)) as {
    quoteId: string
    dealId: string
  }
  check('Approve returns a quote', !!approved.quoteId, `quoteId=${approved.quoteId}`)
  check('Approve reuses SAME Job (no new deal)', approved.dealId === qr.dealId, `${qr.dealId} vs ${approved.dealId}`)
  check('Job advanced to Quoted', (await dealStage(approved.dealId)) === 'Quoted')

  // 2b. Re-approve must be rejected (terminal guard)
  let reApproveBlocked = false
  try {
    await api('POST', `/security/quote-requests/${qr.id}/approve`)
  } catch {
    reApproveBlocked = true
  }
  check('Re-approve is blocked (no unlimited passes)', reApproveBlocked)

  // 3. Convert quote → invoice → expect SAME Job advanced to Confirmed
  const conv = (await api('POST', `/quotes/${approved.quoteId}/convert-to-invoice`)) as {
    invoiceId: string
  }
  check('Quote converted to invoice', !!conv.invoiceId, `invoiceId=${conv.invoiceId}`)
  check('Job advanced to Confirmed', (await dealStage(approved.dealId)) === 'Confirmed')

  // Assert exactly ONE deal is linked across the whole chain (no duplicates)
  const linkedDeals = await prisma.deal.count({
    where: {
      tenantId: (await prisma.tenant.findFirst({ where: { slug: 'nsa-security' }, select: { id: true } }))!.id,
      OR: [{ id: approved.dealId }, { sourceInvoiceId: conv.invoiceId }],
      deletedAt: null,
    },
  })
  check('Exactly one Job across the chain (no duplicate cards)', linkedDeals === 1, `count=${linkedDeals}`)

  // Staffing requirements derived for the Confirmed job
  const reqCount = await prisma.dealStaffingRequirement.count({ where: { dealId: approved.dealId } })
  check('Staffing requirements derived', reqCount > 0, `count=${reqCount}`)

  console.log('\n========== RESULTS ==========')
  results.forEach((r) => console.log(r))
  const failed = results.filter((r) => r.startsWith('❌')).length
  console.log(`\n${failed === 0 ? 'ALL PASSED' : `${failed} FAILED`}`)
}

main()
  .catch((e) => {
    console.error('TEST ERROR:', e)
    process.exitCode = 1
  })
  .finally(() => process.exit(process.exitCode ?? 0))
