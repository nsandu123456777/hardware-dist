/**
 * Seed NSA quote requests + linked inbox conversations.
 *
 *   Run: npx tsx scripts/seed-nsa-quote-requests.ts
 *
 * Creates 4 SecurityQuoteRequest rows + 4 dummy inbox Conversations on the
 * NSA tenant. The 4th request is already in `quoted` status and links to
 * the existing "Hilton Sandton VIP Stay" deal — with line-item totals
 * derived from the rate-card service (not inline math) so any future
 * rate-card change is reflected automatically.
 *
 * Idempotent on (tenantId, sourceText) for QRs and (tenantId, senderEmail,
 * subject) for conversations.
 */

import { Pool } from 'pg'
import 'dotenv/config'
import { priceForRequest } from '../src/modules/security-quoting/rate-card.service.js'
import type { ContractorRoleValue } from '../src/modules/security-assignments/security-assignments.schema.js'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const TENANT_SLUG = 'nsa-security'

interface SeededRequest {
  key: string
  clientName: string
  clientEmail: string | null
  clientPhone: string | null
  personnelCount: number
  roleType: ContractorRoleValue
  hours: number
  startDate: Date
  endDate: Date
  location: string
  notes: string | null
  sourceText: string
  aiConfidence: number
  status: 'parsed' | 'reviewed' | 'quoted' | 'rejected'
  senderEmail: string
  senderName: string
  subject: string
  /** When status === 'quoted', the deal name to link to. */
  linkedDealName?: string
}

