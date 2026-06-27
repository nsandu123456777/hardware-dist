/**
 * One-off: retroactively flag the engineered Phase 5 seed overlap (Thabo
 * Mokoena's two overlapping CPO assignments) as Phase 8.1 overrides.
 *
 * Why: the original seed predates Phase 8.1's isOverride column, so the
 * demo's deliberate double-booking was stored with isOverride=false. After
 * Phase 8.4 the calendar treats non-override overlaps as "unexpected"
 * (amber dashed outline). For the demo this should read as a deliberate
 * call (red ring + reason in tooltip), so we mark those two rows.
 *
 * Idempotent: matches on (contractor name = Thabo Mokoena, role =
 * close_protection, status not in cancelled/completed, isOverride=false)
 * within the NSA tenant. Re-running once they're already set is a no-op.
 *
 * Run: node scripts/mark-engineered-overlap-as-override.cjs
 */

const { Pool } = require('pg')
require('dotenv').config()

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const TENANT_SLUG = 'nsa-security'
const CONTRACTOR_FIRST_NAME = 'Thabo'
const CONTRACTOR_LAST_NAME = 'Mokoena'
const ROLE = 'close_protection'
const REASON = 'Demo data — engineered double-booking to showcase calendar conflict signal'

async function main() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const tenant = await client.query(`SELECT id FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (tenant.rows.length === 0) throw new Error(`Tenant not found: ${TENANT_SLUG}`)
    const tenantId = tenant.rows[0].id

    const contractor = await client.query(
      `SELECT id FROM contacts
       WHERE tenant_id = $1 AND first_name = $2 AND last_name = $3 AND contact_type = 'contractor'
       LIMIT 1`,
      [tenantId, CONTRACTOR_FIRST_NAME, CONTRACTOR_LAST_NAME]
    )
    if (contractor.rows.length === 0) {
      throw new Error(`Contractor not found: ${CONTRACTOR_FIRST_NAME} ${CONTRACTOR_LAST_NAME}`)
    }
    const contactId = contractor.rows[0].id

    const candidates = await client.query(
      `SELECT ca.id, d.name AS deal_name, ca.start_at, ca.end_at, ca.status, ca.is_override
       FROM contractor_assignments ca
       JOIN deals d ON d.id = ca.deal_id
       WHERE ca.tenant_id = $1
         AND ca.contractor_id = $2
         AND ca.role = $3::"ContractorRole"
         AND ca.status NOT IN ('cancelled','completed')
       ORDER BY ca.start_at`,
      [tenantId, contactId, ROLE]
    )

    if (candidates.rows.length < 2) {
      console.log(
        `Skipping — found ${candidates.rows.length} active ${ROLE} assignment(s) for ${CONTRACTOR_FIRST_NAME} ${CONTRACTOR_LAST_NAME}; need at least 2 to identify an overlap.`
      )
      await client.query('COMMIT')
      return
    }

    // Detect overlapping pairs (only flag rows that actually overlap with
    // another active row, not unrelated standalone assignments).
    const overlapping = new Set()
    for (let i = 0; i < candidates.rows.length; i++) {
      for (let j = i + 1; j < candidates.rows.length; j++) {
        const a = candidates.rows[i]
        const b = candidates.rows[j]
        if (a.start_at < b.end_at && b.start_at < a.end_at) {
          overlapping.add(a.id)
          overlapping.add(b.id)
        }
      }
    }

    if (overlapping.size === 0) {
      console.log(`No overlapping ${ROLE} pair found for ${CONTRACTOR_FIRST_NAME} ${CONTRACTOR_LAST_NAME}. No-op.`)
      await client.query('COMMIT')
      return
    }

    let updated = 0
    for (const id of overlapping) {
      const row = candidates.rows.find((r) => r.id === id)
      if (row.is_override) {
        console.log(`  - ${id} (${row.deal_name}): already isOverride=true, skip`)
        continue
      }
      await client.query(
        `UPDATE contractor_assignments
         SET is_override = true,
             override_reason = $2,
             updated_at = NOW()
         WHERE id = $1`,
        [id, REASON]
      )
      console.log(`  ✓ ${id} (${row.deal_name}): isOverride=true, reason set`)
      updated += 1
    }

    await client.query('COMMIT')
    console.log(`\nDone. ${updated} assignment(s) flagged as override.`)
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Failed:', err)
  process.exit(1)
})
