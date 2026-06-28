/**
 * Seed: Hardware Distribution — Stage 2/3 depth (sales-to-cash + supply).
 *
 * Layers lifecycle depth on top of the Stage-1 base (run seed-hardware.ts first):
 *   - enriches the 8 accounts (legal/VAT/terms/territory) + documents + SLA
 *   - historical quotes (won/lost) per account
 *   - 21 orders across every state (incl. 1 partially_allocated awaiting a PO)
 *   - invoices (paid / outstanding / overdue) + a credit note
 *   - purchase orders across states + 6 months of received history (scorecards)
 *   - 30 days of stock movements; serials on Cisco/refurb SKUs
 *
 * Idempotent: wipes only this tenant's Stage-2/3 rows (keeps Stage-1 base +
 * any live demo quotes), then re-creates. Run: npx tsx scripts/seed-hardware-stage23.ts
 */

import 'dotenv/config'
import { getPrisma } from '../src/config/database.js'

const prisma = getPrisma()
const SLUG = 'hardware-dist'
const MARK = '[s23-seed]'

const day = 86_400_000
const daysAgo = (n: number) => new Date(Date.now() - n * day)
const daysFromNow = (n: number) => new Date(Date.now() + n * day)
const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000)
const money = (n: number) => Math.round(n * 100) / 100
const pad = (n: number) => String(n).padStart(4, '0')