const REQUESTS: SeededRequest[] = [
  {
    key: 'acme-events',
    clientName: 'Sarah / Acme Events Co.',
    clientEmail: 'sarah@acmeevents.co.za',
    clientPhone: '011-555-0123',
    personnelCount: 6,
    roleType: 'armed_guard',
    hours: 8,
    startDate: new Date(Date.UTC(2026, 5, 12, 18, 0)),
    endDate: new Date(Date.UTC(2026, 5, 13, 2, 0)),
    location: 'Sandton Convention Centre',
    notes: null,
    sourceText: [
      'Hi Joseph,',
      '',
      'I hope this finds you well. We are running our annual gala at the Sandton Convention Centre and I would like to lock in security cover with NSA again — your team was excellent at last year\'s event.',
      '',
      'Event details:',
      '  • Date: 12 June 2026 (Saturday)',
      '  • Time: 6pm to 2am (8 hours)',
      '  • Location: Sandton Convention Centre, main hall + adjoining suites',
      '  • Expected attendance: ~600 guests, several executive sponsors',
      '  • Personnel needed: 6 armed guards (per last year\'s scope)',
      '',
      'A few notes: the venue\'s in-house team handles perimeter; we just need armed presence at the main entrance, VIP holding room, and roving inside. Standard liaison with our event ops manager (Lerato) on the night.',
      '',
      'Please send a quote whenever you have a moment. Happy to confirm once we see numbers.',
      '',
      'Thanks,',
      'Sarah Williams',
      'Acme Events Co.',
      'sarah@acmeevents.co.za · 011-555-0123',
    ].join('\n'),
    aiConfidence: 0.95,
    status: 'parsed',
    senderEmail: 'sarah@acmeevents.co.za',
    senderName: 'Sarah Williams',
    subject: 'Quote request — 6 armed guards, 12 June gala',
  },
  {
    key: 'discovery-health',
    clientName: 'Reza Patel / Discovery Health',
    clientEmail: 'reza.patel@discoveryhealth.co.za',
    clientPhone: null,
    personnelCount: 2,
    roleType: 'close_protection',
    hours: 12,
    startDate: new Date(Date.UTC(2026, 4, 29, 18, 0)),
    endDate: new Date(Date.UTC(2026, 4, 31, 6, 0)),
    location: 'Discovery HQ, Sandton',
    notes: 'Weekend overnight cover; client requests Grade A operators only.',
    sourceText: [
      'Good afternoon Joseph,',
      '',
      'We are hosting a corporate function at Discovery HQ in Sandton over the weekend of 29-31 May. We need two close protection officers for overnight cover, Friday evening through Sunday morning.',
      '',
      'Brief:',
      '  • Dates: Fri 29 May 18:00 → Sun 31 May 06:00 (continuous overnight)',
      '  • Site: Discovery HQ, Sandton (executive floor)',
      '  • Personnel: 2 close protection officers, rotating',
      '  • Requirement: Grade A operators only — non-negotiable per board policy',
      '  • Discreet attire (suit, not visible armed presence) preferred',
      '',
      'The event hosts external dignitaries so we need experienced CPOs comfortable in a corporate setting. Standard NDA terms apply on our side.',
      '',
      'Please share a quote at your earliest convenience.',
      '',
      'Regards,',
      'Reza Patel',
      'Head of Security, Discovery Health',
      'reza.patel@discoveryhealth.co.za',
    ].join('\n'),
    aiConfidence: 0.88,
    status: 'parsed',
    senderEmail: 'reza.patel@discoveryhealth.co.za',
    senderName: 'Reza Patel',
    subject: 'Close protection — Discovery weekend function',
  },
  {
    key: 'pretoria-embassy',
    clientName: 'Ambassador van Heerden / Pretoria Embassy',
    clientEmail: 'mvanheerden@embassy.gov',
    clientPhone: null,
    personnelCount: 4,
    roleType: 'unarmed_guard',
    hours: 12,
    startDate: new Date(Date.UTC(2026, 4, 20, 6, 0)),
    endDate: new Date(Date.UTC(2026, 4, 20, 18, 0)),
    location: 'Pretoria',
    notes:
      'Ongoing 12-hour shifts; client expects a quote covering the first 30 days. Could escalate to longer-term retainer.',
    sourceText: [
      'Dear NSA Security Consultants,',
      '',
      'The Pretoria Embassy is reviewing perimeter security cover for our mission. We are in the market for a longer-term arrangement and would like to start with a 30-day pilot to evaluate fit.',
      '',
      'Requirement:',
      '  • Personnel: 4 unarmed guards',
      '  • Shift pattern: 12-hour rotations (06:00-18:00 and 18:00-06:00)',
      '  • Site: Pretoria mission, perimeter cover only (interior is consular team)',
      '  • Start date: 20 May 2026',
      '  • Initial term: 30 days, with option to extend to retainer',
      '',
      'We require all guards to be PSIRA-registered, with clean records — diplomatic vetting will be conducted before deployment. Uniformed presence, branded patrol vehicle on rotation.',
      '',
      'Please quote for the 30-day pilot. Pricing for a 6/12-month retainer would also be useful for our internal planning.',
      '',
      'Yours sincerely,',
      'M. van Heerden',
      'Pretoria Embassy',
      'mvanheerden@embassy.gov',
    ].join('\n'),
    aiConfidence: 0.82,
    status: 'parsed',
    senderEmail: 'mvanheerden@embassy.gov',
    senderName: 'M. van Heerden',
    subject: 'Unarmed perimeter cover — Pretoria mission',
  },
  {
    key: 'hilton-vip-stay',
    clientName: 'Hilton Sandton',
    clientEmail: 'security.manager@hilton-sandton.co.za',
    clientPhone: null,
    personnelCount: 3,
    roleType: 'close_protection',
    hours: 24,
    startDate: new Date(Date.UTC(2026, 5, 8, 12, 0)),
    endDate: new Date(Date.UTC(2026, 5, 10, 12, 0)),
    location: 'Hilton Sandton — Presidential Suite floor',
    notes: 'VIP stay; 3 CPOs rotating 24-hour cover; existing Confirmed-stage deal in pipeline.',
    sourceText: [
      'Hi Joseph,',
      'Confirming our VIP stay cover request for next week per our earlier call.',
      '',
      'Details:',
      '  • Guest arrives: 8 June 2026, 12:00',
      '  • Departs: 10 June 2026, 12:00 (48-hour stay)',
      '  • Floor: Presidential Suite (top floor, sole occupancy)',
      '  • Cover: 3 CPOs rotating 24-hour shifts (8 hours on / 16 off)',
      '  • Liaison: hotel security manager will be on-site as primary contact',
      '',
      'The guest is high-profile but low-threat per their advance team\'s assessment, so we don\'t need overt armed presence in public areas — discreet preferred. Hotel side has cleared all elevator and floor access protocols.',
      '',
      'Please confirm the previously discussed pricing and we will sign off.',
      '',
      'Thanks,',
      'Hilton Sandton Security',
      'security.manager@hilton-sandton.co.za',
    ].join('\n'),
    aiConfidence: 0.92,
    status: 'quoted',
    senderEmail: 'security.manager@hilton-sandton.co.za',
    senderName: 'Hilton Sandton Security',
    subject: 'VIP stay cover — confirmation',
    linkedDealName: 'Hilton Sandton VIP Stay',
  },
]

