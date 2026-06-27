/**
 * Seed NSA Jobs (Deals) + Contractor Assignments.
 *
 * Creates 5 deals across the Security Operations pipeline stages
 * (Inquiry → Quoted → Confirmed → Staffed → In Progress), each with a
 * primary client contact, value, expected close date, and ownership by
 * joseph@zorah.ai. Then seeds ~10 ContractorAssignment rows across the
 * Staffed and In Progress deals — including a deliberate overlap pair
 * to demo conflict detection.
 *
 * Idempotent — keyed on (tenantId, deal.name). Re-running skips existing
 * deals and their assignments.
 *
 *   Run: node scripts/seed-nsa-jobs.cjs
 */

const { Pool } = require('pg')
require('dotenv').config()

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const TENANT_SLUG = 'nsa-security'
const PIPELINE_NAME = 'Security Operations'

// Today is the demo's "now" — used to anchor In Progress + Staffed dates so
// the live demo always has plausible dates.
const NOW = new Date()
const day = (n) => {
  const d = new Date(NOW)
  d.setDate(d.getDate() + n)
  d.setHours(0, 0, 0, 0)
  return d
}
const at = (n, hour) => {
  const d = day(n)
  d.setHours(hour, 0, 0, 0)
  return d
}

const CLIENT_CONTACTS = [
  { firstName: 'Marcus', lastName: 'Steward', email: 'marcus.steward@techcorp.co.za', org: 'TechCorp' },
  { firstName: 'Lindiwe', lastName: 'Mahlangu', email: 'lindiwe.mahlangu@sandtonmall.co.za', org: 'Sandton Mall' },
  { firstName: 'Reza', lastName: 'Patel', email: 'reza.patel@hilton.com', org: 'Hilton Sandton' },
  { firstName: 'Charlotte', lastName: 'Williams', email: 'c.williams@auditfirm.co.za', org: 'Audit Firm' },
  { firstName: 'Ambassador', lastName: 'van Heerden', email: 'mvanheerden@embassy.gov', org: 'Embassy' },
  { firstName: 'Karien', lastName: 'Geyser', email: 'kgeyser@joburgstadium.co.za', org: 'Joburg Stadium' },
  { firstName: 'Sandile', lastName: 'Mbeki', email: 'smbeki@absa.co.za', org: 'ABSA' },
  { firstName: 'Riaan', lastName: 'Coetzee', email: 'rcoetzee@gov.za', org: 'Department of Justice' },
]

