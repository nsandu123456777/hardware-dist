/* End-to-end test of firearm allocation ↔ assignment, asserting the firearm
 * page (getById) data. Drives the live API on :4002.
 * Run: node --import tsx --env-file=.env scripts/test-firearm-allocation.ts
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

const results: string[] = []
const check = (label: string, ok: boolean, detail = '') => {
  results.push(`${ok ? '✅' : '❌'} ${label}${detail ? ` — ${detail}` : ''}`)
}

async function main() {
  const login = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'joseph@zorah.ai', password: 'Dealer2026!Access' }),
  }).then((r) => r.json() as Promise<{ data: { accessToken: string } }>)
  token = login.data.accessToken

  const tenant = (await prisma.tenant.findFirst({ where: { slug: 'nsa-security' }, select: { id: true } }))!
  const firearms = await prisma.firearm.findMany({
    where: { tenantId: tenant.id, status: 'in_stock' },
    select: { id: true, make: true, model: true, serialNumber: true },
    take: 2,
  })
  // Free armed assignments (no allocation row at all — a returned allocation still
  // occupies the assignment because FirearmAllocation.contractorAssignmentId is unique).
  const assignments = await prisma.contractorAssignment.findMany({
    where: {
      tenantId: tenant.id,
      role: { in: ['armed_guard', 'close_protection', 'tactical'] },
      firearmAllocation: { is: null },
    },
    select: { id: true, dealId: true, startAt: true, endAt: true },
    take: 2,
  })
  const firearm = firearms[0]
  const assignment = assignments[0]
  if (!firearm || !assignment) throw new Error('Need an in_stock firearm and a free armed assignment')

  // 1. Allocate
  await api(
    'POST',
    `/security/deals/${assignment.dealId}/assignments/${assignment.id}/allocate-firearm`,
    { firearmId: firearm.id }
  )

  // 2. Firearm page reflects Out of Safe + permit
  const { firearm: fa } = (await api('GET', `/firearms/${firearm.id}`)) as {
    firearm: {
      status: string
      currentAllocation: {
        dealName: string | null
        contractorName: string | null
        contractorIdNumber: string | null
        contractorPsiraNumber: string | null
        startAt: string
        endAt: string
      } | null
    }
  }
  check('Firearm now Out of Safe (status=allocated)', fa.status === 'allocated', `status=${fa.status}`)
  const ca = fa.currentAllocation
  check('Current allocation present', !!ca)
  check('Permit shows the job', !!ca?.dealName, `job=${ca?.dealName}`)
  check('Permit shows the holder', !!ca?.contractorName, `holder=${ca?.contractorName}`)
  check('Permit shows person/ID number', !!ca?.contractorIdNumber, `id#=${ca?.contractorIdNumber}`)
  check('Permit shows PSIRA number', !!ca?.contractorPsiraNumber, `psira=${ca?.contractorPsiraNumber}`)
  check(
    'Permit validity matches the job window',
    ca?.startAt === assignment.startAt.toISOString() && ca?.endAt === assignment.endAt.toISOString(),
    `${ca?.startAt}..${ca?.endAt}`
  )

  // 3. Deallocate → back in the safe
  await api('DELETE', `/security/deals/${assignment.dealId}/assignments/${assignment.id}/allocate-firearm`)
  const { firearm: fa2 } = (await api('GET', `/firearms/${firearm.id}`)) as {
    firearm: { status: string; currentAllocation: unknown }
  }
  check('Firearm back In Safe after return (status=in_stock)', fa2.status === 'in_stock', `status=${fa2.status}`)
  check('No current allocation after return', fa2.currentAllocation === null)
  const histCount = await prisma.firearmAllocation.count({
    where: { firearmId: firearm.id, returnedAt: { not: null } },
  })
  check('Returned allocation kept in history', histCount > 0, `history=${histCount}`)

  // 4. Allocate a (different) firearm to a (different) free assignment so the demo
  //    has a populated "Out of Safe" firearm with a live permit to show.
  const demoFirearm = firearms[1] ?? firearm
  const demoAssignment = assignments[1] ?? assignment
  let demoOk = false
  if (demoAssignment.id !== assignment.id) {
    await api(
      'POST',
      `/security/deals/${demoAssignment.dealId}/assignments/${demoAssignment.id}/allocate-firearm`,
      { firearmId: demoFirearm.id }
    )
    const { firearm: fa3 } = (await api('GET', `/firearms/${demoFirearm.id}`)) as { firearm: { status: string } }
    demoOk = fa3.status === 'allocated'
  }
  check('Allocated a firearm for the demo (Out of Safe)', demoOk, `${demoFirearm.make} ${demoFirearm.model} #${demoFirearm.serialNumber}`)

  console.log('\n========== FIREARM ALLOCATION RESULTS ==========')
  results.forEach((r) => console.log(r))
  const failed = results.filter((r) => r.startsWith('❌')).length
  console.log(`\n${failed === 0 ? 'ALL PASSED' : `${failed} FAILED`}`)
  console.log(`\nDemo firearm left Out of Safe: ${firearm.make} ${firearm.model} #${firearm.serialNumber} (/firearms/${firearm.id})`)
}

main()
  .catch((e) => {
    console.error('TEST ERROR:', e)
    process.exitCode = 1
  })
  .finally(() => process.exit(process.exitCode ?? 0))