async function ensureClientContact(
  client: import('pg').PoolClient,
  tenantId: string,
  ownerId: string,
  req: SeededRequest
): Promise<string | null> {
  if (!req.clientEmail) return null
  const existing = await client.query<{ id: string }>(
    `SELECT id FROM contacts WHERE tenant_id = $1 AND email = $2 AND deleted_at IS NULL LIMIT 1`,
    [tenantId, req.clientEmail]
  )
  if (existing.rows.length > 0) return existing.rows[0].id

  const parts = (req.clientName ?? 'Unknown Client').split('/')[0].trim().split(/\s+/)
  const firstName = parts[0] || 'Unknown'
  const lastName = parts.slice(1).join(' ') || 'Client'
  const res = await client.query<{ id: string }>(
    `INSERT INTO contacts
     (id, tenant_id, first_name, last_name, email, phone, contact_type, lifecycle_stage,
      owner_id, created_by, custom_fields, tags, created_at, updated_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'client', 'lead', $6, $6, '{}'::jsonb, '{}', NOW(), NOW())
     RETURNING id`,
    [tenantId, firstName, lastName, req.clientEmail, req.clientPhone, ownerId]
  )
  return res.rows[0].id
}

/**
 * R.9: ensure the tenant has a quoting EmailConnection matching
 * `tenant.settings.security.quoteIntakeEmail`. Without this connection, the
 * R.4 inbox workflow filter (which derives "quoting" from
 * conversation.emailConnection.emailAddress) returns no rows for our
 * seeded quote conversations.
 *
 * Mirrors the equivalent helper in the recruitment seed (R.7).
 */
async function ensureQuotingEmailConnection(
  client: import('pg').PoolClient,
  tenantId: string
): Promise<string | null> {
  const tenantRes = await client.query<{ settings: { security?: { quoteIntakeEmail?: string } } | null }>(
    `SELECT settings FROM tenants WHERE id = $1`,
    [tenantId]
  )
  const intake = tenantRes.rows[0]?.settings?.security?.quoteIntakeEmail
  if (!intake) return null

  const existing = await client.query<{ id: string }>(
    `SELECT id FROM email_connections WHERE tenant_id = $1 AND LOWER(email_address) = LOWER($2) LIMIT 1`,
    [tenantId, intake]
  )
  if (existing.rows.length > 0) return existing.rows[0].id

  const res = await client.query<{ id: string }>(
    `INSERT INTO email_connections
     (id, tenant_id, name, email_address, provider, status, is_default, sync_enabled, created_at, updated_at)
     VALUES (gen_random_uuid(), $1, 'NSA Quote Intake (demo)', $2, 'imap', 'pending', false, true, NOW(), NOW())
     RETURNING id`,
    [tenantId, intake]
  )
  return res.rows[0].id
}

