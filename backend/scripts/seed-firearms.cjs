/*
 * Seed the NSA firearm registry (R.12). Idempotent: clears existing firearm
 * data for the NSA tenant, then inserts 6 firearms with mixed status + licence
 * expiries and allocates 2 of them to existing armed assignments whose
 * contractors are firearm-competent.
 *
 * Usage:  node scripts/seed-firearms.cjs
 */
const { Client } = require('pg')

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/zorah'
const TENANT_SLUG = 'nsa-security'

const DAY = 24 * 60 * 60 * 1000

async function main() {
  const db = new Client({ connectionString: DATABASE_URL })
  await db.connect()
  try {
    const tenant = (await db.query('select id from tenants where slug=$1', [TENANT_SLUG])).rows[0]
    if (!tenant) throw new Error(`Tenant ${TENANT_SLUG} not found`)
    const tenantId = tenant.id

    const owner = (
      await db.query(
        `select u.id from users u join tenant_users tu on tu.user_id=u.id
         where tu.tenant_id=$1 order by tu.created_at asc limit 1`,
        [tenantId]
      )
    ).rows[0]
    if (!owner) throw new Error('No tenant user found to own firearms')
    const createdBy = owner.id

    // Clear existing firearm data for a clean re-seed
    await db.query('delete from firearm_service_events where tenant_id=$1', [tenantId])
    await db.query('delete from firearm_allocations where tenant_id=$1', [tenantId])
    await db.query('delete from firearms where tenant_id=$1', [tenantId])

    const now = Date.now()
    const iso = (ms) => new Date(now + ms).toISOString()
    // 6 firearms: 2 healthy in_stock, 1 expiring in 45d (amber), 1 in_service,
    // 2 in_stock that we will allocate below (→ status becomes allocated).
    const specs = [
      { make: 'Glock', model: '17 Gen5', calibre: '9mm Parabellum', days: 420, status: 'in_stock', loc: 'Armoury A — Rack 1' },
      { make: 'CZ', model: 'P-09', calibre: '9mm Parabellum', days: 310, status: 'in_stock', loc: 'Armoury A — Rack 2' },
      { make: 'Vektor', model: 'SP1', calibre: '9mm Parabellum', days: 200, status: 'in_stock', loc: 'Armoury A — Rack 3', allocate: true },
      { make: 'Beretta', model: '92FS', calibre: '9mm Parabellum', days: 150, status: 'in_stock', loc: 'Armoury A — Rack 4', allocate: true },
      { make: 'Mossberg', model: '500', calibre: '12 Gauge', days: 45, status: 'in_stock', loc: 'Armoury B — Long arms' },
      { make: 'Remington', model: '870', calibre: '12 Gauge', days: 600, status: 'in_service', loc: 'Gunsmith — out for service' },
    ]

    const ids = []
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i]
      const serial = `NSA-FA-${String(i + 1).padStart(3, '0')}`
      const row = (
        await db.query(
          `insert into firearms
             (id, tenant_id, make, model, serial_number, calibre, licence_number, licence_holder,
              licence_expiry_at, status, storage_location, notes, created_by, created_at, updated_at)
           values (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now(), now())
           returning id`,
          [
            tenantId, s.make, s.model, serial, s.calibre,
            `LIC-${10000 + i}`, 'NSA Security Consultants',
            iso(s.days * DAY), s.status, s.loc, null, createdBy,
          ]
        )
      ).rows[0]
      ids.push({ id: row.id, allocate: !!s.allocate })
    }

    // Allocate 2 firearms to existing armed assignments with competent contractors.
    const armed = (
      await db.query(
        `select ca.id, ca.deal_id, ca.contractor_id, ca.start_at, ca.end_at
         from contractor_assignments ca
         join contractor_profiles cp on cp.contact_id = ca.contractor_id
         where ca.tenant_id=$1 and cp.firearm_competent=true
           and ca.role in ('armed_guard','close_protection','tactical')
         order by ca.start_at asc limit 2`,
        [tenantId]
      )
    ).rows

    const toAllocate = ids.filter((x) => x.allocate)
    let allocated = 0
    for (let i = 0; i < Math.min(toAllocate.length, armed.length); i++) {
      const fa = toAllocate[i]
      const a = armed[i]
      await db.query(
        `insert into firearm_allocations
           (id, tenant_id, firearm_id, contractor_assignment_id, deal_id, contractor_id,
            start_at, end_at, is_override, override_reason, returned_at, created_by, created_at, updated_at)
         values (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,false,null,null,$8, now(), now())`,
        [tenantId, fa.id, a.id, a.deal_id, a.contractor_id, a.start_at, a.end_at, createdBy]
      )
      await db.query(`update firearms set status='allocated' where id=$1`, [fa.id])
      allocated++
    }

    const counts = (
      await db.query(`select status, count(*) from firearms where tenant_id=$1 group by status order by status`, [tenantId])
    ).rows
    console.log('Seeded firearms by status:', counts.map((r) => `${r.status}=${r.count}`).join(', '))
    console.log(`Allocations created: ${allocated}`)
  } finally {
    await db.end()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
