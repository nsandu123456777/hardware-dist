/*
 * R.13 analytics data foundation backfill. Idempotent + deterministic (keyed on
 * row order, no randomness) so re-running produces the same demo state.
 *
 *  - ContractorProfile: populate the 6 compliance expiries + idNumber + DOB with
 *    a realistic spread (60% healthy / 25% amber / 10% red / 5% expired), copying
 *    idNumber/DOB from the linked RecruitmentCandidate.extractedData when present.
 *  - Quote: populate sentAt / viewedAt / respondedAt and nudge a few drafts into
 *    a believable funnel (incl. a couple "sent >7d, no response" for the overdue
 *    follow-up surface).
 *  - Invoice: ensure paid invoices have paidAt; backdate a couple of unpaid ones
 *    past 14 days so the "unpaid >14d" surface has content.
 *  - Firearm: pull one licence under 30 days so the licence-expiry surface fires.
 *
 * Usage:  node scripts/seed-r13-analytics.cjs
 */
const { Client } = require('pg')

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/zorah'
const TENANT_SLUG = 'nsa-security'
const DAY = 24 * 60 * 60 * 1000

const daysFromNow = (n) => new Date(Date.now() + n * DAY)
// pick a date inside a [min,max] day window deterministically from a seed int
const inWindow = (seed, min, max) => daysFromNow(min + (seed % (max - min + 1)))

const EXPIRY_COLS = [
  'psira_expiry_at',
  'firearm_competency_expiry_at',
  'first_aid_expiry_at',
  'medical_expiry_at',
  'id_document_expiry_at',
  'drivers_license_expiry_at',
]

function bucketForIndex(i, n) {
  const r = (i + 0.5) / n
  if (r < 0.6) return 'healthy'
  if (r < 0.85) return 'amber'
  if (r < 0.95) return 'red'
  return 'expired'
}

function bucketDate(bucket, seed) {
  switch (bucket) {
    case 'amber':
      return inWindow(seed, 31, 85)
    case 'red':
      return inWindow(seed, 4, 25)
    case 'expired':
      return inWindow(seed, -75, -4)
    default:
      return inWindow(seed, 120, 900)
  }
}

function fakeIdNumber(seed) {
  // YYMMDD + 7 digits — not a real Luhn-valid SA ID, just demo shape
  const yy = String(70 + (seed % 25)).padStart(2, '0')
  const mm = String(1 + (seed % 12)).padStart(2, '0')
  const dd = String(1 + (seed % 27)).padStart(2, '0')
  return `${yy}${mm}${dd}${String(5000000 + seed * 37).slice(0, 7)}`
}

