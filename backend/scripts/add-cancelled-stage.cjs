/**
 * One-off: add the Cancelled stage to the NSA tenant's Security Operations
 * pipeline if it isn't already there.
 *
 * Phase 8.2 added Cancelled to SECURITY_TRANSITIONS in DealStageService and to
 * the provisioning script's STAGES list, but the live NSA tenant was provisioned
 * before that change and only has the original 6 stages. This script closes the
 * gap idempotently — it does a SELECT → INSERT, so re-running is a no-op once
 * the row exists.
 *
 * Safe by design: additive only. Never updates existing stages, never touches
 * deal.stageId, never drops or re-orders anything. If the pipeline shape ever
 * needs a destructive migration, write a different script — not this one.
 *
 * Run: node scripts/add-cancelled-stage.cjs
 */

const { Pool } = require('pg')
require('dotenv').config()

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const TENANT_SLUG = 'nsa-security'
const PIPELINE_NAME = 'Security Operations'
const STAGE = {
  name: 'Cancelled',
  order: 7,
  probability: 0,
  color: '#9ca3af',
  isLost: true,
}

async function main() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const tenant = await client.query(`SELECT id FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (tenant.rows.length === 0) {
      throw new Error(`Tenant not found: ${TENANT_SLUG}`)
    }
    const tenantId = tenant.rows[0].id

    const pipeline = await client.query(
      `SELECT id FROM pipelines WHERE tenant_id = $1 AND name = $2 LIMIT 1`,
      [tenantId, PIPELINE_NAME]
    )
    if (pipeline.rows.length === 0) {
      throw new Error(`Pipeline not found for tenant ${TENANT_SLUG}: ${PIPELINE_NAME}`)
    }
    const pipelineId = pipeline.rows[0].id

    const existing = await client.query(
      `SELECT id, "order", is_lost FROM pipeline_stages WHERE pipeline_id = $1 AND name = $2 LIMIT 1`,
      [pipelineId, STAGE.name]
    )

    if (existing.rows.length > 0) {
      const row = existing.rows[0]
      console.log(`Cancelled stage already exists (id=${row.id}, order=${row.order}, is_lost=${row.is_lost}). No-op.`)
    } else {
      await client.query(
        `INSERT INTO pipeline_stages (id, pipeline_id, name, "order", probability, color, is_won, is_lost, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, false, $6, NOW(), NOW())`,
        [pipelineId, STAGE.name, STAGE.order, STAGE.probability, STAGE.color, STAGE.isLost]
      )
      console.log(`Cancelled stage inserted into pipeline ${pipelineId} at order ${STAGE.order}.`)
    }

    // Show the final stage list for verification.
    const all = await client.query(
      `SELECT name, "order", is_won, is_lost FROM pipeline_stages WHERE pipeline_id = $1 ORDER BY "order"`,
      [pipelineId]
    )
    console.log('\nFinal pipeline stages:')
    for (const s of all.rows) {
      const flags = [s.is_won ? 'WON' : '', s.is_lost ? 'LOST' : ''].filter(Boolean).join(',')
      console.log(`  ${s.order}. ${s.name}${flags ? ` (${flags})` : ''}`)
    }

    await client.query('COMMIT')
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
