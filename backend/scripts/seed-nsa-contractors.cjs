/**
 * Seed NSA Contractors — idempotent.
 *
 * Inserts ~20 dummy security contractors (Contact + ContractorProfile pair
 * per row) for the NSA tenant, all assigned to the NSA Johannesburg HQ
 * branch.
 *
 * Mix:
 *   4 × PSIRA Grade A (close protection specialists)
 *   6 × Grade B (tactical / armed escort)
 *   6 × Grade C (armed guards)
 *   4 × Grade D (unarmed / static guards)
 * Roughly 70% firearm competent, 60% first aid, 40% defensive driving.
 * 3 contractors are inactive (off roster) to demo the filter.
 *
 * Skips inserts where a Contact with the same (tenantId, email) already
 * exists. Safe to re-run.
 *
 *   Run: node scripts/seed-nsa-contractors.cjs
 */

const { Pool } = require('pg')
require('dotenv').config()

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const TENANT_SLUG = 'nsa-security'
const BRANCH_CODE = 'JHB-HQ'
const EMAIL_DOMAIN = 'nsa-contractors.local'

// firearm / firstAid / driving columns are booleans.
// active=false marks an off-roster contractor.
// notes are realistic but kept short.
const CONTRACTORS = [
  // --- Grade A (4) — close protection specialists, top tier ---
  { firstName: 'Thabo', lastName: 'Mokoena', psiraGrade: 'A', firearm: true, firstAid: true, driving: true, active: true, notes: 'Lead CPO. Diplomatic protection certified.' },
  { firstName: 'Anna', lastName: 'van der Merwe', psiraGrade: 'A', firearm: true, firstAid: true, driving: true, active: true, notes: null },
  { firstName: 'Sipho', lastName: 'Dlamini', psiraGrade: 'A', firearm: true, firstAid: true, driving: true, active: true, notes: 'Currently on extended assignment in Cape Town.' },
  { firstName: 'Lerato', lastName: 'Mahlangu', psiraGrade: 'A', firearm: true, firstAid: true, driving: false, active: true, notes: null },

  // --- Grade B (6) — tactical / armed escort ---
  { firstName: 'Pieter', lastName: 'Botha', psiraGrade: 'B', firearm: true, firstAid: true, driving: true, active: true, notes: null },
  { firstName: 'Mandla', lastName: 'Khumalo', psiraGrade: 'B', firearm: true, firstAid: true, driving: true, active: true, notes: 'Prefers night shifts.' },
  { firstName: 'Bongani', lastName: 'Zulu', psiraGrade: 'B', firearm: true, firstAid: false, driving: true, active: true, notes: null },
  { firstName: 'Johan', lastName: 'du Toit', psiraGrade: 'B', firearm: true, firstAid: true, driving: false, active: true, notes: null },
  { firstName: 'Karabo', lastName: 'Sithole', psiraGrade: 'B', firearm: true, firstAid: false, driving: true, active: false, notes: 'On medical leave through end of June.' },
  { firstName: 'Hendrik', lastName: 'Nel', psiraGrade: 'B', firearm: true, firstAid: true, driving: false, active: true, notes: null },

  // --- Grade C (6) — armed guards ---
  { firstName: 'Nomvula', lastName: 'Ndlovu', psiraGrade: 'C', firearm: true, firstAid: true, driving: false, active: true, notes: null },
  { firstName: 'Tshepo', lastName: 'Mthembu', psiraGrade: 'C', firearm: true, firstAid: false, driving: false, active: true, notes: null },
  { firstName: 'Reinette', lastName: 'Kruger', psiraGrade: 'C', firearm: true, firstAid: false, driving: false, active: true, notes: null },
  { firstName: 'Sibusiso', lastName: 'Maseko', psiraGrade: 'C', firearm: false, firstAid: true, driving: false, active: true, notes: 'Firearm renewal pending — armed posts paused.' },
  { firstName: 'Andries', lastName: 'Pretorius', psiraGrade: 'C', firearm: true, firstAid: true, driving: false, active: false, notes: 'On unpaid leave.' },
  { firstName: 'Naledi', lastName: 'Mokwena', psiraGrade: 'C', firearm: true, firstAid: false, driving: true, active: true, notes: null },

  // --- Grade D (4) — unarmed / static guards ---
  { firstName: 'Refilwe', lastName: 'Ngcobo', psiraGrade: 'D', firearm: false, firstAid: true, driving: false, active: true, notes: null },
  { firstName: 'Jacques', lastName: 'Steyn', psiraGrade: 'D', firearm: false, firstAid: false, driving: true, active: true, notes: null },
  { firstName: 'Zinhle', lastName: 'Ngubane', psiraGrade: 'D', firearm: false, firstAid: false, driving: false, active: false, notes: 'Off roster pending re-screening.' },
  { firstName: 'Kagiso', lastName: 'Tau', psiraGrade: 'D', firearm: false, firstAid: true, driving: false, active: true, notes: null },
]