async function ensureConversation(
  client: import('pg').PoolClient,
  tenantId: string,
  req: SeededRequest,
  contactId: string | null,
  emailConnectionId: string | null
): Promise<string> {
  const found = await client.query<{ id: string; email_connection_id: string | null }>(
    `SELECT id, email_connection_id FROM conversations
     WHERE tenant_id = $1 AND sender_email = $2 AND subject = $3 LIMIT 1`,
    [tenantId, req.senderEmail, req.subject]
  )
  if (found.rows.length > 0) {
    const convId = found.rows[0].id
    // R.9 backfill: existing conversations were seeded before the workflow
    // filter required emailConnectionId. Link them now if missing.
    if (!found.rows[0].email_connection_id && emailConnectionId) {
      await client.query(
        `UPDATE conversations SET email_connection_id = $1, updated_at = NOW() WHERE id = $2`,
        [emailConnectionId, convId]
      )
    }
    // R.9 also: refresh the message body when it's the old short version
    // (no newlines / no structure). The new bodies all contain bullet points
    // or paragraph breaks — detect by presence of '\n  •' or '\n\n'.
    const msgRes = await client.query<{ id: string; content: string }>(
      `SELECT id, content FROM messages
       WHERE conversation_id = $1 AND direction = 'inbound'
       ORDER BY created_at ASC LIMIT 1`,
      [convId]
    )
    if (msgRes.rows.length > 0) {
      const isStale = !msgRes.rows[0].content.includes('\n')
      if (isStale) {
        await client.query(`UPDATE messages SET content = $1 WHERE id = $2`, [req.sourceText, msgRes.rows[0].id])
      }
    }
    return convId
  }

  const res = await client.query<{ id: string }>(
    `INSERT INTO conversations
     (id, tenant_id, channel, status, sender_email, sender_name, subject, contact_id,
      email_connection_id, external_conversation_id, created_at, updated_at)
     VALUES (gen_random_uuid(), $1, 'email', 'pending', $2, $3, $4, $5, $6, $7, NOW(), NOW())
     RETURNING id`,
    [tenantId, req.senderEmail, req.senderName, req.subject, contactId, emailConnectionId, `seed-${req.key}-${Date.now()}`]
  )
  const convId = res.rows[0].id

  await client.query(
    `INSERT INTO messages
     (id, conversation_id, direction, channel, content, created_at)
     VALUES (gen_random_uuid(), $1, 'inbound', 'email', $2, NOW())`,
    [convId, req.sourceText]
  )
  return convId
}

/**
 * Build the seeded Quote for the 'quoted' demo request using the rate-card
 * service — so any change to RATE_CARD propagates automatically. This is
 * the only piece that used to be raw SQL math.
 */
async function buildQuoteForRequest(
  client: import('pg').PoolClient,
  tenantId: string,
  ownerId: string,
  dealId: string,
  contactId: string | null,
  req: SeededRequest
): Promise<string> {
  const pricing = priceForRequest({
    roleType: req.roleType,
    personnelCount: req.personnelCount,
    hours: req.hours,
    startDate: req.startDate,
    endDate: req.endDate,
  })

  // Generate a quote number. Match the Q-yyyy-NNNN pattern that
  // quoteService uses (look at how many quotes exist in this tenant).
  const countRes = await client.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM quotes WHERE tenant_id = $1`,
    [tenantId]
  )
  const next = (countRes.rows[0].c ?? 0) + 1
  const quoteNumber = `Q-2026-${String(next).padStart(4, '0')}`

  const validUntil = new Date()
  validUntil.setDate(validUntil.getDate() + 7)

  const res = await client.query<{ id: string }>(
    `INSERT INTO quotes
     (id, tenant_id, quote_number, deal_id, contact_id, status, valid_until,
      subtotal, tax_amount, discount, total, currency, owner_id, created_by,
      created_at, updated_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, 'draft', $5, $6, $7, 0, $8, $9, $10, $10, NOW(), NOW())
     RETURNING id`,
    [
      tenantId,
      quoteNumber,
      dealId,
      contactId,
      validUntil.toISOString(),
      pricing.subtotal,
      pricing.vatAmount,
      pricing.total,
      pricing.currency,
      ownerId,
    ]
  )
  const quoteId = res.rows[0].id

  for (const li of pricing.lineItems) {
    const lineTotal = li.quantity * li.unitPrice * (1 + li.taxRate / 100)
    await client.query(
      `INSERT INTO quote_line_items
       (id, quote_id, description, quantity, unit_price, discount, tax_rate, total, sort_order, item_type)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [quoteId, li.description, li.quantity, li.unitPrice, li.discount, li.taxRate, lineTotal, li.sortOrder, li.itemType]
    )
  }
  return quoteId
}