// 5 deals — one per pipeline stage we want to demo.
// `assignments` describes which contractors to assign + dates. dayOffset is
// relative to NOW. Roles match the ContractorRole enum.
const DEALS = [
  {
    name: 'TechCorp Annual Conference Security',
    stageOrder: 1, // Inquiry
    value: 28800,
    expectedClose: 21,
    clientIdx: 0,
    description: 'New inbound enquiry — large corporate event, exact requirements not yet confirmed.',
    assignments: [],
  },
  {
    name: 'Sandton Mall Loss Prevention',
    stageOrder: 2, // Quoted
    value: 144000,
    expectedClose: 14,
    clientIdx: 1,
    description: 'Quoted last week. Standing retail security at flagship mall.',
    assignments: [],
  },
  {
    name: 'Hilton Sandton VIP Stay',
    stageOrder: 3, // Confirmed
    value: 76800,
    expectedClose: 7,
    clientIdx: 2,
    description: 'Confirmed. Inbound visiting dignitary; close protection cover.',
    // Confirmed with NO assignments yet → the staffing demo: assign up to the
    // requirement and watch "X of Y" fill, then auto-advance to Staffed.
    staffing: [
      { role: 'close_protection', requiredCount: 2 },
      { role: 'armed_guard', requiredCount: 2 },
    ],
    assignments: [],
  },
  {
    name: 'Mining Site Audit Escort',
    stageOrder: 4, // Staffed
    value: 96000,
    expectedClose: 5,
    clientIdx: 3,
    description: 'Staffed. Audit team arriving on site for 4-day inspection.',
    staffing: [
      { role: 'close_protection', requiredCount: 1 },
      { role: 'armed_guard', requiredCount: 1 },
      { role: 'driver', requiredCount: 1 },
      { role: 'tactical', requiredCount: 1 },
    ],
    assignments: [
      // Thabo Mokoena — Grade A, lead CPO — booked across this whole window.
      // Engineered overlap with Pretoria Embassy Cover (see comment there).
      // Phase 8.4: flagged as override so the calendar renders this as a
      // deliberate red ring (not an amber "unexpected" outline).
      { contractor: 'Thabo Mokoena', role: 'close_protection', start: at(2, 6), end: at(6, 20), status: 'assigned', isOverride: true, overrideReason: 'Demo data — engineered double-booking to showcase calendar conflict signal' },
      { contractor: 'Pieter Botha', role: 'armed_guard', start: at(2, 6), end: at(6, 20), status: 'assigned' },
      { contractor: 'Mandla Khumalo', role: 'driver', start: at(2, 6), end: at(6, 20), status: 'confirmed' },
      { contractor: 'Bongani Zulu', role: 'tactical', start: at(2, 6), end: at(6, 20), status: 'confirmed' },
    ],
  },
  {
    name: 'Pretoria Embassy Cover',
    stageOrder: 5, // In Progress
    value: 132000,
    expectedClose: 12,
    clientIdx: 4,
    description: 'Live deployment. Embassy perimeter + close protection cover for the week.',
    staffing: [
      { role: 'close_protection', requiredCount: 4 },
      { role: 'armed_guard', requiredCount: 2 },
      { role: 'escort', requiredCount: 1 },
    ],
    assignments: [
      // Active right now — overlaps with Mining Site Audit Escort. Thabo is
      // ENGINEERED-DOUBLE-BOOKED here (days 3-5) AND on Mining Site (days
      // 2-6). Phase 8.4: both sides of the engineered overlap are flagged as
      // overrides so the calendar surfaces the conflict as a deliberate
      // double-booking (red ring + reason in tooltip), not an "unexpected" one.
      { contractor: 'Thabo Mokoena', role: 'close_protection', start: at(3, 6), end: at(5, 20), status: 'confirmed', isOverride: true, overrideReason: 'Demo data — engineered double-booking to showcase calendar conflict signal' },
      { contractor: 'Anna van der Merwe', role: 'close_protection', start: at(-1, 6), end: at(5, 20), status: 'on_site' },
      { contractor: 'Sipho Dlamini', role: 'close_protection', start: at(-1, 6), end: at(5, 20), status: 'on_site' },
      { contractor: 'Lerato Mahlangu', role: 'close_protection', start: at(-1, 6), end: at(5, 20), status: 'on_site' },
      { contractor: 'Johan du Toit', role: 'armed_guard', start: at(-1, 6), end: at(5, 20), status: 'on_site' },
      { contractor: 'Hendrik Nel', role: 'armed_guard', start: at(-1, 18), end: at(5, 6), status: 'on_site' },
      { contractor: 'Naledi Mokwena', role: 'escort', start: at(-1, 6), end: at(5, 20), status: 'on_site' },
    ],
  },
  // ----- Spread across the next 60 days for a richer calendar view -----
  {
    name: 'Joburg Stadium — Saturday Concert',
    stageOrder: 2, // Quoted
    value: 84000,
    expectedClose: 18,
    clientIdx: 5,
    description: 'Stadium event security. Single 14-hour shift.',
    assignments: [],
  },
  {
    name: 'ABSA Tower Q3 Reception',
    stageOrder: 4, // Staffed
    value: 168000,
    expectedClose: 28,
    clientIdx: 6,
    description: 'Week-long day cover at corporate HQ. Lobby + concierge support.',
    staffing: [{ role: 'armed_guard', requiredCount: 3 }],
    assignments: [
      // Pieter Botha CLEAN back-to-back: he's on Mining Site days 2-6, then
      // starts here on day 8 — touching boundary, no overlap. This shows the
      // calendar handles legitimate stacking without false-positive red.
      { contractor: 'Pieter Botha', role: 'armed_guard', start: at(8, 7), end: at(14, 18), status: 'assigned' },
      { contractor: 'Andries Pretorius', role: 'armed_guard', start: at(8, 7), end: at(14, 18), status: 'assigned' },
      { contractor: 'Nomvula Ndlovu', role: 'armed_guard', start: at(8, 7), end: at(14, 18), status: 'assigned' },
    ],
  },
  {
    name: "Magistrate's Court — Court Day Cover",
    stageOrder: 4, // Staffed
    value: 48000,
    expectedClose: 35,
    clientIdx: 7,
    description: '2-day court cover. Armed guards at perimeter, unarmed at internal posts.',
    // Multi-role staffing demo: 2 armed + 2 unarmed.
    staffing: [
      { role: 'armed_guard', requiredCount: 2 },
      { role: 'unarmed_guard', requiredCount: 2 },
    ],
    assignments: [
      { contractor: 'Tshepo Mthembu', role: 'armed_guard', start: at(40, 7), end: at(41, 17), status: 'assigned' },
      { contractor: 'Reinette Kruger', role: 'armed_guard', start: at(40, 7), end: at(41, 17), status: 'assigned' },
      { contractor: 'Refilwe Ngcobo', role: 'unarmed_guard', start: at(40, 7), end: at(41, 17), status: 'assigned' },
      { contractor: 'Jacques Steyn', role: 'unarmed_guard', start: at(40, 7), end: at(41, 17), status: 'assigned' },
    ],
  },
]