function slugifyEmail(firstName, lastName) {
  const norm = (s) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
  return `${norm(firstName)}.${norm(lastName)}@${EMAIL_DOMAIN}`
}

// Quasi-random but deterministic SA mobile phone numbers so re-running gives
// the same data. Format: +27 8x xxx xxxx
function phoneFor(index) {
  const seed = 1000000 + index * 91337
  const a = String(seed % 100).padStart(2, '0')
  const b = String((seed / 100) | 0).slice(-3).padStart(3, '0')
  const c = String((seed / 10000) | 0).slice(-4).padStart(4, '0')
  return `+27 8${(index % 4) + 1} ${a}${b.slice(0, 1)} ${c}`.replace(/\s+/g, ' ')
}

function psiraNumber(index) {
  return `PSI-${(200000 + index * 7919) % 1000000}`
}

async function main() {
  const client = await pool.connect()
  let inserted = 0
  let skipped = 0
  try {
    await client.query('BEGIN')

    // Resolve tenant + branch + owner
    const tenantRes = await client.query(`SELECT id FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (tenantRes.rows.length === 0) {
      throw new Error(`Tenant ${TENANT_SLUG} not found. Run seed-bootstrap.cjs + provision-nsa-tenant.cjs first.`)
    }
    const tenantId = tenantRes.rows[0].id

    const branchRes = await client.query(
      `SELECT id FROM branches WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL LIMIT 1`,
      [tenantId, BRANCH_CODE]
    )
    if (branchRes.rows.length === 0) {
      throw new Error(`Branch ${BRANCH_CODE} not found. Run provision-nsa-tenant.cjs first.`)
    }
    const branchId = branchRes.rows[0].id

    const ownerRes = await client.query(
      `SELECT u.id FROM users u
       JOIN tenant_users tu ON tu.user_id = u.id
       WHERE tu.tenant_id = $1 AND tu.is_owner = true
       ORDER BY tu.created_at ASC LIMIT 1`,
      [tenantId]
    )
    if (ownerRes.rows.length === 0) throw new Error('No owner user found for tenant.')
    const ownerId = ownerRes.rows[0].id

    console.log(`tenant=${tenantId} branch=${branchId} owner=${ownerId}`)

    for (let i = 0; i < CONTRACTORS.length; i++) {
      const c = CONTRACTORS[i]
      const email = slugifyEmail(c.firstName, c.lastName)

      // Idempotency check: same (tenantId, email)
      const existing = await client.query(
        `SELECT id FROM contacts WHERE tenant_id = $1 AND email = $2 AND deleted_at IS NULL LIMIT 1`,
        [tenantId, email]
      )
      if (existing.rows.length > 0) {
        skipped++
        continue
      }

      // Insert Contact
      const contactRes = await client.query(
        `INSERT INTO contacts
         (id, tenant_id, first_name, last_name, email, mobile, primary_branch_id, contact_type,
          lifecycle_stage, owner_id, created_by, custom_fields, tags, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'contractor',
                 'lead', $7, $7, '{}'::jsonb, '{}', NOW(), NOW())
         RETURNING id`,
        [tenantId, c.firstName, c.lastName, email, phoneFor(i), branchId, ownerId]
      )
      const contactId = contactRes.rows[0].id

      // Insert ContractorProfile
      await client.query(
        `INSERT INTO contractor_profiles
         (id, tenant_id, contact_id, psira_grade, psira_number, firearm_competent,
          first_aid_certified, defensive_driving, documents, notes, active,
          created_by, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3::"PsiraGrade", $4, $5, $6, $7, '[]'::jsonb, $8, $9, $10, NOW(), NOW())`,
        [
          tenantId,
          contactId,
          c.psiraGrade,
          psiraNumber(i),
          c.firearm,
          c.firstAid,
          c.driving,
          c.notes,
          c.active,
          ownerId,
        ]
      )
      inserted++
    }

    await client.query('COMMIT')
    console.log(`\n✓ Done. inserted=${inserted} skipped=${skipped} total=${CONTRACTORS.length}`)
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
