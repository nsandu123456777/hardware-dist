/**
 * Clean the NSA demo board to a presentable state.
 *
 *   Run: node scripts/clean-nsa-board.cjs [--yes]
 *
 * Unlike reset-nsa-demo-state.cjs (which only removes deals matching a fixed
 * seed-name list and PRESERVES interactively-created cards), this archives the
 * ENTIRE Security Operations board so junk/duplicate/orphan cards from manual
 * testing disappear. Then re-run the seeds to repopulate a curated set.
 *
 * Strategy (FK-safe, re-runnable):
 *   - HARD delete operational rows: firearm allocations, contractor assignments,
 *     ALL security quote requests, seeded inbox conversations.
 *   - SOFT delete (deleted_at = now) every Security Operations deal + its quotes.
 *     Soft delete avoids the activities/quotes FK restrictions that block a hard
 *     delete, and the seeds' existence checks filter `deleted_at IS NULL`, so the
 *     next seed run cleanly recreates the curated jobs.
 *
 * What is preserved: tenant, branch, pipeline + stages, contractors, firearms,
 * client contacts, the owner user, and invoices (kept for the billing history).
 *
 * After cleaning, repopulate:
 *   node scripts/seed-nsa-jobs.cjs
 *   npx tsx scripts/seed-nsa-quote-requests.ts
 */

const { Pool } = require('pg')
require('dotenv').config()

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const TENANT_SLUG = 'nsa-security'
const PIPELINE_NAME = 'Security Operations'

async function main() {
  if (!process.argv.slice(2).includes('--yes')) {
    console.log(`This ARCHIVES the entire ${PIPELINE_NAME} board for tenant ${TENANT_SLUG}.`)
    console.log('Hard-deleted: firearm allocations, assignments, quote requests, seeded conversations.')
    console.log('Soft-deleted: all Security Operations deals + their quotes.')
    console.log('Preserved: tenant, pipeline, contractors, firearms, contacts, invoices.')
    console.log('\nRe-run with --yes to proceed, then run the seeds.')
    process.exit(0)
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const t = await client.query(`SELECT id FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (t.rows.length === 0) throw new Error(`Tenant ${TENANT_SLUG} not found`)
    const tenantId = t.rows[0].id

    const p = await client.query(
      `SELECT id FROM pipelines WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL LIMIT 1`,
      [tenantId, PIPELINE_NAME]
    )
    if (p.rows.length === 0) throw new Error(`${PIPELINE_NAME} pipeline not found`)
    const pipelineId = p.rows[0].id

    const fa = await client.query(`DELETE FROM firearm_allocations WHERE tenant_id = $1`, [tenantId])
    console.log(`  firearm allocations deleted: ${fa.rowCount}`)

    // Recompute firearm status: with allocations gone, anything 'allocated' goes
    // back into the safe. Manual states (in_service / decommissioned) are kept.
    const fs = await client.query(
      `UPDATE firearms SET status = 'in_stock', updated_at = NOW()
       WHERE tenant_id = $1 AND status = 'allocated'`,
      [tenantId]
    )
    console.log(`  firearms returned to safe: ${fs.rowCount}`)

    const ca = await client.query(`DELETE FROM contractor_assignments WHERE tenant_id = $1`, [tenantId])
    console.log(`  assignments deleted: ${ca.rowCount}`)

    const sqr = await client.query(`DELETE FROM security_quote_requests WHERE tenant_id = $1`, [tenantId])
    console.log(`  quote requests deleted: ${sqr.rowCount}`)

    const conv = await client.query(
      `DELETE FROM conversations WHERE tenant_id = $1 AND external_conversation_id LIKE 'seed-%'`,
      [tenantId]
    )
    console.log(`  seeded conversations deleted: ${conv.rowCount}`)

    const q = await client.query(
      `UPDATE quotes SET deleted_at = NOW()
       WHERE tenant_id = $1 AND deleted_at IS NULL
         AND deal_id IN (SELECT id FROM deals WHERE tenant_id = $1 AND pipeline_id = $2)`,
      [tenantId, pipelineId]
    )
    console.log(`  quotes archived: ${q.rowCount}`)

    const d = await client.query(
      `UPDATE deals SET deleted_at = NOW()
       WHERE tenant_id = $1 AND pipeline_id = $2 AND deleted_at IS NULL`,
      [tenantId, pipelineId]
    )
    console.log(`  deals archived: ${d.rowCount}`)

    await client.query('COMMIT')
    console.log('\n✓ Board cleaned. Now repopulate:')
    console.log('  node scripts/seed-nsa-jobs.cjs')
    console.log('  npx tsx scripts/seed-nsa-quote-requests.ts')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Clean failed:', err)
  process.exit(1)
})
