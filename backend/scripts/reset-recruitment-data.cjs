/**
 * Reset recruitment demo state — wipes everything seed-recruitment-data.ts
 * created so the seed can run cleanly again.
 *
 *   Run: node scripts/reset-recruitment-data.cjs --yes
 *   Or:  npm run reset:recruitment -- --yes
 *
 * What gets wiped (NSA tenant only):
 *   - All RecruitmentEmail rows
 *   - All AssessmentGroupMember rows
 *   - All AssessmentGroup rows
 *   - All RecruitmentStatusHistory rows for seeded candidates
 *   - All ContractorProfile rows promoted from seeded candidates
 *   - All RecruitmentCandidate rows seeded by R.7 (matched on email
 *     ending @example.co.za — the deterministic seed domain)
 *   - All Contact rows created during promotion (matched on email
 *     ending @example.co.za AND contactType='contractor')
 *   - The seeded inbox Conversations (external_conversation_id LIKE the
 *     seed marker) and their Messages
 *   - The seeded EmailConnection (the recruitment intake address)
 *
 * What is preserved:
 *   - Tenant, branch, pipeline, recruitment checklist, shooting ranges
 *     (those are provisioning, not seed). lastAssignedAt is reset to NULL.
 *   - Manually-created candidates (any with emails outside @example.co.za)
 *
 * Reads tenant from slug 'nsa-security'.
 */

const { Pool } = require('pg')
require('dotenv').config()

const TENANT_SLUG = 'nsa-security'
const SEED_MARKER = 'r7-recruitment-demo-v1'
const SEED_EMAIL_PATTERN = '%@example.co.za'

async function main() {
  const args = process.argv.slice(2)
  if (!args.includes('--yes')) {
    console.log('This will DELETE seeded recruitment demo data for tenant', TENANT_SLUG)
    console.log('Preserved: tenant, branch, pipeline, checklist, shooting ranges (lastAssignedAt cleared)')
    console.log('Wiped: seeded candidates, conversations, groups, promotions, email connection')
    console.log('\nRe-run with --yes to proceed.')
    process.exit(0)
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const t = await client.query(`SELECT id FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (t.rows.length === 0) throw new Error(`Tenant ${TENANT_SLUG} not found`)
    const tenantId = t.rows[0].id

    // Recruitment emails — direct FK to candidate. Wipe wholesale first
    // since the seed creates a lot of them via the state machine.
    const re = await client.query(
      `DELETE FROM recruitment_emails WHERE tenant_id = $1`,
      [tenantId]
    )
    console.log(`  recruitment_emails deleted: ${re.rowCount}`)

    // AssessmentGroupMember has a candidate FK with ON DELETE CASCADE so
    // it'll go automatically; same for status history. Drop members and
    // groups explicitly anyway because some groups may have been created
    // without seeded candidates (defensive).
    const agm = await client.query(
      `DELETE FROM assessment_group_members WHERE tenant_id = $1`,
      [tenantId]
    )
    console.log(`  assessment_group_members deleted: ${agm.rowCount}`)

    const ag = await client.query(
      `DELETE FROM assessment_groups WHERE tenant_id = $1`,
      [tenantId]
    )
    console.log(`  assessment_groups deleted: ${ag.rowCount}`)

    // RecruitmentStatusHistory — cascades from candidate delete, but
    // delete eagerly so seeded-only history clears even if some
    // candidates were already cleaned up.
    const rsh = await client.query(
      `DELETE FROM recruitment_status_history WHERE tenant_id = $1`,
      [tenantId]
    )
    console.log(`  recruitment_status_history deleted: ${rsh.rowCount}`)

    // ContractorProfile rows promoted from seeded candidates. We match by
    // following the contact → email pattern.
    const cp = await client.query(
      `DELETE FROM contractor_profiles
       WHERE tenant_id = $1
         AND contact_id IN (
           SELECT id FROM contacts WHERE tenant_id = $1 AND email LIKE $2
         )`,
      [tenantId, SEED_EMAIL_PATTERN]
    )
    console.log(`  contractor_profiles deleted: ${cp.rowCount}`)

    // RecruitmentCandidate rows — match on email pattern.
    const rc = await client.query(
      `DELETE FROM recruitment_candidates WHERE tenant_id = $1 AND email LIKE $2`,
      [tenantId, SEED_EMAIL_PATTERN]
    )
    console.log(`  recruitment_candidates deleted: ${rc.rowCount}`)

    // Contact rows created by promotion — match on email + contactType.
    const c = await client.query(
      `DELETE FROM contacts
       WHERE tenant_id = $1
         AND email LIKE $2
         AND contact_type = 'contractor'`,
      [tenantId, SEED_EMAIL_PATTERN]
    )
    console.log(`  contacts deleted: ${c.rowCount}`)

    // Messages from seeded conversations. R.11 added per-candidate master
    // threads (emailThreadId='recr:...') in addition to the legacy R.7
    // external_conversation_id-keyed inbox conversations.
    const m = await client.query(
      `DELETE FROM messages
       WHERE conversation_id IN (
         SELECT id FROM conversations
         WHERE tenant_id = $1
           AND (
             external_conversation_id LIKE $2
             OR email_thread_id LIKE 'recr:%'
           )
       )`,
      [tenantId, `${SEED_MARKER}-%`]
    )
    console.log(`  messages deleted: ${m.rowCount}`)

    // Seeded conversations — both legacy externalConversationId-keyed and
    // R.11 master-thread (emailThreadId-keyed).
    const conv = await client.query(
      `DELETE FROM conversations
       WHERE tenant_id = $1
         AND (
           external_conversation_id LIKE $2
           OR email_thread_id LIKE 'recr:%'
         )`,
      [tenantId, `${SEED_MARKER}-%`]
    )
    console.log(`  conversations deleted: ${conv.rowCount}`)

    // Seeded email connection (recruitment intake).
    const ec = await client.query(
      `DELETE FROM email_connections
       WHERE tenant_id = $1 AND email_address = 'recruit@nsa-security.co.za'`,
      [tenantId]
    )
    console.log(`  email_connections deleted: ${ec.rowCount}`)

    // Reset shooting range lastAssignedAt to null so round-robin clean.
    const sr = await client.query(
      `UPDATE shooting_ranges SET last_assigned_at = NULL WHERE tenant_id = $1`,
      [tenantId]
    )
    console.log(`  shooting_ranges.last_assigned_at cleared: ${sr.rowCount}`)

    await client.query('COMMIT')
    console.log('\n✓ Reset complete. Run `npm run seed:recruitment` to re-seed.')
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
