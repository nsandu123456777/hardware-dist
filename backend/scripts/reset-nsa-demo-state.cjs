/**
 * Reset NSA demo state — wipes the time-sensitive seeded data so the next
 * seed run re-anchors dates to today.
 *
 *   Run: node scripts/reset-nsa-demo-state.cjs [--yes]
 *
 * What gets wiped (NSA tenant only):
 *   - All ContractorAssignment rows
 *   - All seeded Deals (matched by name prefix list — preserves any deals
 *     created interactively during the demo via the Quote Request flow)
 *   - All SecurityQuoteRequest rows
 *   - The seeded Quote row(s) tied to seeded Deals (cascades via FK)
 *   - The seeded inbox Conversations + Messages
 *
 * What is preserved:
 *   - Tenant, Branch, Pipeline + Stages
 *   - Contractors (Contact + ContractorProfile pairs)
 *   - Client contacts created by the seed (used by deals)
 *   - The Owner user
 *
 * After reset, run the seeds in order:
 *   node scripts/provision-nsa-tenant.cjs       (no-op if already done)
 *   node scripts/seed-nsa-contractors.cjs       (no-op if already done)
 *   node scripts/seed-nsa-jobs.cjs              (re-inserts everything)
 *   npx tsx scripts/seed-nsa-quote-requests.ts  (re-inserts everything)
 */

const { Pool } = require('pg')
require('dotenv').config()

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const TENANT_SLUG = 'nsa-security'
const SEEDED_DEAL_NAMES = [
  'TechCorp Annual Conference Security',
  'Sandton Mall Loss Prevention',
  'Hilton Sandton VIP Stay',
  'Mining Site Audit Escort',
  'Pretoria Embassy Cover',
  'Joburg Stadium — Saturday Concert',
  'ABSA Tower Q3 Reception',
  "Magistrate's Court — Court Day Cover",
]

async function main() {
  const args = process.argv.slice(2)
  if (!args.includes('--yes')) {
    console.log('This will DELETE seeded demo data for tenant', TENANT_SLUG)
    console.log('Preserved: tenant, branch, pipeline, contractors, client contacts')
    console.log('Wiped: assignments, seeded deals, quote requests, seeded conversations + quotes')
    console.log('\nRe-run with --yes to proceed.')
    process.exit(0)
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const t = await client.query(`SELECT id FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (t.rows.length === 0) throw new Error(`Tenant ${TENANT_SLUG} not found`)
    const tenantId = t.rows[0].id

    // 1. Assignments — straightforward tenant scope.
    const ca = await client.query(
      `DELETE FROM contractor_assignments WHERE tenant_id = $1`,
      [tenantId]
    )
    console.log(`  assignments deleted: ${ca.rowCount}`)

    // 2. Quote requests + seeded conversations.
    const sqr = await client.query(
      `DELETE FROM security_quote_requests WHERE tenant_id = $1`,
      [tenantId]
    )
    console.log(`  quote requests deleted: ${sqr.rowCount}`)
    // Conversations seeded for QRs have external_conversation_id starting with 'seed-'
    const conv = await client.query(
      `DELETE FROM conversations WHERE tenant_id = $1 AND external_conversation_id LIKE 'seed-%'`,
      [tenantId]
    )
    console.log(`  seeded conversations deleted: ${conv.rowCount}`)

    // 3. Quote line items + quotes for seeded deals (cascades from deals
    //    is set up for deal_contacts but not quote line items).
    const qli = await client.query(
      `DELETE FROM quote_line_items WHERE quote_id IN (
        SELECT q.id FROM quotes q
        JOIN deals d ON d.id = q.deal_id
        WHERE q.tenant_id = $1 AND d.name = ANY($2::text[])
      )`,
      [tenantId, SEEDED_DEAL_NAMES]
    )
    console.log(`  quote line items deleted: ${qli.rowCount}`)
    const q = await client.query(
      `DELETE FROM quotes
       WHERE tenant_id = $1 AND deal_id IN (
         SELECT id FROM deals WHERE tenant_id = $1 AND name = ANY($2::text[])
       )`,
      [tenantId, SEEDED_DEAL_NAMES]
    )
    console.log(`  quotes deleted: ${q.rowCount}`)

    // 4. Deal contacts + seeded deals.
    const dc = await client.query(
      `DELETE FROM deal_contacts WHERE deal_id IN (
         SELECT id FROM deals WHERE tenant_id = $1 AND name = ANY($2::text[])
       )`,
      [tenantId, SEEDED_DEAL_NAMES]
    )
    console.log(`  deal_contacts deleted: ${dc.rowCount}`)
    const d = await client.query(
      `DELETE FROM deals WHERE tenant_id = $1 AND name = ANY($2::text[])`,
      [tenantId, SEEDED_DEAL_NAMES]
    )
    console.log(`  deals deleted: ${d.rowCount}`)

    await client.query('COMMIT')
    console.log('\n✓ Reset complete. Now re-run the seeds:')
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
  console.error('Reset failed:', err)
  process.exit(1)
})