async function main() {
  const client = await pool.connect()
  let inserted = 0
  let skipped = 0
  try {
    await client.query('BEGIN')

    const tenantRes = await client.query<{ id: string }>(
      `SELECT id FROM tenants WHERE slug = $1 LIMIT 1`,
      [TENANT_SLUG]
    )
    if (tenantRes.rows.length === 0) throw new Error(`Tenant ${TENANT_SLUG} not found`)
    const tenantId = tenantRes.rows[0].id

    const ownerRes = await client.query<{ id: string }>(
      `SELECT u.id FROM users u JOIN tenant_users tu ON tu.user_id = u.id
       WHERE tu.tenant_id = $1 AND tu.is_owner = true LIMIT 1`,
      [tenantId]
    )
    const ownerId = ownerRes.rows[0].id

    // R.9: ensure the quoting EmailConnection exists so the R.4 inbox
    // workflow filter ("Quoting" chip) picks up our seeded conversations.
    const quotingConnectionId = await ensureQuotingEmailConnection(client, tenantId)
    if (quotingConnectionId) {
      console.log(`  quoting email connection: ${quotingConnectionId}`)
    } else {
      console.warn('  ⚠ no quote intake email configured on tenant.settings — conversations will not appear under Quoting filter')
    }

    for (const req of REQUESTS) {
      // R.9: source_text changed when bodies were enriched. Match the
      // QR row by (tenant, conversation subject+sender) instead so existing
      // rows still skip cleanly. Falls back to the legacy source_text
      // exact-match check too for older seeded rows.
      const existing = await client.query<{ id: string }>(
        `SELECT sqr.id FROM security_quote_requests sqr
         LEFT JOIN conversations c ON c.id = sqr.conversation_id
         WHERE sqr.tenant_id = $1
           AND (sqr.source_text = $2 OR (c.subject = $3 AND c.sender_email = $4))
         LIMIT 1`,
        [tenantId, req.sourceText, req.subject, req.senderEmail]
      )
      if (existing.rows.length > 0) {
        // Still call ensureConversation so the existing conv gets the
        // emailConnection backfill + refreshed body.
        const contactId = await ensureClientContact(client, tenantId, ownerId, req)
        await ensureConversation(client, tenantId, req, contactId, quotingConnectionId)
        skipped++
        continue
      }

      const contactId = await ensureClientContact(client, tenantId, ownerId, req)
      const conversationId = await ensureConversation(client, tenantId, req, contactId, quotingConnectionId)

      let dealId: string | null = null
      let quoteId: string | null = null
      if (req.status === 'quoted' && req.linkedDealName) {
        const dealRes = await client.query<{ id: string }>(
          `SELECT id FROM deals WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL LIMIT 1`,
          [tenantId, req.linkedDealName]
        )
        if (dealRes.rows.length > 0) {
          dealId = dealRes.rows[0].id
          quoteId = await buildQuoteForRequest(client, tenantId, ownerId, dealId, contactId, req)
        } else {
          console.warn(`  ⚠ linked deal "${req.linkedDealName}" not found — leaving dealId null`)
        }
      }

      await client.query(
        `INSERT INTO security_quote_requests
         (id, tenant_id, conversation_id, source_text, client_name, client_email, client_phone,
          personnel_count, role_type, hours, start_date, end_date, location, notes,
          ai_model, ai_confidence, ai_raw_response, status, quote_id, deal_id,
          created_by, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6,
                 $7, $8::"ContractorRole", $9, $10, $11, $12, $13,
                 $14, $15, '{}'::jsonb, $16::"QuoteRequestStatus", $17, $18,
                 $19, NOW(), NOW())`,
        [
          tenantId,
          conversationId,
          req.sourceText,
          req.clientName,
          req.clientEmail,
          req.clientPhone,
          req.personnelCount,
          req.roleType,
          req.hours,
          req.startDate.toISOString(),
          req.endDate.toISOString(),
          req.location,
          req.notes,
          'seed-data (no AI call)',
          req.aiConfidence,
          req.status,
          quoteId,
          dealId,
          ownerId,
        ]
      )
      inserted++
    }

    await client.query('COMMIT')
    console.log(`\n✓ Done. inserted=${inserted} skipped=${skipped} total=${REQUESTS.length}`)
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