// VAT-inclusive helpers
const withVat = (net: number) => money(net * 1.15)

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { slug: SLUG } })
  if (!tenant) throw new Error('Tenant hardware-dist not found — run seed-hardware.ts first')
  const tenantId = tenant.id
  const ownerLink = await prisma.tenantUser.findFirst({ where: { tenantId, isOwner: true } })
  if (!ownerLink) throw new Error('No owner — run seed-hardware.ts first')
  const ownerId = ownerLink.userId
  const branch = await prisma.branch.findFirst({ where: { tenantId } })
  if (!branch) throw new Error('No branch — run seed-hardware.ts first')
  const branchId = branch.id

  const parts = await prisma.part.findMany({ where: { tenantId } })
  const partByPn: Record<string, (typeof parts)[number]> = Object.fromEntries(parts.map((p) => [p.partNumber, p]))
  // Remove any prior cold-RFQ lead first (incl. its enquiry conversation) so the
  // base-account fetch + enrich loop only ever sees the original ISP/Telco
  // accounts. Keeps reseeds idempotent.
  const priorLeads = await prisma.contact.findMany({ where: { tenantId, OR: [{ accountSource: 'cold_rfq' }, { email: 'procurement@balwinfibre.co.za' }] }, select: { id: true } })
  if (priorLeads.length) {
    const leadIds = priorLeads.map((l) => l.id)
    const convs = await prisma.conversation.findMany({ where: { tenantId, contactId: { in: leadIds } }, select: { id: true } })
    if (convs.length) {
      const convIds = convs.map((c) => c.id)
      await prisma.message.deleteMany({ where: { conversationId: { in: convIds } } }).catch(() => {})
      await prisma.conversation.deleteMany({ where: { id: { in: convIds } } }).catch(() => {})
    }
    await prisma.contact.deleteMany({ where: { id: { in: leadIds } } }).catch(() => {})
  }
  const contacts = await prisma.contact.findMany({ where: { tenantId }, orderBy: { createdAt: 'asc' } })
  const suppliers = await prisma.supplier.findMany({ where: { tenantId } })
  const supByCode: Record<string, (typeof suppliers)[number]> = Object.fromEntries(suppliers.map((s) => [s.code ?? '', s]))

  const unit = (pn: string) => {
    const p = partByPn[pn]
    return p ? Number(p.tradePrice ?? p.retailPrice) : 0
  }
  const partId = (pn: string) => partByPn[pn]?.id ?? null

  console.log('tenant:', tenantId, '| parts:', parts.length, '| accounts:', contacts.length, '| suppliers:', suppliers.length)

  // ── wipe prior Stage-2/3 seed (scoped to this tenant) ─────────────────────
  const invIds = (await prisma.invoice.findMany({ where: { tenantId }, select: { id: true } })).map((i) => i.id)
  if (invIds.length) await prisma.paymentTransaction.deleteMany({ where: { invoiceId: { in: invIds } } }).catch(() => {})
  await prisma.invoice.deleteMany({ where: { tenantId } })
  await prisma.order.deleteMany({ where: { tenantId } }) // cascades order_line_items
  await prisma.purchaseOrder.deleteMany({ where: { tenantId } }) // cascades items
  await prisma.serial.deleteMany({ where: { tenantId } })
  await prisma.slaContract.deleteMany({ where: { tenantId } })
  await prisma.creditNote.deleteMany({ where: { tenantId } })
  await prisma.accountDocument.deleteMany({ where: { tenantId } })
  await prisma.partTransaction.deleteMany({ where: { tenantId } })
  await prisma.quote.deleteMany({ where: { tenantId, notes: { startsWith: MARK } } })
  console.log('wiped prior Stage-2/3 seed')

  // ── 1. Enrich accounts ────────────────────────────────────────────────────
  // index-aligned with seed-hardware ACCOUNTS order
  const ACCOUNT_META = [
    { company: 'Vumatel', legal: 'Vumatel (Pty) Ltd', reg: '2014/099999/07', vat: '4280271234', terms: 30, limit: 2_500_000, territory: 'SA' },
    { company: 'Octotel', legal: 'Octotel (Pty) Ltd', reg: '2013/088888/07', vat: '4310262345', terms: 30, limit: 1_500_000, territory: 'SA' },
    { company: 'Frogfoot Networks', legal: 'Frogfoot Networks (Pty) Ltd', reg: '2007/077777/07', vat: '4520253456', terms: 45, limit: 1_800_000, territory: 'SA' },
    { company: 'MetroFibre Networx', legal: 'MetroFibre Networx (Pty) Ltd', reg: '2011/066666/07', vat: '4630244567', terms: 30, limit: 1_200_000, territory: 'SA' },
    { company: 'Cool Ideas ISP', legal: 'Cool Ideas Service Provider (Pty) Ltd', reg: '2010/055555/07', vat: '4740235678', terms: 30, limit: 800_000, territory: 'SA' },
    { company: 'Liquid Intelligent Tech', legal: 'Liquid Telecommunications SA (Pty) Ltd', reg: '2009/044444/07', vat: '4850226789', terms: 60, limit: 3_000_000, territory: 'AFRICA_IOI' },
    { company: 'Vox Telecom', legal: 'Vox Telecom (Pty) Ltd', reg: '1998/033333/07', vat: '4960217890', terms: 45, limit: 2_000_000, territory: 'SA' },
    { company: 'Comsol Networks', legal: 'Comsol Networks (Pty) Ltd', reg: '2006/022222/07', vat: '4070208901', terms: 30, limit: 1_000_000, territory: 'AFRICA_IOI' },
  ]
  // Refinement v2: explicit account states drive the Accounts tabs. Most are
  // active customers; one prospect (won no deal yet) and one dormant.
  const ACCOUNT_STATE = ['active', 'active', 'active', 'active', 'prospect', 'active', 'active', 'dormant']
  for (let i = 0; i < contacts.length; i++) {
    const m = ACCOUNT_META[i] ?? ACCOUNT_META[0]
    await prisma.contact.update({
      where: { id: contacts[i].id },
      data: {
        tradingName: m.company,
        legalName: m.legal,
        registrationNumber: m.reg,
        vatNumber: m.vat,
        creditTermsDays: m.terms,
        creditLimit: m.limit,
        territory: m.territory,
        billingAddress: `${m.company}, Finance Dept, Johannesburg, ZA`,
        deliveryAddress: `${m.company} NOC, Data Centre, Johannesburg, ZA`,
        accountState: ACCOUNT_STATE[i] ?? 'active',
        accountSource: i === 4 ? 'outbound' : 'referral',
        lastActivityAt: i === 7 ? daysAgo(58) : daysAgo(2 + i),
      },
    })
  }
  console.log('enriched', contacts.length, 'accounts')

  // ── 1b. New-business accounts (cold RFQ → lead, plus a prospect) ───────────
  // A cold RFQ from an unknown sender auto-creates a lead account with the
  // enquiry attached; it surfaces in the Accounts → New Business tab + Today.
  // (Prior cold lead already removed at the top of main() for idempotency.)
  const coldLead = await prisma.contact.create({
    data: {
      tenantId, firstName: 'Thabo', lastName: 'Maritz', email: 'procurement@balwinfibre.co.za', phone: '+27 11 555 0142',
      tradingName: 'Balwin Fibre', legalName: 'Balwin Fibre (Pty) Ltd', jobTitle: 'Procurement Lead', territory: 'SA',
      lifecycleStage: 'lead', accountState: 'lead', accountSource: 'cold_rfq', ownerId, createdBy: ownerId,
      lastActivityAt: hoursAgo(3),
    },
  })
  const coldConv = await prisma.conversation.create({
    data: {
      tenantId, channel: 'email', status: 'open', subject: 'RFQ: 10G optics + LC patch leads for new estate rollout',
      senderName: 'Thabo Maritz', senderEmail: 'procurement@balwinfibre.co.za', senderPhone: '+27 11 555 0142',
      branchId, assignedTo: ownerId, contactId: coldLead.id, lastMessageAt: hoursAgo(3), unreadCount: 1,
      createdAt: hoursAgo(3), updatedAt: hoursAgo(3),
    },
  })
  await prisma.message.create({
    data: { conversationId: coldConv.id, direction: 'inbound', channel: 'email', createdAt: hoursAgo(3),
      content: 'Hi, we are rolling out a new estate and need pricing on 40x 10G SFP+ SR optics (Cisco coded) and 200x LC-LC OS2 SM 3m patch leads. Please quote with lead times. Regards, Thabo — Balwin Fibre.' },
  })
  console.log('seeded cold-RFQ lead account + enquiry')

  // ── 2. Account documents + SLA contracts ──────────────────────────────────
  for (let i = 0; i < contacts.length; i++) {
    await prisma.accountDocument.create({
      data: { tenantId, contactId: contacts[i].id, name: 'BEE Certificate 2026.pdf', docType: 'bee_cert', fileUrl: 'mock://docs/bee.pdf' },
    })
    if (i % 2 === 0) {
      await prisma.accountDocument.create({
        data: { tenantId, contactId: contacts[i].id, name: 'Supply Agreement (signed).pdf', docType: 'contract', fileUrl: 'mock://docs/agreement.pdf' },
      })
    }
  }
  const slaPlan = [
    { idx: 0, n: 'SLA-2026-001', title: 'EOL Cisco SLA — Platinum (4-hour on-site)', end: daysFromNow(38), value: 142_000, notes: '4-hour on-site response on end-of-life Catalyst 9300 estate. Renewal due soon.' },
    { idx: 5, n: 'SLA-2026-002', title: 'EOL Cisco SLA — Gold (NBD)', end: daysFromNow(245), value: 78_000, notes: 'Next-business-day support on end-of-life Catalyst estate.' },
  ] as const
  for (const s of slaPlan) {
    await prisma.slaContract.create({
      data: {
        tenantId, contactId: contacts[s.idx].id, contractNumber: s.n, title: s.title,
        status: 'active', startDate: daysAgo(327), endDate: s.end, annualValue: s.value, notes: s.notes,
      },
    })
  }
  console.log('seeded account documents + 2 SLA contracts')

  // ── 3. Historical quotes (won/lost) per account ───────────────────────────
  let qn = 100
  const quoteSkuPool = ['PL-SFP10-SR-CIS', 'PL-SFP10-LR-JNP', 'PL-QSFP100-SR4', 'SO-PL-LCLC-SM-3', 'H3C-S5130-28S', 'PL-DAC10-3M', 'H3C-WA6320', 'SO-MPO-OM4-5']
  const quoteStatuses = ['accepted', 'rejected', 'sent', 'expired', 'accepted'] as const
  for (let i = 0; i < contacts.length; i++) {
    for (let j = 0; j < 3; j++) {
      const status = quoteStatuses[(i + j) % quoteStatuses.length]
      const lines = [
        { pn: quoteSkuPool[(i + j) % quoteSkuPool.length], qty: 10 + ((i + j) % 5) * 6 },
        { pn: quoteSkuPool[(i + j + 3) % quoteSkuPool.length], qty: 4 + (j % 3) * 2 },
      ]
      let subtotal = 0
      const lineData = lines.map((l, k) => {
        const u = unit(l.pn)
        const t = money(u * l.qty)
        subtotal += t
        return { description: `${l.pn} — ${partByPn[l.pn]?.partName ?? l.pn}`, productId: null, partId: partId(l.pn), quantity: l.qty, unitPrice: u, total: t, taxRate: 15, sortOrder: k }
      })
      const created = daysAgo(20 + (i * 3 + j) * 9)
      await prisma.quote.create({
        data: {
          tenantId, quoteNumber: `Q-2026-${pad(qn++)}`, contactId: contacts[i].id, ownerId, createdBy: ownerId,
          status, currency: 'ZAR', subtotal: money(subtotal), taxAmount: money(subtotal * 0.15), total: withVat(subtotal),
          validUntil: daysFromNow(14), notes: `${MARK} historical`, createdAt: created, updatedAt: created,
          lineItems: { create: lineData },
        },
      })
    }
  }
  console.log('seeded', qn - 100, 'historical quotes')

  // ── 4. Orders across every state ──────────────────────────────────────────
  // distribution: 3 allocated, 4 picking, 3 despatched, 5 delivered+inv, 5 paid+closed, 1 partial
  type OState = 'allocated' | 'picking' | 'despatched' | 'delivered' | 'closed' | 'partially_allocated'
  const orderPlan: { state: OState; ci: number; lines: { pn: string; qty: number }[] }[] = []
  const push = (state: OState, count: number, fn: (k: number) => { ci: number; lines: { pn: string; qty: number }[] }) => {
    for (let k = 0; k < count; k++) orderPlan.push({ state, ...fn(k) })
  }
  const L = (pn: string, qty: number) => ({ pn, qty })
  push('allocated', 3, (k) => ({ ci: k % 8, lines: [L('PL-SFP10-SR-CIS', 24), L('SO-PL-LCLC-SM-3', 40)] }))
  push('picking', 4, (k) => ({ ci: (k + 2) % 8, lines: [L('PL-QSFP100-SR4', 6), L('PL-DAC100-3M', 4)] }))
  push('despatched', 3, (k) => ({ ci: (k + 4) % 8, lines: [L('H3C-WA6320', 12), L('H3C-S5130-28S', 2)] }))
  push('delivered', 5, (k) => ({ ci: (k + 1) % 8, lines: [L('SO-PL-LCLC-SM-1', 120), L('PL-SFP1-SX', 30)] }))
  push('closed', 5, (k) => ({ ci: (k + 3) % 8, lines: [L('PL-SFP10-LR-JNP', 16), L('SO-MPO-OM4-5', 20)] }))
  // the cross-lifecycle backup: partially allocated, waiting on a PO
  orderPlan.push({ state: 'partially_allocated', ci: 3, lines: [L('PL-QSFP100-LR4', 8), L('H3C-S6520-24S', 4)] })

  let on = 1
  const createdOrders: { id: string; number: string; state: OState; ci: number; total: number }[] = []
  for (const plan of orderPlan) {
    let subtotal = 0
    const lineData = plan.lines.map((l, k) => {
      const u = unit(l.pn)
      const t = money(u * l.qty)
      subtotal += t
      const onHand = partByPn[l.pn]?.quantityOnHand ?? 0
      // allocation per state
      let alloc = l.qty, back = 0, picked = 0, desp = 0
      let lstatus: 'allocated' | 'backordered' | 'partially_allocated' | 'picked' | 'despatched' = 'allocated'
      if (plan.state === 'partially_allocated') {
        alloc = Math.min(l.qty, Math.max(0, Math.min(onHand, l.qty - 3)))
        back = l.qty - alloc
        lstatus = back > 0 ? (alloc > 0 ? 'partially_allocated' : 'backordered') : 'allocated'
      } else if (plan.state === 'picking') {
        lstatus = 'allocated'
      } else if (plan.state === 'despatched' || plan.state === 'delivered' || plan.state === 'closed') {
        picked = l.qty; desp = l.qty; lstatus = 'despatched'
      }
      return {
        description: `${l.pn} — ${partByPn[l.pn]?.partName ?? l.pn}`, partId: partId(l.pn), quantity: l.qty, unitPrice: u, total: t,
        taxRate: 15, sortOrder: k, quantityAllocated: alloc, quantityBackordered: back, quantityPicked: picked, quantityDespatched: desp, status: lstatus,
      }
    })
    const ageMap: Record<OState, number> = { partially_allocated: 1, allocated: 2, picking: 4, despatched: 7, delivered: 12, closed: 25 }
    const created = daysAgo(ageMap[plan.state] + (on % 5))
    const isDesp = plan.state === 'despatched' || plan.state === 'delivered' || plan.state === 'closed'
    const isDel = plan.state === 'delivered' || plan.state === 'closed'
    const order = await prisma.order.create({
      data: {
        tenantId, orderNumber: `O-2026-${pad(on++)}`, contactId: contacts[plan.ci].id, branchId, ownerId, createdBy: ownerId,
        status: plan.state, currency: 'ZAR', subtotal: money(subtotal), taxAmount: money(subtotal * 0.15), total: withVat(subtotal),
        courierName: isDesp ? 'The Courier Guy' : null,
        waybillNumber: isDesp ? `TCG${pad(900 + on)}ZA` : null,
        trackingUrl: isDesp ? `mock://track/TCG${pad(900 + on)}ZA` : null,
        despatchedAt: isDesp ? daysAgo(ageMap[plan.state] - 1) : null,
        deliveredAt: isDel ? daysAgo(Math.max(1, ageMap[plan.state] - 4)) : null,
        closedAt: plan.state === 'closed' ? daysAgo(2) : null,
        createdAt: created, updatedAt: created,
        lineItems: { create: lineData },
      },
    })
    createdOrders.push({ id: order.id, number: order.orderNumber, state: plan.state, ci: plan.ci, total: withVat(subtotal) })
  }
  console.log('seeded', createdOrders.length, 'orders across states')

  // ── 5. Invoices (paid / outstanding / overdue) ─────────────────────────────
  let invn = 1
  let paidCount = 0, overdueCount = 0
  for (const o of createdOrders.filter((o) => ['despatched', 'delivered', 'closed'].includes(o.state))) {
    const c = contacts[o.ci]
    const lines = await prisma.orderLineItem.findMany({ where: { orderId: o.id } })
    const subtotal = lines.reduce((s, l) => s + Number(l.total), 0)
    const total = withVat(subtotal)
    // status: closed→paid; delivered→mostly paid, 2 overdue; despatched→sent/outstanding
    let status: 'paid' | 'sent' | 'overdue' = 'sent'
    if (o.state === 'closed') status = 'paid'
    else if (o.state === 'delivered') status = overdueCount < 2 && invn % 3 === 0 ? 'overdue' : 'paid'
    else status = 'sent'
    if (status === 'paid') paidCount++
    if (status === 'overdue') overdueCount++
    const issue = daysAgo(status === 'overdue' ? 50 : 15)
    const due = status === 'overdue' ? daysAgo(20) : daysFromNow(15)
    await prisma.invoice.create({
      data: {
        tenantId, invoiceNumber: `INV-2026-${pad(invn++)}`, contactId: c.id, sourceOrderId: o.id, ownerId, createdBy: ownerId,
        billingName: c.legalName ?? `${c.firstName} ${c.lastName}`, billingEmail: c.email ?? 'ap@example.com',
        billingAddress: c.billingAddress, status, issueDate: issue, dueDate: due,
        paidAt: status === 'paid' ? daysAgo(5) : null, glPostedAt: status === 'paid' ? daysAgo(4) : null,
        subtotal: money(subtotal), taxAmount: money(subtotal * 0.15), total, currency: 'ZAR',
        amountPaid: status === 'paid' ? total : 0, amountDue: status === 'paid' ? 0 : total,
        notes: `${MARK}`, createdAt: issue, updatedAt: issue,
        lineItems: { create: lines.map((l, k) => ({ description: l.description, productId: null, quantity: Number(l.quantity), unitPrice: l.unitPrice, total: l.total, taxRate: 15, sortOrder: k })) },
      },
    })
  }
  // one credit note for realism
  await prisma.creditNote.create({
    data: { tenantId, creditNoteNumber: 'CN-2026-001', contactId: contacts[1].id, amount: 4_600, reason: 'DOA SFP+ module returned', status: 'issued', createdAt: daysAgo(8) },
  })
  console.log('seeded invoices (paid:', paidCount, 'overdue:', overdueCount, ') + 1 credit note')

  // ── 6. Purchase orders: in-flight + 6-month received history (scorecards) ──
  let pon = 1
  const usdZar = 18.65
  const supplierForPart = (pn: string) => {
    const sid = partByPn[pn]?.primarySupplierId
    return suppliers.find((s) => s.id === sid) ?? suppliers[0]
  }
  const makePO = async (opts: {
    supplier: (typeof suppliers)[number]; status: 'DRAFT' | 'SUBMITTED' | 'CONFIRMED' | 'PARTIALLY_RECEIVED' | 'RECEIVED'
    items: { pn: string; qty: number; recv?: number }[]; orderedDaysAgo: number; expectInDays: number; receivedDaysAgo?: number; sourceOrderId?: string
  }) => {
    let totalUsd = 0
    const itemData = opts.items.map((it) => {
      const costUsd = money(Number(partByPn[it.pn]?.costPrice ?? 0) / usdZar)
      const t = money(costUsd * it.qty)
      totalUsd += t
      return { partId: partId(it.pn) as string, quantityOrdered: it.qty, quantityReceived: it.recv ?? (opts.status === 'RECEIVED' ? it.qty : opts.status === 'PARTIALLY_RECEIVED' ? Math.floor(it.qty / 2) : 0), unitCost: costUsd, totalCost: t }
    })
    const ordered = daysAgo(opts.orderedDaysAgo)
    const expected = new Date(ordered.getTime() + opts.expectInDays * day)
    const received = opts.receivedDaysAgo != null ? daysAgo(opts.receivedDaysAgo) : null
    await prisma.purchaseOrder.create({
      data: {
        tenantId, branchId, supplierId: opts.supplier.id, poNumber: `PO-2026-${pad(pon++)}`, status: opts.status, createdBy: ownerId,
        currency: opts.supplier.defaultCurrency ?? 'USD', fxRate: usdZar, dutyMultiplier: 1.15, landedCostZar: money(totalUsd * usdZar * 1.15),
        totalAmount: money(totalUsd * usdZar), sourceOrderId: opts.sourceOrderId ?? null,
        orderedAt: opts.status === 'DRAFT' ? null : ordered, expectedAt: expected, acknowledgedAt: ['CONFIRMED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(opts.status) ? new Date(ordered.getTime() + day) : null,
        receivedAt: received, notes: `${MARK}`, createdAt: opts.status === 'DRAFT' ? daysAgo(1) : ordered, updatedAt: ordered,
        items: { create: itemData },
      },
    })
  }
  // in-flight set
  const backorder = createdOrders.find((o) => o.state === 'partially_allocated')!
  await makePO({ supplier: supplierForPart('PL-QSFP100-LR4'), status: 'DRAFT', items: [{ pn: 'PL-QSFP100-LR4', qty: 12 }, { pn: 'H3C-S6520-24S', qty: 6 }], orderedDaysAgo: 0, expectInDays: 7, sourceOrderId: backorder.id })
  await makePO({ supplier: supByCode['SOPTICS'], status: 'DRAFT', items: [{ pn: 'SO-PL-LCLC-SM-3', qty: 300 }], orderedDaysAgo: 0, expectInDays: 10 })
  await makePO({ supplier: supByCode['PROLABS'], status: 'SUBMITTED', items: [{ pn: 'PL-SFP10-LR-CIS', qty: 40 }, { pn: 'PL-DAC10-3M', qty: 80 }], orderedDaysAgo: 2, expectInDays: 7 })
  await makePO({ supplier: supByCode['H3C'], status: 'SUBMITTED', items: [{ pn: 'H3C-S6520-24S', qty: 6 }], orderedDaysAgo: 3, expectInDays: 21 })
  await makePO({ supplier: supByCode['SOPTICS'], status: 'SUBMITTED', items: [{ pn: 'SO-CASS-OM4', qty: 40 }], orderedDaysAgo: 1, expectInDays: 14 })
  await makePO({ supplier: supByCode['PROLABS'], status: 'CONFIRMED', items: [{ pn: 'PL-QSFP100-SR4', qty: 20 }], orderedDaysAgo: 4, expectInDays: 10 })
  await makePO({ supplier: supByCode['H3C'], status: 'CONFIRMED', items: [{ pn: 'H3C-MSR3620', qty: 5 }], orderedDaysAgo: 5, expectInDays: 21 })
  await makePO({ supplier: supByCode['PROLABS'], status: 'PARTIALLY_RECEIVED', items: [{ pn: 'PL-SFP1-LX', qty: 80, recv: 40 }], orderedDaysAgo: 9, expectInDays: 7 })
  await makePO({ supplier: supByCode['SOPTICS'], status: 'PARTIALLY_RECEIVED', items: [{ pn: 'SO-PL-LCLC-OM4-3', qty: 200, recv: 120 }], orderedDaysAgo: 10, expectInDays: 14 })
  await makePO({ supplier: supByCode['PROLABS'], status: 'RECEIVED', items: [{ pn: 'PL-DAC10-1M', qty: 80 }], orderedDaysAgo: 12, expectInDays: 7, receivedDaysAgo: 6 })
  // 6-month received history per supplier — controlled on-time variance
  const scorecardPlan: { code: string; onTimeRate: number; pn: string }[] = [
    { code: 'PROLABS', onTimeRate: 0.94, pn: 'PL-SFP10-SR-CIS' },
    { code: 'H3C', onTimeRate: 0.9, pn: 'H3C-WA6320' },
    { code: 'SOPTICS', onTimeRate: 0.87, pn: 'SO-PL-LCLC-SM-1' },
    { code: 'SMARTCARE', onTimeRate: 0.98, pn: 'SC-SLA-CISCO-1Y' },
  ]
  const N = 12
  for (const sp of scorecardPlan) {
    const lateCount = Math.round((1 - sp.onTimeRate) * N)
    for (let k = 0; k < N; k++) {
      const orderedDaysAgo = 15 + k * 14 // spread over ~6 months (15..169 days)
      const promised = 7 + (k % 3) * 3
      const expectedDaysAgo = orderedDaysAgo - promised
      const isLate = k < lateCount
      // more days-ago = earlier = on time; fewer days-ago = later = late
      const receivedDaysAgo = isLate ? Math.max(1, expectedDaysAgo - 3) : expectedDaysAgo + 1
      await makePO({ supplier: supByCode[sp.code], status: 'RECEIVED', items: [{ pn: sp.pn, qty: 20 + k * 5 }], orderedDaysAgo, expectInDays: promised, receivedDaysAgo })
    }
  }
  console.log('seeded', pon - 1, 'purchase orders (in-flight + 6mo scorecard history)')

  // ── 7. Stock movements (30-day audit log) ──────────────────────────────────
  let mv = 0
  for (const p of parts) {
    const base = p.quantityOnHand
    const moves: { type: 'RECEIPT' | 'SALE' | 'ADJUSTMENT'; qty: number; daysAgo: number; ref?: string }[] = [
      { type: 'RECEIPT', qty: 40, daysAgo: 26, ref: 'PO' },
      { type: 'SALE', qty: -18, daysAgo: 18, ref: 'ORDER' },
      { type: 'SALE', qty: -9, daysAgo: 9, ref: 'ORDER' },
      { type: 'ADJUSTMENT', qty: -2, daysAgo: 3, ref: 'STOCK_COUNT' },
    ]
    let bal = base + 18 + 9 + 2 - 40 // back-compute starting balance so it ends at base
    for (const m of moves) {
      bal += m.qty
      await prisma.partTransaction.create({
        data: { tenantId, partId: p.id, branchId, transactionType: m.type, quantity: m.qty, balanceAfter: Math.max(0, bal), referenceType: m.ref, notes: `${MARK}`, createdBy: ownerId, createdAt: daysAgo(m.daysAgo) },
      })
      mv++
    }
  }
  console.log('seeded', mv, 'stock movements')

  // ── 8. Serials on Cisco/refurb SKUs ────────────────────────────────────────
  const serialPlan: { pn: string; state: any; condition: 'new' | 'refurb' }[] = [
    { pn: 'SC-REFURB-C9300', state: 'refurb_ready', condition: 'refurb' },
    { pn: 'SC-REFURB-C9300', state: 'refurb_ready', condition: 'refurb' },
    { pn: 'SC-REFURB-C9300', state: 'refurb_in_progress', condition: 'refurb' },
    { pn: 'SC-REFURB-C9300', state: 'held_for_sla', condition: 'refurb' },
    { pn: 'SC-REFURB-C9300', state: 'sold', condition: 'refurb' },
  ]
  let sc = 0
  for (const s of serialPlan) {
    const pid = partId(s.pn)
    if (!pid) continue
    await prisma.serial.create({
      data: { tenantId, partId: pid, serialNumber: `FCW${pad(2300 + sc)}X${sc}`, state: s.state, condition: s.condition, history: [{ at: daysAgo(20 - sc).toISOString(), state: 'received', reason: 'Refurb intake' }, { at: daysAgo(5).toISOString(), state: s.state, reason: 'QA pass' }], createdAt: daysAgo(20 - sc) },
    })
    sc++
  }
  console.log('seeded', sc, 'serials')

  console.log('\nDONE — Stage 2/3 depth seeded for', SLUG)
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error('SEED ERROR:', e)
    prisma.$disconnect().finally(() => process.exit(1))
  })