async function ensureClientContact(client, tenantId, ownerId, clientSpec, dbClient) {
  const existing = await client.query(
    `SELECT id FROM contacts WHERE tenant_id = $1 AND email = $2 AND deleted_at IS NULL LIMIT 1`,
    [tenantId, clientSpec.email]
  )
  if (existing.rows.length > 0) return existing.rows[0].id

  const res = await client.query(
    `INSERT INTO contacts
     (id, tenant_id, first_name, last_name, email, contact_type, lifecycle_stage,
      owner_id, created_by, custom_fields, tags, created_at, updated_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, 'client', 'customer',
             $5, $5, '{}'::jsonb, '{}', NOW(), NOW())
     RETURNING id`,
    [tenantId, clientSpec.firstName, clientSpec.lastName, clientSpec.email, ownerId]
  )
  return res.rows[0].id
}

async function main() {
  const client = await pool.connect()
  let dealsInserted = 0
  let dealsSkipped = 0
  let assignmentsInserted = 0
  let assignmentsSkipped = 0
  try {
    await client.query('BEGIN')

    // Resolve tenant, branch, pipeline, stages, owner
    const tenantRes = await client.query(`SELECT id FROM tenants WHERE slug = $1 LIMIT 1`, [TENANT_SLUG])
    if (tenantRes.rows.length === 0) throw new Error(`Tenant ${TENANT_SLUG} not found`)
    const tenantId = tenantRes.rows[0].id

    const ownerRes = await client.query(
      `SELECT u.id FROM users u JOIN tenant_users tu ON tu.user_id = u.id
       WHERE tu.tenant_id = $1 AND tu.is_owner = true LIMIT 1`,
      [tenantId]
    )
    if (ownerRes.rows.length === 0) throw new Error('No owner user found')
    const ownerId = ownerRes.rows[0].id

    const branchRes = await client.query(
      `SELECT id FROM branches WHERE tenant_id = $1 AND code = 'JHB-HQ' LIMIT 1`,
      [tenantId]
    )
    const branchId = branchRes.rows[0]?.id ?? null

    const pipelineRes = await client.query(
      `SELECT id FROM pipelines WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL LIMIT 1`,
      [tenantId, PIPELINE_NAME]
    )
    if (pipelineRes.rows.length === 0) {
      throw new Error(`Pipeline "${PIPELINE_NAME}" not found. Run provision-nsa-tenant.cjs first.`)
    }
    const pipelineId = pipelineRes.rows[0].id

    const stagesRes = await client.query(
      `SELECT id, "order", name FROM pipeline_stages WHERE pipeline_id = $1 ORDER BY "order"`,
      [pipelineId]
    )
    const stageByOrder = new Map(stagesRes.rows.map((s) => [s.order, { id: s.id, name: s.name }]))

    // Pre-resolve contractor Contact ids by name. Assignments key on the Contact
    // row (not the ContractorProfile id) — that's how the FK is defined.
    const contractorRes = await client.query(
      `SELECT first_name, last_name, id AS contact_id FROM contacts
       WHERE tenant_id = $1 AND contact_type = 'contractor' AND deleted_at IS NULL`,
      [tenantId]
    )
    const contractorByName = new Map(
      contractorRes.rows.map((r) => [`${r.first_name} ${r.last_name}`, r.contact_id])
    )

    console.log(`tenant=${tenantId} pipeline=${pipelineId} contractors=${contractorByName.size}`)

    for (const dealSpec of DEALS) {
      // Idempotency: skip if deal with this name already exists for the tenant.
      const existingDeal = await client.query(
        `SELECT id FROM deals WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL LIMIT 1`,
        [tenantId, dealSpec.name]
      )

      let dealId
      if (existingDeal.rows.length > 0) {
        dealId = existingDeal.rows[0].id
        dealsSkipped++
      } else {
        const clientSpec = CLIENT_CONTACTS[dealSpec.clientIdx]
        const clientContactId = await ensureClientContact(client, tenantId, ownerId, clientSpec, client)

        const stage = stageByOrder.get(dealSpec.stageOrder)
        if (!stage) throw new Error(`Stage with order ${dealSpec.stageOrder} not found`)

        const expectedClose = day(dealSpec.expectedClose).toISOString()

        const dealRes = await client.query(
          `INSERT INTO deals
           (id, tenant_id, name, contact_id, pipeline_id, stage_id, stage_order, value,
            currency, owner_id, created_by, branch_id, description, expected_close_date,
            tags, custom_fields, pipeline_fields, created_at, updated_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 0, $6,
                   'ZAR', $7, $7, $8, $9, $10,
                   '{}', '{}'::jsonb, '{}'::jsonb, NOW(), NOW())
           RETURNING id`,
          [tenantId, dealSpec.name, clientContactId, pipelineId, stage.id, dealSpec.value, ownerId, branchId, dealSpec.description, expectedClose]
        )
        dealId = dealRes.rows[0].id

        // Primary contact linkage on DealContact (matches deal.service.ts usage).
        await client.query(
          `INSERT INTO deal_contacts (id, deal_id, contact_id, role, is_primary, created_at)
           VALUES (gen_random_uuid(), $1, $2, 'primary', true, NOW())
           ON CONFLICT DO NOTHING`,
          [dealId, clientContactId]
        )

        dealsInserted++
      }

      // Idempotency: keyed on (dealId, contactId, role). If a row exists,
      // skip — same-day re-run is a no-op, different-day re-run preserves
      // whatever the operator's current state is. To re-anchor dates to
      // today, run `node scripts/reset-nsa-demo-state.cjs` first to wipe
      // assignments + deals, then re-seed. Each (deal, contractor, role)
      // triple is unique by construction in the demo data.
      for (const a of dealSpec.assignments) {
        const contactId = contractorByName.get(a.contractor)
        if (!contactId) {
          console.warn(`  ⚠ contractor "${a.contractor}" not found, skipping`)
          continue
        }

        const existing = await client.query(
          `SELECT id FROM contractor_assignments
           WHERE deal_id = $1 AND contractor_id = $2 AND role = $3::"ContractorRole" LIMIT 1`,
          [dealId, contactId, a.role]
        )
        if (existing.rows.length > 0) {
          assignmentsSkipped++
          continue
        }

        await client.query(
          `INSERT INTO contractor_assignments
           (id, tenant_id, contractor_id, deal_id, role, start_at, end_at, status, notes,
            is_override, override_reason, created_by, created_at, updated_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4::"ContractorRole", $5, $6, $7::"ContractorAssignmentStatus",
                   NULL, $8, $9, $10, NOW(), NOW())`,
          [
            tenantId,
            contactId,
            dealId,
            a.role,
            a.start.toISOString(),
            a.end.toISOString(),
            a.status,
            a.isOverride === true,
            a.isOverride === true ? (a.overrideReason ?? null) : null,
            ownerId,
          ]
        )
        assignmentsInserted++
      }

      // Staffing requirements (per-role headcount the job needs). Idempotent on
      // (dealId, role). Drives the "X of Y" progress + Confirmed→Staffed auto-advance.
      for (const s of dealSpec.staffing ?? []) {
        const existingReq = await client.query(
          `SELECT id FROM deal_staffing_requirements WHERE deal_id = $1 AND role = $2::"ContractorRole" LIMIT 1`,
          [dealId, s.role]
        )
        if (existingReq.rows.length > 0) continue
        await client.query(
          `INSERT INTO deal_staffing_requirements
           (id, tenant_id, deal_id, role, required_count, created_by, created_at, updated_at)
           VALUES (gen_random_uuid(), $1, $2, $3::"ContractorRole", $4, $5, NOW(), NOW())`,
          [tenantId, dealId, s.role, s.requiredCount, ownerId]
        )
      }
    }

    await client.query('COMMIT')
    console.log(
      `\n✓ Done. deals: inserted=${dealsInserted} skipped=${dealsSkipped}` +
        `  assignments: inserted=${assignmentsInserted} skipped=${assignmentsSkipped}`
    )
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