async function main() {
  const db = new Client({ connectionString: DATABASE_URL })
  await db.connect()
  try {
    const tenant = (await db.query('select id from tenants where slug=$1', [TENANT_SLUG])).rows[0]
    if (!tenant) throw new Error(`Tenant ${TENANT_SLUG} not found`)
    const T = tenant.id

    // ---------- ContractorProfile compliance expiries ----------
    const profiles = (
      await db.query(
        `select cp.id, cp.contact_id, rc.extracted_data
         from contractor_profiles cp
         left join recruitment_candidates rc on rc.promoted_contractor_profile_id = cp.id
         where cp.tenant_id=$1 and cp.deleted_at is null
         order by cp.created_at asc, cp.id asc`,
        [T]
      )
    ).rows

    const n = profiles.length
    const tally = { healthy: 0, amber: 0, red: 0, expired: 0 }
    for (let i = 0; i < n; i++) {
      const p = profiles[i]
      const bucket = bucketForIndex(i, n)
      tally[bucket]++
      // every doc healthy, then the "problem" doc (rotated by index) takes the bucket
      const problemCol = EXPIRY_COLS[i % EXPIRY_COLS.length]
      const values = EXPIRY_COLS.map((col, k) => {
        if (bucket !== 'healthy' && col === problemCol) return bucketDate(bucket, i * 7 + k)
        return bucketDate('healthy', i * 11 + k)
      })

      const ed = p.extracted_data || {}
      const idNumber = ed?.identity?.idNumber || fakeIdNumber(i + 19)
      const dob = ed?.identity?.dateOfBirth ? new Date(ed.identity.dateOfBirth) : daysFromNow(-(8000 + i * 90))

      await db.query(
        `update contractor_profiles set
           psira_expiry_at=$2, firearm_competency_expiry_at=$3, first_aid_expiry_at=$4,
           medical_expiry_at=$5, id_document_expiry_at=$6, drivers_license_expiry_at=$7,
           id_number=$8, date_of_birth=$9, updated_at=now()
         where id=$1`,
        [p.id, values[0], values[1], values[2], values[3], values[4], values[5], idNumber, dob]
      )
    }

    // ---------- Quote funnel timestamps ----------
    const quotes = (
      await db.query(
        `select id, status, invoice_id, created_at from quotes where tenant_id=$1 order by created_at asc, id asc`,
        [T]
      )
    ).rows
    let sentCount = 0,
      overdueCount = 0
    for (let i = 0; i < quotes.length; i++) {
      const q = quotes[i]
      const created = new Date(q.created_at).getTime()
      const sentAt = new Date(created + 2 * 60 * 60 * 1000)
      const respondedAt = new Date(created + 22 * 60 * 60 * 1000)
      if (q.status === 'converted' || q.invoice_id || q.status === 'accepted') {
        await db.query(`update quotes set sent_at=$2, viewed_at=$2, responded_at=$3 where id=$1`, [q.id, sentAt, respondedAt])
        sentCount++
      } else if (q.status === 'draft') {
        // Nudge most drafts to 'sent'; make a few "sent >7d, no response" (overdue)
        if (i % 4 === 3) {
          // leave as a fresh enquiry (draft, no sentAt)
        } else {
          const overdue = overdueCount < 3
          const s = overdue ? daysFromNow(-(9 + (i % 5))) : daysFromNow(-(1 + (i % 3)))
          if (overdue) overdueCount++
          await db.query(`update quotes set status='sent', sent_at=$2, viewed_at=$2, responded_at=null where id=$1`, [q.id, s])
          sentCount++
        }
      } else {
        // sent / viewed already — ensure sentAt populated
        await db.query(`update quotes set sent_at=coalesce(sent_at,$2), viewed_at=coalesce(viewed_at,$2) where id=$1`, [q.id, sentAt])
        sentCount++
      }
    }

    // ---------- Invoices: paidAt + a couple unpaid >14d ----------
    await db.query(`update invoices set paid_at=coalesce(paid_at, updated_at) where tenant_id=$1 and status='paid'`, [T])
    const unpaid = (
      await db.query(
        `select id from invoices where tenant_id=$1 and status <> 'paid' and status <> 'cancelled' order by created_at asc limit 2`,
        [T]
      )
    ).rows
    for (const inv of unpaid) {
      await db.query(`update invoices set issue_date=$2, due_date=$3 where id=$1`, [inv.id, daysFromNow(-20), daysFromNow(-6)])
    }

    // ---------- Firearm: one licence under 30 days ----------
    const fa = (
      await db.query(
        `select id from firearms where tenant_id=$1 and status <> 'decommissioned' order by licence_expiry_at asc limit 1`,
        [T]
      )
    ).rows[0]
    if (fa) await db.query(`update firearms set licence_expiry_at=$2 where id=$1`, [fa.id, daysFromNow(18)])

    console.log(
      `Contractors: ${n} (healthy=${tally.healthy} amber=${tally.amber} red=${tally.red} expired=${tally.expired})`
    )
    console.log(`Quotes with sentAt: ${sentCount} (overdue-followups: ${overdueCount}); unpaid backdated: ${unpaid.length}`)
    console.log('R.13 analytics backfill complete.')
  } finally {
    await db.end()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
