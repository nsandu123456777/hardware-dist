/**
 * NSA Tenant Provisioning Script
 *
 * Idempotently sets up NSA Security Consultants tenant for the demo:
 *   - Tenant settings: autoParseQuoteRequests, quoteIntakeEmail
 *   - Tenant settings: recruitment block (intakeEmail, autoParseRecruitment)
 *   - Branch: "NSA Johannesburg HQ" (code JHB-HQ)
 *   - Pipeline: "Security Operations" with 7 stages
 *     (Inquiry → Quoted → Confirmed → Staffed → In Progress → Completed, plus Cancelled off-ramp)
 *   - Sets the Security Operations pipeline as default for the tenant
 *   - RecruitmentChecklist (12 criteria) — Phase R.1
 *   - 3 default ShootingRange records — Phase R.1
 *
 * Does NOT touch automotive provisioning (which is gated on
 * featureFlags.automotive.enabled per the upstream guard).
 *
 * Re-runnable. Pre-req: scripts/seed-bootstrap.cjs has been run (creates
 * the tenant + joseph@zorah.ai user).
 *
 * Run: node scripts/provision-nsa-tenant.cjs
 */

const { Pool } = require('pg')

const TENANT_SLUG = 'nsa-security'
const BRANCH_NAME = 'NSA Johannesburg HQ'
const BRANCH_CODE = 'JHB-HQ'
const PIPELINE_NAME = 'Security Operations'
const PIPELINE_DESCRIPTION = 'Inquiry → Quote → Confirm → Staff → Run → Complete'

const STAGES = [
  { name: 'Inquiry', order: 1, probability: 10, color: '#6b7280' },
  { name: 'Quoted', order: 2, probability: 30, color: '#3b82f6' },
  { name: 'Confirmed', order: 3, probability: 60, color: '#8b5cf6' },
  { name: 'Staffed', order: 4, probability: 80, color: '#f59e0b' },
  { name: 'In Progress', order: 5, probability: 90, color: '#10b981' },
  { name: 'Completed', order: 6, probability: 100, color: '#059669', isWon: true },
  // Terminal off-ramp from any non-terminal stage; the kanban hides this column
  // by default and reveals it behind a "Show cancelled" toggle.
  { name: 'Cancelled', order: 7, probability: 0, color: '#9ca3af', isLost: true },
]

const DEFAULT_SETTINGS = {
  security: {
    autoParseQuoteRequests: false,
    quoteIntakeEmail: 'quotes@nsasa.co.za',
  },
  recruitment: {
    intakeEmail: 'recruit@nsa-security.co.za',
    // Default to off — demo operator can flip via tenant settings UI later.
    autoParseRecruitment: false,
    // R.10 demo-only behaviour. Production tenants leave this absent so the
    // setTimeout-based fake range reply never fires; NSA defaults on so the
    // demo can run end-to-end without manually pasting range replies.
    demoMode: {
      autoRangeResponse: true,
    },
  },
}

// Recruitment checklist criteria (Phase R.1). Mirrors the design doc — id is
// stable so seeded candidates can reference criterion by id without depending
// on order.
const RECRUITMENT_CHECKLIST_CRITERIA = [
  {
    id: 'training_facility_approved',
    key: 'training_facility_approved',
    label: 'Approved training facility',
    description: 'Training facility on NSA approved list',
    required: true,
  },
  {
    id: 'psira_grade_minimum_c',
    key: 'psira_grade_minimum_c',
    label: 'PSIRA grade C+',
    description: 'PSIRA grade C, B, or A',
    required: true,
  },
  {
    id: 'firearm_competency_valid',
    key: 'firearm_competency_valid',
    label: 'Firearm competency',
    description: 'Firearm competency certificate valid',
    required: true,
  },
  {
    id: 'first_aid_not_expired',
    key: 'first_aid_not_expired',
    label: 'First aid current',
    description: 'First aid certification current',
    required: true,
  },
  {
    id: 'medical_not_expired',
    key: 'medical_not_expired',
    label: 'Medical valid',
    description: 'Medical certificate valid',
    required: true,
  },
  {
    id: 'age_21_or_older',
    key: 'age_21_or_older',
    label: 'Age 21+',
    description: 'Age 21 or older',
    required: true,
  },
  {
    id: 'id_document_present',
    key: 'id_document_present',
    label: 'ID document',
    description: 'ID/passport copy present',
    required: true,
  },
  {
    id: 'references_minimum_2',
    key: 'references_minimum_2',
    label: 'References',
    description: 'At least 2 references',
    required: true,
  },
  {
    id: 'training_within_5_years',
    key: 'training_within_5_years',
    label: 'Recent training',
    description: 'Training completed within last 5 years',
    required: true,
  },
  {
    id: 'contact_details_present',
    key: 'contact_details_present',
    label: 'Contact details',
    description: 'Email and phone present',
    required: true,
  },
  {
    id: 'documents_minimum_2',
    key: 'documents_minimum_2',
    label: 'Documents packet',
    description: 'At least 2 documents in packet',
    required: true,
  },
  {
    id: 'not_in_do_not_use',
    key: 'not_in_do_not_use',
    label: 'Not on do-not-use list',
    description: 'Not previously rejected by NSA',
    required: true,
  },
]

