/* Allocate ONE in-stock firearm to ONE free armed assignment via the API, so the
 * demo's firearms registry has a populated "Out of Safe" example with a live permit.
 * Idempotent-ish: no-op if no free assignment / in-stock firearm is available.
 * Run: node --import tsx --env-file=.env scripts/seed-firearm-allocation.ts
 */
import { getPrisma } from '../src/config/database.js'

const BASE = 'http://localhost:4002/v1'
const prisma = getPrisma()

async function main() {
  const login = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'joseph@zorah.ai', password: 'Dealer2026!Access' }),
  }).then((r) => r.json() as Promise<{ data: { accessToken: string } }>)
  const token = login.data.accessToken

  const tenant = (await prisma.tenant.findFirst({ where: { slug: 'nsa-security' }, select: { id: true } }))!
  const firearm = await prisma.firearm.findFirst({
    where: { tenantId: tenant.id, status: 'in_stock' },
    select: { id: true, make: true, model: true, serialNumber: true },
  })
  const assignment = await prisma.contractorAssignment.findFirst({
    where: {
      tenantId: tenant.id,
      role: { in: ['armed_guard', 'close_protection', 'tactical'] },
      firearmAllocation: { is: null },
    },
    select: { id: true, dealId: true },
  })
  if (!firearm || !assignment) {
    console.log('No free firearm/assignment — nothing to allocate.')
    return
  }

  const res = await fetch(
    `${BASE}/security/deals/${assignment.dealId}/assignments/${assignment.id}/allocate-firearm`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Tenant-Slug': 'nsa-security',
      },
      body: JSON.stringify({ firearmId: firearm.id }),
    }
  )
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string }
    throw new Error(`allocate failed ${res.status}: ${j.message}`)
  }
  console.log(`✓ Allocated ${firearm.make} ${firearm.model} #${firearm.serialNumber} → /firearms/${firearm.id}`)
}

main().catch((e) => { console.error(e); process.exitCode = 1 }).finally(() => process.exit(process.exitCode ?? 0))