// canonicalJson: stringify with keys sorted recursively so two semantically
// equal JSON values produce the same string regardless of property order.
// We need this because Postgres JSONB doesn't preserve key insertion order.
function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalJson).join(',') + ']'
  }
  const keys = Object.keys(value).sort()
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}'
}

const SHOOTING_RANGES = [
  {
    name: 'Brakpan Shooting Range',
    contactEmail: 'ranges@brakpan-shooting.co.za',
    capacity: 6,
  },
  {
    name: 'Magaliesberg Tactical Range',
    contactEmail: 'bookings@magaliesberg-tactical.co.za',
    capacity: 6,
  },
  {
    name: 'Vanderbijlpark Practical Shooting Club',
    contactEmail: 'info@vbpsc.co.za',
    capacity: 6,
  },
]

/**
 * Run NSA tenant provisioning against the given pg.Pool. Caller owns the
 * pool's lifecycle. Returns a small summary of what was created vs. skipped
 * so tests can assert on idempotency.
 */
async function provisionNsaTenant(pool) {
  const summary = {
    settingsChanged: false,
    branchCreated: false,
    pipelineCreated: false,
    stagesCreated: 0,
    checklistCreated: false,
    checklistUpdated: false,
    rangesCreated: 0,
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // 1. Tenant + owner user
    const tenantRes = await client.query(`SELECT id, settings FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (tenantRes.rows.length === 0) {
      throw new Error(`Tenant with slug "${TENANT_SLUG}" not found. Run seed-bootstrap.cjs first.`)
    }
    const tenantId = tenantRes.rows[0].id
    const existingSettings = tenantRes.rows[0].settings || {}
    console.log('tenant:', tenantId)

    const ownerRes = await client.query(
      `SELECT u.id FROM users u
       JOIN tenant_users tu ON tu.user_id = u.id
       WHERE tu.tenant_id = $1 AND tu.is_owner = true
       ORDER BY tu.created_at ASC
       LIMIT 1`,
      [tenantId]
    )
    if (ownerRes.rows.length === 0) {
      throw new Error('No owner user found for tenant. Run seed-bootstrap.cjs first.')
    }
    const ownerUserId = ownerRes.rows[0].id
    console.log('owner:', ownerUserId)

    // 2. Tenant settings — merge security + recruitment blocks (preserve anything else).
    // Only write when something actually changed, so a re-run leaves the
    // tenant row untouched (no updated_at bump, idempotent).
    const mergedSettings = {
      ...existingSettings,
      security: {
        ...(existingSettings.security || {}),
        ...DEFAULT_SETTINGS.security,
      },
      recruitment: {
        ...(existingSettings.recruitment || {}),
        ...DEFAULT_SETTINGS.recruitment,
      },
    }
    if (canonicalJson(mergedSettings) !== canonicalJson(existingSettings)) {
      await client.query(`UPDATE tenants SET settings = $1, updated_at = NOW() WHERE id = $2`, [
        JSON.stringify(mergedSettings),
        tenantId,
      ])
      summary.settingsChanged = true
      console.log('settings: updated')
    } else {
      console.log('settings: unchanged')
    }
    console.log('  settings.security:', mergedSettings.security)
    console.log('  settings.recruitment:', mergedSettings.recruitment)

    // 3. Branch — NSA Johannesburg HQ
    const branchSel = await client.query(
      `SELECT id FROM branches WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL LIMIT 1`,
      [tenantId, BRANCH_CODE]
    )
    let branchId
    if (branchSel.rows.length > 0) {
      branchId = branchSel.rows[0].id
      console.log('branch: existing', branchId)
    } else {
      const branchIns = await client.query(
        `INSERT INTO branches
         (id, tenant_id, name, code, country, is_active, brands, business_hours, timezone, settings, created_by, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, 'ZA', true, '{}', '{}'::jsonb, 'Africa/Johannesburg', '{}'::jsonb, $4, NOW(), NOW())
         RETURNING id`,
        [tenantId, BRANCH_NAME, BRANCH_CODE, ownerUserId]
      )
      branchId = branchIns.rows[0].id
      summary.branchCreated = true
      console.log('branch: created', branchId)
    }

    // 4. Pipeline — Security Operations (idempotent on name)
    const pipeSel = await client.query(
      `SELECT id FROM pipelines WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL LIMIT 1`,
      [tenantId, PIPELINE_NAME]
    )
    let pipelineId
    if (pipeSel.rows.length > 0) {
      pipelineId = pipeSel.rows[0].id
      console.log('pipeline: existing', pipelineId)
    } else {
      // Demote any other default pipelines for this tenant first
      await client.query(
        `UPDATE pipelines SET is_default = false, updated_at = NOW() WHERE tenant_id = $1 AND is_default = true`,
        [tenantId]
      )
      const pipeIns = await client.query(
        `INSERT INTO pipelines (id, tenant_id, name, description, is_default, is_active, created_by, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, true, true, $4, NOW(), NOW())
         RETURNING id`,
        [tenantId, PIPELINE_NAME, PIPELINE_DESCRIPTION, ownerUserId]
      )
      pipelineId = pipeIns.rows[0].id
      summary.pipelineCreated = true
      console.log('pipeline: created', pipelineId)
    }

    // 5. Pipeline stages (idempotent on name within pipeline)
    for (const stage of STAGES) {
      const stageSel = await client.query(
        `SELECT id FROM pipeline_stages WHERE pipeline_id = $1 AND name = $2 LIMIT 1`,
        [pipelineId, stage.name]
      )
      if (stageSel.rows.length === 0) {
        await client.query(
          `INSERT INTO pipeline_stages (id, pipeline_id, name, "order", probability, color, is_won, is_lost, created_at, updated_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
          [
            pipelineId,
            stage.name,
            stage.order,
            stage.probability,
            stage.color,
            stage.isWon === true,
            stage.isLost === true,
          ]
        )
        summary.stagesCreated += 1
        console.log(`  stage created: ${stage.order}. ${stage.name}`)
      } else {
        console.log(`  stage exists: ${stage.order}. ${stage.name}`)
      }
    }

    // 6. Recruitment checklist — one row per tenant. Idempotent on (tenant_id)
    // with deep-equal criteria check; rewrite only when criteria actually drift.
    const checklistSel = await client.query(
      `SELECT id, criteria FROM recruitment_checklists WHERE tenant_id = $1 LIMIT 1`,
      [tenantId]
    )
    if (checklistSel.rows.length === 0) {
      await client.query(
        `INSERT INTO recruitment_checklists (id, tenant_id, criteria, updated_at)
         VALUES (gen_random_uuid(), $1, $2::jsonb, NOW())`,
        [tenantId, JSON.stringify(RECRUITMENT_CHECKLIST_CRITERIA)]
      )
      summary.checklistCreated = true
      console.log(`recruitment checklist: created (${RECRUITMENT_CHECKLIST_CRITERIA.length} criteria)`)
    } else {
      // Postgres JSONB reorders object keys on round-trip (stored by length
      // then lex). Use canonical stringify so the equality check is stable.
      const existing = canonicalJson(checklistSel.rows[0].criteria)
      const desired = canonicalJson(RECRUITMENT_CHECKLIST_CRITERIA)
      if (existing !== desired) {
        await client.query(
          `UPDATE recruitment_checklists SET criteria = $1::jsonb, updated_at = NOW() WHERE tenant_id = $2`,
          [JSON.stringify(RECRUITMENT_CHECKLIST_CRITERIA), tenantId]
        )
        summary.checklistUpdated = true
        console.log('recruitment checklist: criteria updated')
      } else {
        console.log('recruitment checklist: exists')
      }
    }

    // 7. Shooting ranges — idempotent on (tenant_id, name).
    for (const range of SHOOTING_RANGES) {
      const rangeSel = await client.query(`SELECT id FROM shooting_ranges WHERE tenant_id = $1 AND name = $2 LIMIT 1`, [
        tenantId,
        range.name,
      ])
      if (rangeSel.rows.length === 0) {
        await client.query(
          `INSERT INTO shooting_ranges
           (id, tenant_id, name, contact_email, capacity, active, created_at, updated_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, true, NOW(), NOW())`,
          [tenantId, range.name, range.contactEmail, range.capacity]
        )
        summary.rangesCreated += 1
        console.log(`  range created: ${range.name}`)
      } else {
        console.log(`  range exists:  ${range.name}`)
      }
    }

    await client.query('COMMIT')
    console.log('\n✓ NSA tenant provisioning complete')
    return summary
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

module.exports = {
  provisionNsaTenant,
  RECRUITMENT_CHECKLIST_CRITERIA,
  SHOOTING_RANGES,
  DEFAULT_SETTINGS,
}

// CLI entry point — only run when invoked directly, so tests can import the
// function above without triggering the provisioning side-effect.
if (require.main === module) {
  require('dotenv').config()
  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  provisionNsaTenant(pool)
    .then(() => pool.end())
    .catch((err) => {
      console.error('Provisioning failed:', err)
      pool.end().finally(() => process.exit(1))
    })
}
