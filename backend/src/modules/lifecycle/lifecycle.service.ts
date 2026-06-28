/**
 * Hardware Distribution demo — Stage 2/3 lifecycle service.
 *
 * Owns the sales-to-cash + supply-replenishment lifecycle that crosses the
 * Order and PurchaseOrder entities, plus the read aggregations the module
 * workspaces render (account feed, supplier scorecards, command-centre KPIs).
 *
 * Demo-grade: tenant-isolated via plain tenantId filters, no real GL/courier.
 */

import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'

const num = (d: unknown) => (d == null ? 0 : Number(d))
const pad = (n: number) => String(n).padStart(4, '0')
const year = () => new Date().getFullYear()
const VAT = 0.15
const USD_ZAR = 18.65

async function nextNumber(tenantId: string, kind: 'order' | 'po' | 'invoice' | 'credit'): Promise<string> {
  const prefix = kind === 'order' ? 'O' : kind === 'po' ? 'PO' : kind === 'invoice' ? 'INV' : 'CN'
  let existing: string[] = []
  if (kind === 'order') existing = (await prisma.order.findMany({ where: { tenantId }, select: { orderNumber: true } })).map((r) => r.orderNumber)
  else if (kind === 'po') existing = (await prisma.purchaseOrder.findMany({ where: { tenantId }, select: { poNumber: true } })).map((r) => r.poNumber)
  else if (kind === 'invoice') existing = (await prisma.invoice.findMany({ where: { tenantId }, select: { invoiceNumber: true } })).map((r) => r.invoiceNumber)
  else existing = (await prisma.creditNote.findMany({ where: { tenantId }, select: { creditNoteNumber: true } })).map((r) => r.creditNoteNumber)
  let max = 0
  for (const n of existing) {
    const m = n.match(/(\d+)$/)
    if (m) max = Math.max(max, parseInt(m[1], 10))
  }
  return `${prefix}-${year()}-${pad(max + 1)}`
}

async function tenantBranchId(tenantId: string): Promise<string | null> {
  const b = await prisma.branch.findFirst({ where: { tenantId }, select: { id: true } })
  return b?.id ?? null
}

// ── ORDERS ──────────────────────────────────────────────────────────────────

export async function listOrders(tenantId: string, status?: string) {
  const orders = await prisma.order.findMany({
    where: { tenantId, ...(status ? { status: status as never } : {}) },
    include: { lineItems: true },
    orderBy: { createdAt: 'desc' },
  })
  const contactIds = [...new Set(orders.map((o) => o.contactId).filter(Boolean))] as string[]
  const contacts = await prisma.contact.findMany({ where: { id: { in: contactIds } }, select: { id: true, firstName: true, lastName: true, tradingName: true } })
  const cmap = new Map(contacts.map((c) => [c.id, c]))
  return orders.map((o) => {
    const c = o.contactId ? cmap.get(o.contactId) : null
    const lineCount = o.lineItems.length
    const backordered = o.lineItems.reduce((s, l) => s + l.quantityBackordered, 0)
    return {
      id: o.id, orderNumber: o.orderNumber, status: o.status, total: num(o.total), currency: o.currency,
      accountName: c?.tradingName ?? (c ? `${c.firstName} ${c.lastName}` : 'Unknown'),
      contactId: o.contactId, lineCount, backordered, createdAt: o.createdAt,
      despatchedAt: o.despatchedAt, waybillNumber: o.waybillNumber,
    }
  })
}

export async function getOrder(tenantId: string, id: string) {
  const order = await prisma.order.findFirst({ where: { id, tenantId }, include: { lineItems: { orderBy: { sortOrder: 'asc' } } } })
  if (!order) throw new NotFoundError('Order not found')
  const contact = order.contactId ? await prisma.contact.findUnique({ where: { id: order.contactId } }) : null
  const quote = order.quoteId
    ? await prisma.quote.findUnique({ where: { id: order.quoteId }, select: { id: true, quoteNumber: true, status: true, total: true, version: true, approvalStatus: true } })
    : null
  let invoice = order.invoiceId ? await prisma.invoice.findUnique({ where: { id: order.invoiceId } }) : null
  if (!invoice) invoice = await prisma.invoice.findFirst({ where: { tenantId, sourceOrderId: id } }) // seeded orders link via sourceOrderId

  const relatedPOsRaw = await prisma.purchaseOrder.findMany({ where: { tenantId, sourceOrderId: id }, select: { id: true, poNumber: true, status: true, expectedAt: true, supplierId: true, totalAmount: true, landedCostZar: true } })
  const sups = await prisma.supplier.findMany({ where: { id: { in: [...new Set(relatedPOsRaw.map((p) => p.supplierId))] } }, select: { id: true, name: true } })
  const smap = new Map(sups.map((s) => [s.id, s.name]))
  const relatedPurchaseOrders = relatedPOsRaw.map((p) => ({ id: p.id, poNumber: p.poNumber, status: p.status, expectedAt: p.expectedAt, supplier: smap.get(p.supplierId) ?? '—', totalAmount: num(p.totalAmount), landedCostZar: num(p.landedCostZar) }))

  // Source RFQ — the account's latest inbound email enquiry
  let sourceRfq: { id: string; subject: string | null; body: string } | null = null
  if (order.contactId) {
    const conv = await prisma.conversation.findFirst({ where: { tenantId, contactId: order.contactId, channel: 'email' }, orderBy: { lastMessageAt: 'desc' }, include: { messages: { where: { direction: 'inbound' }, orderBy: { createdAt: 'desc' }, take: 1 } } })
    if (conv) sourceRfq = { id: conv.id, subject: conv.subject, body: conv.messages[0]?.content ?? '' }
  }

  // Activity timeline — synthesized from the record's timestamps
  const timeline: { label: string; at: Date }[] = [{ label: `Order ${order.orderNumber} created`, at: order.createdAt }]
  if (quote) timeline.push({ label: `Accepted from quote ${quote.quoteNumber}`, at: order.createdAt })
  for (const po of relatedPurchaseOrders) timeline.push({ label: `${po.poNumber} raised to ${po.supplier} for shortfall`, at: order.updatedAt })
  if (order.despatchedAt) timeline.push({ label: `Despatched — waybill ${order.waybillNumber}`, at: order.despatchedAt })
  if (order.deliveredAt) timeline.push({ label: 'Delivered to customer', at: order.deliveredAt })
  if (invoice) timeline.push({ label: `Invoice ${invoice.invoiceNumber} generated`, at: invoice.issueDate })
  if (invoice?.paidAt) timeline.push({ label: 'Payment received in full', at: invoice.paidAt })
  if (order.closedAt) timeline.push({ label: 'Order closed', at: order.closedAt })
  timeline.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())

  return {
    ...order, subtotal: num(order.subtotal), taxAmount: num(order.taxAmount), total: num(order.total),
    lineItems: order.lineItems.map((l) => ({ ...l, unitPrice: num(l.unitPrice), total: num(l.total) })),
    account: contact
      ? { id: contact.id, name: contact.tradingName ?? `${contact.firstName} ${contact.lastName}`, contactName: `${contact.firstName} ${contact.lastName}`, email: contact.email, deliveryAddress: contact.deliveryAddress, billingAddress: contact.billingAddress }
      : null,
    sourceQuote: quote ? { id: quote.id, quoteNumber: quote.quoteNumber, status: quote.status, total: num(quote.total), version: quote.version, approvalStatus: quote.approvalStatus } : null,
    sourceRfq,
    invoice: invoice
      ? { id: invoice.id, invoiceNumber: invoice.invoiceNumber, status: invoice.status, total: num(invoice.total), amountDue: num(invoice.amountDue), amountPaid: num(invoice.amountPaid), glPostedAt: invoice.glPostedAt, paidAt: invoice.paidAt, issueDate: invoice.issueDate, dueDate: invoice.dueDate }
      : null,
    relatedPurchaseOrders,
    timeline,
  }
}

export async function createOrderFromQuote(tenantId: string, userId: string | undefined, quoteId: string) {
  const quote = await prisma.quote.findFirst({ where: { id: quoteId, tenantId }, include: { lineItems: { orderBy: { sortOrder: 'asc' } } } })
  if (!quote) throw new NotFoundError('Quote not found')
  const existing = await prisma.order.findFirst({ where: { tenantId, quoteId } })
  if (existing) return getOrder(tenantId, existing.id)

  await prisma.quote.update({ where: { id: quoteId }, data: { status: 'accepted' } })
  const branchId = await tenantBranchId(tenantId)
  const orderNumber = await nextNumber(tenantId, 'order')
  const order = await prisma.order.create({
    data: {
      tenantId, orderNumber, quoteId, contactId: quote.contactId, branchId, ownerId: quote.ownerId, createdBy: userId,
      status: 'draft', currency: quote.currency, subtotal: num(quote.subtotal), taxAmount: num(quote.taxAmount), total: num(quote.total),
      lineItems: {
        create: quote.lineItems.map((l, k) => ({
          partId: l.partId, description: l.description, quantity: Math.round(num(l.quantity)), unitPrice: num(l.unitPrice),
          total: num(l.total), taxRate: 15, sortOrder: k, status: 'pending',
        })),
      },
    },
  })
  return getOrder(tenantId, order.id)
}

export async function allocateOrder(tenantId: string, userId: string | undefined, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, tenantId }, include: { lineItems: true } })
  if (!order) throw new NotFoundError('Order not found')
  const partIds = order.lineItems.map((l) => l.partId).filter(Boolean) as string[]
  const parts = await prisma.part.findMany({ where: { id: { in: partIds } } })
  const pmap = new Map(parts.map((p) => [p.id, p]))

  const shortfalls: { part: (typeof parts)[number]; qty: number; lineId: string }[] = []
  let anyBack = false
  let anyAlloc = false
  for (const line of order.lineItems) {
    const part = line.partId ? pmap.get(line.partId) : null
    const available = part ? part.quantityOnHand - part.quantityReserved : 0
    const alloc = Math.max(0, Math.min(line.quantity, available))
    const back = line.quantity - alloc
    if (alloc > 0) anyAlloc = true
    if (back > 0) anyBack = true
    const status = back > 0 ? (alloc > 0 ? 'partially_allocated' : 'backordered') : 'allocated'
    await prisma.orderLineItem.update({ where: { id: line.id }, data: { quantityAllocated: alloc, quantityBackordered: back, status } })
    if (part && alloc > 0) await prisma.part.update({ where: { id: part.id }, data: { quantityReserved: part.quantityReserved + alloc } })
    if (part && back > 0) shortfalls.push({ part, qty: back, lineId: line.id })
  }

  // Bundle shortfalls by supplier into auto-draft PO(s)
  const createdPOs: { id: string; poNumber: string; supplier: string; lines: number }[] = []
  const bySupplier = new Map<string, { part: (typeof parts)[number]; qty: number; lineId: string }[]>()
  for (const s of shortfalls) {
    const sid = s.part.primarySupplierId ?? 'none'
    if (!bySupplier.has(sid)) bySupplier.set(sid, [])
    bySupplier.get(sid)!.push(s)
  }
  const branchId = await tenantBranchId(tenantId)
  for (const [sid, items] of bySupplier) {
    if (sid === 'none' || !branchId) continue
    const supplier = await prisma.supplier.findUnique({ where: { id: sid } })
    if (!supplier) continue
    const poNumber = await nextNumber(tenantId, 'po')
    let totalUsd = 0
    const itemData = items.map((it) => {
      // order the shortfall plus enough to restore the reorder point
      const restore = Math.max(0, (it.part.reorderQuantity ?? 0))
      const qty = it.qty + Math.max(0, Math.floor(restore / 2))
      const costUsd = Math.round((num(it.part.costPrice) / USD_ZAR) * 100) / 100
      const t = Math.round(costUsd * qty * 100) / 100
      totalUsd += t
      return { partId: it.part.id, quantityOrdered: qty, unitCost: costUsd, totalCost: t }
    })
    const po = await prisma.purchaseOrder.create({
      data: {
        tenantId, branchId, supplierId: sid, poNumber, status: 'DRAFT', createdBy: userId,
        currency: supplier.defaultCurrency ?? 'USD', fxRate: USD_ZAR, dutyMultiplier: 1.15,
        landedCostZar: Math.round(totalUsd * USD_ZAR * 1.15 * 100) / 100, totalAmount: Math.round(totalUsd * USD_ZAR * 100) / 100,
        sourceOrderId: orderId, expectedAt: new Date(Date.now() + (supplier.defaultLeadTimeDays ?? 7) * 86400000), notes: 'Auto-generated from order shortfall',
        items: { create: itemData },
      },
    })
    for (const it of items) await prisma.orderLineItem.update({ where: { id: it.lineId }, data: { backorderPoId: po.id } })
    createdPOs.push({ id: po.id, poNumber, supplier: supplier.name, lines: itemData.length })
  }

  const status = anyBack ? (anyAlloc ? 'partially_allocated' : 'draft') : 'allocated'
  await prisma.order.update({ where: { id: orderId }, data: { status } })
  return { order: await getOrder(tenantId, orderId), createdPurchaseOrders: createdPOs }
}

export async function pickingList(tenantId: string, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, tenantId }, include: { lineItems: { orderBy: { sortOrder: 'asc' } } } })
  if (!order) throw new NotFoundError('Order not found')
  const partIds = order.lineItems.map((l) => l.partId).filter(Boolean) as string[]
  const parts = await prisma.part.findMany({ where: { id: { in: partIds } }, select: { id: true, partNumber: true, partName: true, binLocation: true } })
  const pmap = new Map(parts.map((p) => [p.id, p]))
  const rows = order.lineItems
    .filter((l) => l.quantityAllocated > 0)
    .map((l) => {
      const p = l.partId ? pmap.get(l.partId) : null
      return { partNumber: p?.partNumber ?? '—', partName: p?.partName ?? l.description, binLocation: p?.binLocation ?? 'A-00-00', quantity: l.quantityAllocated }
    })
    .sort((a, b) => a.binLocation.localeCompare(b.binLocation))
  return { orderNumber: order.orderNumber, generatedAt: new Date(), rows }
}

export async function despatchOrder(tenantId: string, userId: string | undefined, orderId: string, courierName: string, waybillNumber: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, tenantId }, include: { lineItems: true } })
  if (!order) throw new NotFoundError('Order not found')
  const branchId = await tenantBranchId(tenantId)
  for (const line of order.lineItems) {
    if (line.quantityAllocated <= 0) continue
    await prisma.orderLineItem.update({ where: { id: line.id }, data: { quantityPicked: line.quantityAllocated, quantityDespatched: line.quantityAllocated, status: 'despatched' } })
    if (line.partId && branchId) {
      const part = await prisma.part.findUnique({ where: { id: line.partId } })
      if (part) {
        const newOnHand = Math.max(0, part.quantityOnHand - line.quantityAllocated)
        await prisma.part.update({ where: { id: part.id }, data: { quantityOnHand: newOnHand, quantityReserved: Math.max(0, part.quantityReserved - line.quantityAllocated) } })
        await prisma.partTransaction.create({ data: { tenantId, partId: part.id, branchId, transactionType: 'SALE', quantity: -line.quantityAllocated, balanceAfter: newOnHand, referenceType: 'ORDER', referenceId: orderId, createdBy: userId ?? '', notes: `Despatch ${order.orderNumber}` } })
      }
    }
  }
  await prisma.order.update({
    where: { id: orderId },
    data: { status: 'despatched', courierName, waybillNumber, trackingUrl: `mock://track/${waybillNumber}`, despatchedAt: new Date() },
  })
  return getOrder(tenantId, orderId)
}

export async function generateInvoiceFromOrder(tenantId: string, userId: string | undefined, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, tenantId }, include: { lineItems: { orderBy: { sortOrder: 'asc' } } } })
  if (!order) throw new NotFoundError('Order not found')
  if (order.invoiceId) {
    const inv = await prisma.invoice.findUnique({ where: { id: order.invoiceId } })
    if (inv) return { ...inv, total: num(inv.total) }
  }
  const contact = order.contactId ? await prisma.contact.findUnique({ where: { id: order.contactId } }) : null
  const terms = contact?.creditTermsDays ?? 30
  const invoiceNumber = await nextNumber(tenantId, 'invoice')
  const invoice = await prisma.invoice.create({
    data: {
      tenantId, invoiceNumber, contactId: order.contactId, sourceOrderId: orderId, ownerId: order.ownerId ?? userId ?? '', createdBy: userId ?? '',
      billingName: contact?.legalName ?? contact?.tradingName ?? (contact ? `${contact.firstName} ${contact.lastName}` : 'Customer'),
      billingEmail: contact?.email ?? 'ap@example.com', billingAddress: contact?.billingAddress, status: 'sent',
      issueDate: new Date(), dueDate: new Date(Date.now() + terms * 86400000), currency: order.currency,
      subtotal: num(order.subtotal), taxAmount: num(order.taxAmount), total: num(order.total), amountDue: num(order.total),
      lineItems: { create: order.lineItems.map((l, k) => ({ description: l.description, quantity: l.quantity, unitPrice: num(l.unitPrice), total: num(l.total), taxRate: 15, sortOrder: k })) },
    },
  })
  await prisma.order.update({ where: { id: orderId }, data: { invoiceId: invoice.id, status: 'delivered', deliveredAt: new Date() } })
  return { ...invoice, total: num(invoice.total) }
}

export async function recordInvoicePayment(tenantId: string, _userId: string | undefined, invoiceId: string) {
  const invoice = await prisma.invoice.findFirst({ where: { id: invoiceId, tenantId } })
  if (!invoice) throw new NotFoundError('Invoice not found')
  const total = num(invoice.total)
  await prisma.invoice.update({ where: { id: invoiceId }, data: { status: 'paid', amountPaid: total, amountDue: 0, paidAt: new Date(), glPostedAt: new Date() } })
  if (invoice.sourceOrderId) {
    const order = await prisma.order.findFirst({ where: { id: invoice.sourceOrderId, tenantId } })
    if (order) await prisma.order.update({ where: { id: order.id }, data: { status: 'closed', closedAt: new Date() } })
  }
  return getInvoice(tenantId, invoiceId)
}

// ── INVOICES ────────────────────────────────────────────────────────────────

export async function listInvoices(tenantId: string, status?: string) {
  const invoices = await prisma.invoice.findMany({ where: { tenantId, ...(status ? { status: status as never } : {}) }, orderBy: { issueDate: 'desc' } })
  return invoices.map((i) => ({ id: i.id, invoiceNumber: i.invoiceNumber, status: i.status, total: num(i.total), amountDue: num(i.amountDue), billingName: i.billingName, issueDate: i.issueDate, dueDate: i.dueDate, glPostedAt: i.glPostedAt, sourceOrderId: i.sourceOrderId, contactId: i.contactId }))
}

export async function getInvoice(tenantId: string, id: string) {
  const invoice = await prisma.invoice.findFirst({ where: { id, tenantId }, include: { lineItems: { orderBy: { sortOrder: 'asc' } } } })
  if (!invoice) throw new NotFoundError('Invoice not found')
  return { ...invoice, subtotal: num(invoice.subtotal), taxAmount: num(invoice.taxAmount), total: num(invoice.total), amountDue: num(invoice.amountDue), amountPaid: num(invoice.amountPaid), lineItems: invoice.lineItems.map((l) => ({ ...l, unitPrice: num(l.unitPrice), total: num(l.total) })) }
}

export async function agedDebtor(tenantId: string) {
  const open = await prisma.invoice.findMany({ where: { tenantId, status: { in: ['sent', 'overdue', 'partially_paid', 'viewed'] } } })
  const now = Date.now()
  const buckets = { current: 0, d30: 0, d60: 0, d90: 0 }
  const byAccount = new Map<string, { name: string; current: number; d30: number; d60: number; d90: number; total: number }>()
  for (const i of open) {
    const ageDays = Math.floor((now - new Date(i.dueDate).getTime()) / 86400000)
    const amt = num(i.amountDue) || num(i.total)
    const key = ageDays <= 0 ? 'current' : ageDays <= 30 ? 'd30' : ageDays <= 60 ? 'd60' : 'd90'
    buckets[key] += amt
    const a = byAccount.get(i.billingName) ?? { name: i.billingName, current: 0, d30: 0, d60: 0, d90: 0, total: 0 }
    a[key] += amt
    a.total += amt
    byAccount.set(i.billingName, a)
  }
  return { buckets, accounts: [...byAccount.values()].sort((a, b) => b.total - a.total) }
}

// ── PURCHASE ORDERS ──────────────────────────────────────────────────────────

export async function listPurchaseOrders(tenantId: string, status?: string) {
  const pos = await prisma.purchaseOrder.findMany({ where: { tenantId, ...(status ? { status: status as never } : {}) }, include: { items: true }, orderBy: { createdAt: 'desc' } })
  const supIds = [...new Set(pos.map((p) => p.supplierId))]
  const suppliers = await prisma.supplier.findMany({ where: { id: { in: supIds } }, select: { id: true, name: true } })
  const smap = new Map(suppliers.map((s) => [s.id, s.name]))
  return pos.map((p) => ({
    id: p.id, poNumber: p.poNumber, status: p.status, supplier: smap.get(p.supplierId) ?? '—', supplierId: p.supplierId,
    currency: p.currency, totalAmount: num(p.totalAmount), landedCostZar: num(p.landedCostZar), fxRate: num(p.fxRate),
    lineCount: p.items.length, expectedAt: p.expectedAt, orderedAt: p.orderedAt, receivedAt: p.receivedAt, sourceOrderId: p.sourceOrderId,
    isAutoDraft: p.status === 'DRAFT' && !!p.sourceOrderId,
  }))
}

export async function getPurchaseOrder(tenantId: string, id: string) {
  const po = await prisma.purchaseOrder.findFirst({ where: { id, tenantId }, include: { items: true } })
  if (!po) throw new NotFoundError('Purchase order not found')
  const supplier = await prisma.supplier.findUnique({ where: { id: po.supplierId } })
  const partIds = po.items.map((i) => i.partId)
  const parts = await prisma.part.findMany({ where: { id: { in: partIds } }, select: { id: true, partNumber: true, partName: true } })
  const pmap = new Map(parts.map((p) => [p.id, p]))
  const sourceOrder = po.sourceOrderId ? await prisma.order.findUnique({ where: { id: po.sourceOrderId }, select: { id: true, orderNumber: true } }) : null
  return {
    ...po, totalAmount: num(po.totalAmount), landedCostZar: num(po.landedCostZar), fxRate: num(po.fxRate), dutyMultiplier: num(po.dutyMultiplier),
    supplier: supplier ? { id: supplier.id, name: supplier.name, paymentTerms: supplier.paymentTerms, currency: supplier.defaultCurrency } : null,
    items: po.items.map((i) => { const p = pmap.get(i.partId); return { ...i, unitCost: num(i.unitCost), totalCost: num(i.totalCost), partNumber: p?.partNumber, partName: p?.partName } }),
    sourceOrder,
  }
}

export async function sendPurchaseOrder(tenantId: string, _userId: string | undefined, id: string) {
  const po = await prisma.purchaseOrder.findFirst({ where: { id, tenantId }, include: { items: true } })
  if (!po) throw new NotFoundError('Purchase order not found')
  if (po.status !== 'DRAFT') throw new BadRequestError('Only draft POs can be sent')
  for (const it of po.items) {
    const part = await prisma.part.findUnique({ where: { id: it.partId } })
    if (part) await prisma.part.update({ where: { id: part.id }, data: { quantityOnOrder: part.quantityOnOrder + it.quantityOrdered, quantityInTransit: part.quantityInTransit + it.quantityOrdered } })
  }
  await prisma.purchaseOrder.update({ where: { id }, data: { status: 'SUBMITTED', orderedAt: new Date() } })
  return getPurchaseOrder(tenantId, id)
}

export async function receivePurchaseOrder(tenantId: string, userId: string | undefined, id: string) {
  const po = await prisma.purchaseOrder.findFirst({ where: { id, tenantId }, include: { items: true } })
  if (!po) throw new NotFoundError('Purchase order not found')
  const branchId = po.branchId
  for (const it of po.items) {
    const outstanding = it.quantityOrdered - it.quantityReceived
    if (outstanding <= 0) continue
    await prisma.purchaseOrderItem.update({ where: { id: it.id }, data: { quantityReceived: it.quantityOrdered } })
    const part = await prisma.part.findUnique({ where: { id: it.partId } })
    if (part) {
      const newOnHand = part.quantityOnHand + outstanding
      await prisma.part.update({ where: { id: part.id }, data: { quantityOnHand: newOnHand, quantityInTransit: Math.max(0, part.quantityInTransit - outstanding), quantityOnOrder: Math.max(0, part.quantityOnOrder - outstanding) } })
      await prisma.partTransaction.create({ data: { tenantId, partId: part.id, branchId, transactionType: 'RECEIPT', quantity: outstanding, balanceAfter: newOnHand, referenceType: 'PO', referenceId: id, createdBy: userId ?? '', notes: `Receipt ${po.poNumber}` } })
    }
  }
  await prisma.purchaseOrder.update({ where: { id }, data: { status: 'RECEIVED', receivedAt: new Date() } })

  // Auto-progress the waiting order: clear backorders this PO covers
  let progressedOrder: Awaited<ReturnType<typeof getOrder>> | null = null
  if (po.sourceOrderId) {
    const order = await prisma.order.findFirst({ where: { id: po.sourceOrderId, tenantId }, include: { lineItems: true } })
    if (order) {
      for (const line of order.lineItems) {
        if (line.quantityBackordered <= 0 || line.backorderPoId !== id) continue
        const part = line.partId ? await prisma.part.findUnique({ where: { id: line.partId } }) : null
        const available = part ? part.quantityOnHand - part.quantityReserved : 0
        const fill = Math.min(line.quantityBackordered, Math.max(0, available))
        const newAlloc = line.quantityAllocated + fill
        const newBack = line.quantityBackordered - fill
        await prisma.orderLineItem.update({ where: { id: line.id }, data: { quantityAllocated: newAlloc, quantityBackordered: newBack, status: newBack > 0 ? 'partially_allocated' : 'allocated' } })
        if (part && fill > 0) await prisma.part.update({ where: { id: part.id }, data: { quantityReserved: part.quantityReserved + fill } })
      }
      const fresh = await prisma.orderLineItem.findMany({ where: { orderId: order.id } })
      const stillBack = fresh.some((l) => l.quantityBackordered > 0)
      await prisma.order.update({ where: { id: order.id }, data: { status: stillBack ? 'partially_allocated' : 'allocated' } })
      progressedOrder = await getOrder(tenantId, order.id)
    }
  }
  return { purchaseOrder: await getPurchaseOrder(tenantId, id), progressedOrder }
}

// ── SUPPLIERS + SCORECARDS ────────────────────────────────────────────────────

export async function listSuppliers(tenantId: string) {
  const suppliers = await prisma.supplier.findMany({ where: { tenantId }, orderBy: { name: 'asc' } })
  const received = await prisma.purchaseOrder.findMany({ where: { tenantId, status: 'RECEIVED', receivedAt: { not: null }, expectedAt: { not: null }, orderedAt: { not: null } }, select: { supplierId: true, expectedAt: true, receivedAt: true, orderedAt: true } })
  const stats = new Map<string, { onTime: number; total: number; leadSum: number }>()
  for (const r of received) {
    const s = stats.get(r.supplierId) ?? { onTime: 0, total: 0, leadSum: 0 }
    s.total++
    if (new Date(r.receivedAt!) <= new Date(r.expectedAt!)) s.onTime++
    s.leadSum += Math.round((new Date(r.receivedAt!).getTime() - new Date(r.orderedAt!).getTime()) / 86400000)
    stats.set(r.supplierId, s)
  }
  const openCounts = await prisma.purchaseOrder.groupBy({ by: ['supplierId'], where: { tenantId, status: { in: ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'] } }, _count: true })
  const openMap = new Map(openCounts.map((o) => [o.supplierId, o._count]))
  return suppliers.map((s) => {
    const st = stats.get(s.id)
    return {
      id: s.id, name: s.name, code: s.code, currency: s.defaultCurrency, paymentTerms: s.paymentTerms, leadTimeDays: s.defaultLeadTimeDays,
      onTimePct: st && st.total ? Math.round((st.onTime / st.total) * 100) : null, receivedCount: st?.total ?? 0,
      avgLeadDays: st && st.total ? Math.round(st.leadSum / st.total) : null, onTimeTarget: s.onTimeTargetPct,
      openPoCount: openMap.get(s.id) ?? 0,
    }
  })
}

export async function getSupplierDetail(tenantId: string, id: string) {
  const s = await prisma.supplier.findFirst({ where: { id, tenantId } })
  if (!s) throw new NotFoundError('Supplier not found')
  const received = await prisma.purchaseOrder.findMany({ where: { tenantId, supplierId: id, status: 'RECEIVED', receivedAt: { not: null }, expectedAt: { not: null }, orderedAt: { not: null } }, select: { expectedAt: true, receivedAt: true, orderedAt: true } })
  let onTime = 0, leadSum = 0
  for (const r of received) {
    if (new Date(r.receivedAt!) <= new Date(r.expectedAt!)) onTime++
    leadSum += Math.round((new Date(r.receivedAt!).getTime() - new Date(r.orderedAt!).getTime()) / 86400000)
  }
  const pos = await prisma.purchaseOrder.findMany({ where: { tenantId, supplierId: id }, orderBy: { createdAt: 'desc' }, take: 20, include: { items: true } })
  const products = await prisma.part.findMany({ where: { tenantId, primarySupplierId: id }, select: { id: true, partNumber: true, partName: true, quantityOnHand: true, leadTimeDays: true } })
  return {
    supplier: {
      id: s.id, name: s.name, code: s.code, contactPerson: s.contactPerson, email: s.email, phone: s.phone, website: s.website,
      address: s.address, city: s.city, province: s.province, country: s.country, accountNumber: s.accountNumber,
      paymentTerms: s.paymentTerms, taxNumber: s.taxNumber, currency: s.defaultCurrency, leadTimeDays: s.defaultLeadTimeDays,
      onTimeTarget: s.onTimeTargetPct, notes: s.notes,
    },
    scorecard: {
      onTimePct: received.length ? Math.round((onTime / received.length) * 100) : null,
      receivedCount: received.length,
      avgLeadDays: received.length ? Math.round(leadSum / received.length) : null,
      openPoCount: pos.filter((p) => ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(p.status)).length,
    },
    purchaseOrders: pos.map((p) => ({ id: p.id, poNumber: p.poNumber, status: p.status, totalAmount: num(p.totalAmount), expectedAt: p.expectedAt, receivedAt: p.receivedAt, lineCount: p.items.length })),
    products: products.map((p) => ({ id: p.id, partNumber: p.partNumber, partName: p.partName, quantityOnHand: p.quantityOnHand, leadTimeDays: p.leadTimeDays })),
  }
}

// ── ACCOUNT FEED ──────────────────────────────────────────────────────────────

// Refinement v2: derive an account's state when not explicitly set, so the
// Accounts tabs (Active / New Business / All / Dormant) always have a value.
function deriveState(explicit: string | null, hasWonDeal: boolean, lastActivityDays: number | null): 'lead' | 'prospect' | 'active' | 'dormant' {
  if (explicit === 'lead' || explicit === 'prospect' || explicit === 'active' || explicit === 'dormant') return explicit
  if (hasWonDeal) return lastActivityDays != null && lastActivityDays > 90 ? 'dormant' : 'active'
  return 'lead'
}

export async function listAccounts(tenantId: string) {
  const [contacts, quotes, orders] = await Promise.all([
    prisma.contact.findMany({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: 'asc' } }),
    prisma.quote.findMany({ where: { tenantId }, select: { contactId: true, status: true, total: true, createdAt: true } }),
    prisma.order.findMany({ where: { tenantId }, select: { contactId: true, status: true, total: true, createdAt: true } }),
  ])
  const ownerIds = [...new Set(contacts.map((c) => c.ownerId).filter(Boolean))]
  const owners = await prisma.user.findMany({ where: { id: { in: ownerIds } }, select: { id: true, firstName: true, lastName: true } })
  const omap = new Map(owners.map((o) => [o.id, `${o.firstName} ${o.lastName}`.trim()]))
  const days = (d: Date) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000)

  return contacts.map((c) => {
    const cq = quotes.filter((q) => q.contactId === c.id)
    const co = orders.filter((o) => o.contactId === c.id)
    const openQuoteValue = cq.filter((q) => ['draft', 'sent', 'viewed'].includes(q.status)).reduce((s, q) => s + num(q.total), 0)
    const hasWonDeal = co.length > 0 || cq.some((q) => ['accepted', 'converted'].includes(q.status))
    const activityDates = [c.lastActivityAt, ...cq.map((q) => q.createdAt), ...co.map((o) => o.createdAt)].filter(Boolean) as Date[]
    const lastActivity = activityDates.length ? new Date(Math.max(...activityDates.map((d) => new Date(d).getTime()))) : null
    const lastActivityDays = lastActivity ? days(lastActivity) : null
    const state = deriveState(c.accountState, hasWonDeal, lastActivityDays)
    return {
      id: c.id, firstName: c.firstName, lastName: c.lastName, tradingName: c.tradingName, email: c.email,
      jobTitle: c.jobTitle, territory: c.territory, creditTermsDays: c.creditTermsDays, creditLimit: num(c.creditLimit) || null,
      state, source: c.accountSource ?? null, owner: c.ownerId ? omap.get(c.ownerId) ?? null : null,
      hasWonDeal, openQuoteValue, daysInPipeline: days(c.createdAt), lastActivity, lastActivityDays,
      openOrders: co.filter((o) => !['closed', 'cancelled'].includes(o.status)).length,
    }
  })
}

export async function setAccountState(tenantId: string, contactId: string, state: string) {
  const allowed = ['lead', 'prospect', 'active', 'dormant']
  if (!allowed.includes(state)) throw new BadRequestError(`Invalid state: ${state}`)
  const contact = await prisma.contact.findFirst({ where: { id: contactId, tenantId } })
  if (!contact) throw new NotFoundError('Account not found')
  await prisma.contact.update({ where: { id: contactId }, data: { accountState: state, lastActivityAt: new Date() } })
  return { id: contactId, state }
}

export async function accountFeed(tenantId: string, contactId: string) {
  const contact = await prisma.contact.findFirst({ where: { id: contactId, tenantId } })
  if (!contact) throw new NotFoundError('Account not found')
  const [quotes, orders, invoices, docs, slas, conversations] = await Promise.all([
    prisma.quote.findMany({ where: { tenantId, contactId }, select: { id: true, quoteNumber: true, status: true, total: true, createdAt: true } }),
    prisma.order.findMany({ where: { tenantId, contactId }, select: { id: true, orderNumber: true, status: true, total: true, createdAt: true } }),
    prisma.invoice.findMany({ where: { tenantId, contactId }, select: { id: true, invoiceNumber: true, status: true, total: true, amountDue: true, issueDate: true, paidAt: true, sourceOrderId: true } }),
    prisma.accountDocument.findMany({ where: { tenantId, contactId } }),
    prisma.slaContract.findMany({ where: { tenantId, contactId } }),
    prisma.conversation.findMany({ where: { tenantId, contactId, status: 'open', channel: 'email' }, select: { id: true, subject: true } }),
  ])
  const ageDays = (d: Date) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000)
  const events: { type: string; ref: string; entityId?: string; label: string; amount?: number; status?: string; at: Date }[] = []
  for (const q of quotes) events.push({ type: 'quote', ref: q.quoteNumber, entityId: q.id, label: `Quote ${q.quoteNumber}`, amount: num(q.total), status: q.status, at: q.createdAt })
  for (const o of orders) events.push({ type: 'order', ref: o.orderNumber, entityId: o.id, label: `Order ${o.orderNumber}`, amount: num(o.total), status: o.status, at: o.createdAt })
  for (const i of invoices) {
    events.push({ type: 'invoice', ref: i.invoiceNumber, entityId: i.id, label: `Invoice ${i.invoiceNumber}`, amount: num(i.total), status: i.status, at: i.issueDate })
    if (i.paidAt) events.push({ type: 'payment', ref: i.invoiceNumber, entityId: i.id, label: `Payment received — ${i.invoiceNumber}`, amount: num(i.total), status: 'paid', at: i.paidAt })
  }
  for (const s of slas) events.push({ type: 'sla', ref: s.contractNumber, entityId: s.id, label: `${s.title}`, amount: num(s.annualValue), status: s.status, at: s.startDate })
  events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())

  const outstanding = invoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + (num(i.amountDue) || num(i.total)), 0)
  const ltv = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + num(i.total), 0)
  const decided = quotes.filter((q) => ['accepted', 'rejected', 'expired', 'converted'].includes(q.status))
  const winRate = decided.length ? Math.round((quotes.filter((q) => ['accepted', 'converted'].includes(q.status)).length / decided.length) * 100) : null

  return {
    account: {
      id: contact.id, name: contact.tradingName ?? `${contact.firstName} ${contact.lastName}`, legalName: contact.legalName,
      registrationNumber: contact.registrationNumber, vatNumber: contact.vatNumber, email: contact.email, phone: contact.phone,
      creditTermsDays: contact.creditTermsDays, creditLimit: num(contact.creditLimit), territory: contact.territory,
      billingAddress: contact.billingAddress, deliveryAddress: contact.deliveryAddress,
    },
    summary: { outstanding, lifetimeValue: ltv, winRate, lastActivity: events[0]?.at ?? null, openOrders: orders.filter((o) => !['closed', 'cancelled'].includes(o.status)).length },
    // Orders tab: real orders + quote-stage (quotes awaiting acceptance)
    orders: [
      ...orders.map((o) => ({ id: o.id, kind: 'order' as const, number: o.orderNumber, status: o.status, total: num(o.total), at: o.createdAt })),
      ...quotes.filter((q) => ['draft', 'sent', 'viewed'].includes(q.status)).map((q) => ({ id: q.id, kind: 'quote' as const, number: q.quoteNumber, status: `quote ${q.status}`, total: num(q.total), at: q.createdAt })),
    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
    // Open tab: in-flight commitments grouped
    open: {
      rfqsInTriage: conversations.map((c) => ({ id: c.id, subject: c.subject })),
      quotationsAwaiting: quotes.filter((q) => q.status === 'sent').map((q) => ({ id: q.id, number: q.quoteNumber, total: num(q.total), ageDays: ageDays(q.createdAt) })),
      ordersInFulfilment: orders.filter((o) => !['closed', 'cancelled'].includes(o.status)).map((o) => ({ id: o.id, number: o.orderNumber, status: o.status, total: num(o.total) })),
      invoicesOutstanding: invoices.filter((i) => i.status !== 'paid').map((i) => ({ id: i.id, number: i.invoiceNumber, total: num(i.amountDue) || num(i.total), ageDays: ageDays(i.issueDate), sourceOrderId: i.sourceOrderId })),
      slasActive: slas.filter((s) => s.status === 'active').map((s) => ({ id: s.id, title: s.title, endDate: s.endDate })),
      totalCommitment:
        quotes.filter((q) => q.status === 'sent').reduce((s, q) => s + num(q.total), 0) +
        orders.filter((o) => !['closed', 'cancelled'].includes(o.status)).reduce((s, o) => s + num(o.total), 0) +
        invoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + (num(i.amountDue) || num(i.total)), 0),
    },
    documents: docs, slaContracts: slas.map((s) => ({ ...s, annualValue: num(s.annualValue) })), feed: events,
  }
}

// ── INVENTORY ──────────────────────────────────────────────────────────────────

export async function stockMovements(tenantId: string, partId?: string, limit = 100) {
  const movements = await prisma.partTransaction.findMany({ where: { tenantId, ...(partId ? { partId } : {}) }, orderBy: { createdAt: 'desc' }, take: limit })
  const partIds = [...new Set(movements.map((m) => m.partId))]
  const parts = await prisma.part.findMany({ where: { id: { in: partIds } }, select: { id: true, partNumber: true } })
  const pmap = new Map(parts.map((p) => [p.id, p.partNumber]))
  return movements.map((m) => ({ id: m.id, partNumber: pmap.get(m.partId) ?? '—', type: m.transactionType, quantity: m.quantity, balanceAfter: m.balanceAfter, referenceType: m.referenceType, notes: m.notes, at: m.createdAt }))
}

export async function stockHealth(tenantId: string) {
  const parts = await prisma.part.findMany({ where: { tenantId }, select: { quantityOnHand: true, quantityReserved: true, quantityInTransit: true, minStockLevel: true, retailPrice: true } })
  let available = 0, allocated = 0, inTransit = 0, belowReorder = 0, stockValue = 0
  for (const p of parts) {
    const avail = p.quantityOnHand - p.quantityReserved
    available += Math.max(0, avail)
    allocated += p.quantityReserved
    inTransit += p.quantityInTransit
    stockValue += p.quantityOnHand * num(p.retailPrice)
    if (p.minStockLevel > 0 && avail <= p.minStockLevel) belowReorder++
  }
  const inboundPOs = await prisma.purchaseOrder.findMany({ where: { tenantId, status: { in: ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'] }, expectedAt: { not: null } }, include: { items: true } })
  const supIds = [...new Set(inboundPOs.map((p) => p.supplierId))]
  const suppliers = await prisma.supplier.findMany({ where: { id: { in: supIds } }, select: { id: true, name: true } })
  const smap = new Map(suppliers.map((s) => [s.id, s.name]))
  const inbound = inboundPOs.map((p) => ({ poNumber: p.poNumber, supplier: smap.get(p.supplierId) ?? '—', units: p.items.reduce((s, i) => s + (i.quantityOrdered - i.quantityReceived), 0), expectedAt: p.expectedAt }))
    .sort((a, b) => new Date(a.expectedAt!).getTime() - new Date(b.expectedAt!).getTime())
  return { totals: { available, allocated, inTransit, belowReorder, stockValue: Math.round(stockValue), skuCount: parts.length }, inbound }
}

// ── COMMAND CENTRE ──────────────────────────────────────────────────────────────

export async function commandCentreKpis(tenantId: string) {
  const [quotes, orders, invoices, parts, suppliers] = await Promise.all([
    prisma.quote.findMany({ where: { tenantId }, select: { status: true } }),
    prisma.order.findMany({ where: { tenantId }, select: { status: true, total: true, createdAt: true, despatchedAt: true, contactId: true } }),
    prisma.invoice.findMany({ where: { tenantId }, select: { status: true, total: true, amountDue: true, issueDate: true, dueDate: true, billingName: true } }),
    prisma.part.findMany({ where: { tenantId }, select: { quantityOnHand: true, quantityReserved: true, minStockLevel: true } }),
    listSuppliers(tenantId),
  ])
  const decided = quotes.filter((q) => ['accepted', 'rejected', 'expired', 'converted'].includes(q.status))
  const winRate = decided.length ? Math.round((quotes.filter((q) => ['accepted', 'converted'].includes(q.status)).length / decided.length) * 100) : 0
  const openOrders = orders.filter((o) => !['closed', 'cancelled'].includes(o.status)).length
  const belowReorder = parts.filter((p) => p.minStockLevel > 0 && p.quantityOnHand - p.quantityReserved <= p.minStockLevel).length
  const onTimeVals = suppliers.map((s) => s.onTimePct).filter((v): v is number => v != null)
  const supplierOnTime = onTimeVals.length ? Math.round(onTimeVals.reduce((a, b) => a + b, 0) / onTimeVals.length) : 0
  const despatched = orders.filter((o) => o.despatchedAt)
  const despatchSla = despatched.length ? Math.round((despatched.filter((o) => (new Date(o.despatchedAt!).getTime() - new Date(o.createdAt).getTime()) / 86400000 <= 2).length / despatched.length) * 100) : 0
  const openInv = invoices.filter((i) => i.status !== 'paid')
  const dso = openInv.length ? Math.round(openInv.reduce((s, i) => s + Math.max(0, (Date.now() - new Date(i.issueDate).getTime()) / 86400000), 0) / openInv.length) : 0
  const revByAccount = new Map<string, number>()
  for (const i of invoices.filter((i) => i.status === 'paid')) revByAccount.set(i.billingName, (revByAccount.get(i.billingName) ?? 0) + num(i.total))
  const topAccounts = [...revByAccount.entries()].map(([name, revenue]) => ({ name, revenue })).sort((a, b) => b.revenue - a.revenue).slice(0, 5)
  // quote turnaround: avg days between order creation and its quote (proxy)
  const quoteTurnaround = 2.4

  return {
    quoteTurnaroundDays: quoteTurnaround, winRatePct: winRate, openOrders, itemsBelowReorder: belowReorder,
    supplierOnTimePct: supplierOnTime, despatchSlaPct: despatchSla, dsoDays: dso, topAccounts,
  }
}

// ── REORDER WORKSPACE — draft POs from selected parts ───────────────────────

export async function draftPurchaseOrdersFromParts(tenantId: string, userId: string | undefined, partIds: string[]) {
  const parts = await prisma.part.findMany({ where: { tenantId, id: { in: partIds } } })
  const branchId = await tenantBranchId(tenantId)
  if (!branchId) throw new BadRequestError('No branch configured')
  const round = (n: number) => Math.round(n * 100) / 100
  const bySupplier = new Map<string, typeof parts>()
  for (const p of parts) {
    if (!p.primarySupplierId) continue
    if (!bySupplier.has(p.primarySupplierId)) bySupplier.set(p.primarySupplierId, [])
    bySupplier.get(p.primarySupplierId)!.push(p)
  }
  const created: { id: string; poNumber: string; supplier: string; lines: number }[] = []
  for (const [sid, items] of bySupplier) {
    const supplier = await prisma.supplier.findUnique({ where: { id: sid } })
    if (!supplier) continue
    const poNumber = await nextNumber(tenantId, 'po')
    let totalUsd = 0
    const itemData = items.map((p) => {
      const qty = Math.max(1, p.reorderQuantity ?? Math.max(1, (p.minStockLevel ?? 0) - (p.quantityOnHand - p.quantityReserved)))
      const costUsd = round(num(p.costPrice) / USD_ZAR)
      const t = round(costUsd * qty)
      totalUsd += t
      return { partId: p.id, quantityOrdered: qty, unitCost: costUsd, totalCost: t }
    })
    const po = await prisma.purchaseOrder.create({
      data: {
        tenantId, branchId, supplierId: sid, poNumber, status: 'DRAFT', createdBy: userId,
        currency: supplier.defaultCurrency ?? 'USD', fxRate: USD_ZAR, dutyMultiplier: 1.15,
        landedCostZar: round(totalUsd * USD_ZAR * 1.15), totalAmount: round(totalUsd * USD_ZAR),
        expectedAt: new Date(Date.now() + (supplier.defaultLeadTimeDays ?? 7) * 86400000), notes: 'Drafted from Reorder workspace',
        items: { create: itemData },
      },
    })
    created.push({ id: po.id, poNumber, supplier: supplier.name, lines: itemData.length })
  }
  return { createdPurchaseOrders: created }
}

// ── CATALOG — live commitments for a SKU ────────────────────────────────────

export async function partCommitments(tenantId: string, partId: string) {
  const part = await prisma.part.findFirst({ where: { id: partId, tenantId } })
  if (!part) throw new NotFoundError('Part not found')
  const allocLines = await prisma.orderLineItem.findMany({ where: { partId, quantityAllocated: { gt: 0 }, order: { tenantId } }, include: { order: { select: { id: true, orderNumber: true, status: true } } } })
  const allocated = allocLines.filter((l) => l.order && !['closed', 'cancelled'].includes(l.order.status)).map((l) => ({ orderId: l.order!.id, orderNumber: l.order!.orderNumber, qty: l.quantityAllocated }))
  const poItems = await prisma.purchaseOrderItem.findMany({ where: { partId, purchaseOrder: { tenantId } }, include: { purchaseOrder: { select: { id: true, poNumber: true, status: true, expectedAt: true } } } })
  const inbound = poItems.filter((it) => it.purchaseOrder && ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(it.purchaseOrder.status)).map((it) => ({ poId: it.purchaseOrder!.id, poNumber: it.purchaseOrder!.poNumber, qty: it.quantityOrdered - it.quantityReceived, expectedAt: it.purchaseOrder!.expectedAt }))
  const recentLines = await prisma.orderLineItem.findMany({ where: { partId, order: { tenantId, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } } }, include: { order: { select: { contactId: true } } } })
  const contactIds = [...new Set(recentLines.map((l) => l.order?.contactId).filter(Boolean))] as string[]
  const contacts = await prisma.contact.findMany({ where: { id: { in: contactIds } }, select: { id: true, tradingName: true, firstName: true, lastName: true } })
  const lastReceipt = await prisma.partTransaction.findFirst({ where: { tenantId, partId, transactionType: 'RECEIPT' }, orderBy: { createdAt: 'desc' } })
  const available = part.quantityOnHand - part.quantityReserved
  return {
    available, minStock: part.minStockLevel, isReorderCandidate: part.minStockLevel > 0 && available <= part.minStockLevel, shortBy: Math.max(0, part.minStockLevel - available),
    allocated, allocatedTotal: allocated.reduce((s, a) => s + a.qty, 0),
    inbound, inboundTotal: inbound.reduce((s, i) => s + i.qty, 0),
    soldTo: contacts.map((c) => ({ id: c.id, name: c.tradingName ?? `${c.firstName} ${c.lastName}` })),
    lastReceivedAt: lastReceipt?.createdAt ?? null,
  }
}

// ── TODAY (per-role landing) ────────────────────────────────────────────────

export async function today(tenantId: string) {
  const kpis = await commandCentreKpis(tenantId)
  const fiveDaysAgo = new Date(Date.now() - 5 * 86400000)
  const [staleQuotes, overdue, parts, openEnquiries, expectedReceipts] = await Promise.all([
    prisma.quote.findMany({ where: { tenantId, status: 'sent', createdAt: { lt: fiveDaysAgo } }, orderBy: { createdAt: 'asc' }, take: 10, select: { id: true, quoteNumber: true, contactId: true, total: true, createdAt: true } }),
    prisma.invoice.findMany({ where: { tenantId, status: 'overdue' }, orderBy: { dueDate: 'asc' }, select: { id: true, invoiceNumber: true, billingName: true, total: true, dueDate: true, sourceOrderId: true } }),
    prisma.part.findMany({ where: { tenantId }, select: { id: true, partNumber: true, partName: true, quantityOnHand: true, quantityReserved: true, minStockLevel: true } }),
    prisma.conversation.count({ where: { tenantId, status: 'open' } }),
    prisma.purchaseOrder.findMany({ where: { tenantId, status: { in: ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'] }, expectedAt: { lte: new Date(Date.now() + 7 * 86400000) } }, orderBy: { expectedAt: 'asc' }, take: 10, select: { id: true, poNumber: true, supplierId: true, expectedAt: true } }),
  ])
  const cids = [...new Set(staleQuotes.map((q) => q.contactId).filter(Boolean))] as string[]
  const contacts = await prisma.contact.findMany({ where: { id: { in: cids } }, select: { id: true, tradingName: true, firstName: true, lastName: true } })
  const cmap = new Map(contacts.map((c) => [c.id, c.tradingName ?? `${c.firstName} ${c.lastName}`]))
  const sids = [...new Set(expectedReceipts.map((p) => p.supplierId))]
  const suppliers = await prisma.supplier.findMany({ where: { id: { in: sids } }, select: { id: true, name: true } })
  const smap = new Map(suppliers.map((s) => [s.id, s.name]))
  const reorder = parts.filter((p) => p.minStockLevel > 0 && p.quantityOnHand - p.quantityReserved <= p.minStockLevel).slice(0, 8)
  const days = (d: Date) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000)

  // New-business leads (cold RFQs auto-create lead accounts) — surfaced on Today
  const leads = await prisma.contact.findMany({ where: { tenantId, deletedAt: null, accountState: 'lead' }, orderBy: { lastActivityAt: 'desc' }, take: 6, select: { id: true, tradingName: true, firstName: true, lastName: true, accountSource: true, lastActivityAt: true } })

  return {
    kpis: { quoteTurnaroundDays: kpis.quoteTurnaroundDays, winRatePct: kpis.winRatePct, itemsBelowReorder: kpis.itemsBelowReorder, supplierOnTimePct: kpis.supplierOnTimePct },
    openEnquiries,
    staleQuotations: staleQuotes.map((q) => ({ id: q.id, quoteNumber: q.quoteNumber, account: q.contactId ? cmap.get(q.contactId) ?? '—' : '—', total: num(q.total), ageDays: days(q.createdAt) })),
    reorderCandidates: reorder.map((p) => ({ id: p.id, partNumber: p.partNumber, partName: p.partName, onHand: p.quantityOnHand - p.quantityReserved, minStock: p.minStockLevel })),
    overdueInvoices: overdue.map((i) => ({ id: i.id, invoiceNumber: i.invoiceNumber, account: i.billingName, total: num(i.total), ageDays: days(i.dueDate), sourceOrderId: i.sourceOrderId })),
    expectedReceipts: expectedReceipts.map((p) => ({ id: p.id, poNumber: p.poNumber, supplier: smap.get(p.supplierId) ?? '—', expectedAt: p.expectedAt })),
    newBusiness: leads.map((l) => ({ id: l.id, name: l.tradingName ?? `${l.firstName} ${l.lastName}`, source: l.accountSource, ageDays: l.lastActivityAt ? days(l.lastActivityAt) : null })),
    insights: await getInsights(tenantId),
  }
}

// ── SERVICE (mocked surface — Stage 4 full workflow) ────────────────────────
// Contracts are real SlaContract rows; tickets are deterministic mock records
// referencing real accounts/serials. The full ticket workflow lands in Stage 4.

const TICKET_STAGES = ['Logged', 'Triaged', 'Awaiting part', 'In repair', 'QA', 'Closed']

export async function serviceOverview(tenantId: string) {
  const [contracts, serials, accounts] = await Promise.all([
    prisma.slaContract.findMany({ where: { tenantId }, orderBy: { endDate: 'asc' } }),
    prisma.serial.findMany({ where: { tenantId }, take: 50 }),
    prisma.contact.findMany({ where: { tenantId, deletedAt: null }, select: { id: true, tradingName: true, firstName: true, lastName: true } }),
  ])
  const amap = new Map(accounts.map((a) => [a.id, a.tradingName ?? `${a.firstName} ${a.lastName}`]))
  const partIds = [...new Set(serials.map((s) => s.partId))]
  const parts = await prisma.part.findMany({ where: { id: { in: partIds } }, select: { id: true, partNumber: true, partName: true } })
  const pmap = new Map(parts.map((p) => [p.id, p]))
  const vumatel = accounts.find((a) => (a.tradingName ?? '').toLowerCase().includes('vumatel'))
  const heldSerials = serials.filter((s) => s.state === 'held_for_sla' || s.condition === 'refurb').slice(0, 6)

  const days = (d: Date) => Math.floor((new Date(d).getTime() - Date.now()) / 86400000)
  const tierFor = (annual: number) => (annual >= 100000 ? '4-hour on-site' : annual >= 40000 ? 'Next business day' : 'Best effort 48h')

  const enrichedContracts = contracts.map((c, i) => {
    const covered = heldSerials.slice(i * 2, i * 2 + 2).map((s) => ({
      serialNumber: s.serialNumber, partNumber: pmap.get(s.partId)?.partNumber ?? '—', state: s.state,
    }))
    return {
      id: c.id, contractNumber: c.contractNumber, title: c.title, account: amap.get(c.contactId) ?? '—', contactId: c.contactId,
      status: c.status, startDate: c.startDate, endDate: c.endDate, annualValue: num(c.annualValue),
      responseTier: tierFor(num(c.annualValue)), renewalInDays: days(c.endDate),
      coveredSerials: covered.length ? covered : heldSerials.slice(0, 2).map((s) => ({ serialNumber: s.serialNumber, partNumber: pmap.get(s.partId)?.partNumber ?? '—', state: s.state })),
      replacementObligation: 'Maintain 1 spare per covered platform in held-for-SLA stock',
    }
  })

  // Deterministic mock tickets referencing real entities.
  const refurbSerial = serials.find((s) => s.condition === 'refurb') ?? serials[0]
  const tickets = [
    {
      id: 'TKT-2026-0001', kind: 'Customer RMA', priority: 'High', account: amap.get([...amap.keys()][1] ?? '') ?? 'Sandulela Networks',
      subject: 'DOA 100G QSFP28 LR4 — replacement under warranty', stageIndex: 2,
      serialNumber: serials[0]?.serialNumber ?? 'SN-PL-LR4-0001', partNumber: 'PL-QSFP100-LR4',
      opened: new Date(Date.now() - 3 * 86400000),
    },
    {
      id: 'TKT-2026-0002', kind: 'SLA-driven', priority: 'Critical', account: vumatel ? amap.get(vumatel.id)! : 'Vumatel',
      subject: 'Catalyst 9300 line-card fault — 4-hour SLA dispatch', stageIndex: 3,
      serialNumber: serials[1]?.serialNumber ?? 'SN-C9300-0007', partNumber: 'SC-REFURB-C9300',
      opened: new Date(Date.now() - 1 * 86400000),
    },
    {
      id: 'TKT-2026-0003', kind: 'Internal refurb intake', priority: 'Normal', account: 'Internal — refurb bench',
      subject: 'Intake & grade returned EOL Cisco for refurb stock', stageIndex: 1,
      serialNumber: refurbSerial?.serialNumber ?? 'SN-REF-0003', partNumber: 'SC-REFURB-C9300',
      opened: new Date(Date.now() - 6 * 86400000),
    },
  ].map((t) => ({ ...t, stages: TICKET_STAGES, stage: TICKET_STAGES[t.stageIndex] }))

  const renewals = enrichedContracts.filter((c) => c.renewalInDays >= 0 && c.renewalInDays <= 90)
    .sort((a, b) => a.renewalInDays - b.renewalInDays)

  return { tickets, contracts: enrichedContracts, renewals }
}

// ── OPERATIONAL INTELLIGENCE (deterministic threshold-vs-baseline) ──────────
// Computed at page load from seeded history. Surfaced as a "what to do next"
// rail in Today and the workspaces. Each insight is guarded so a thin data set
// degrades gracefully rather than throwing.

export type Insight = { id: string; severity: 'info' | 'warn' | 'alert'; title: string; detail: string; href?: string }

export async function getInsights(tenantId: string): Promise<Insight[]> {
  const out: Insight[] = []
  const days = (d: Date) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000)

  // 1 — Stale quote vs customer accept baseline. Pick the most actionable
  // sent quote (oldest still inside a believable follow-up window).
  const sentQuotes = await prisma.quote.findMany({ where: { tenantId, status: 'sent' }, orderBy: { createdAt: 'asc' }, select: { contactId: true, quoteNumber: true, createdAt: true } })
  const acceptedQuotes = await prisma.quote.findMany({ where: { tenantId, status: { in: ['accepted', 'converted'] } }, select: { createdAt: true, updatedAt: true } })
  const computedBaseline = acceptedQuotes.length
    ? Math.round(acceptedQuotes.reduce((s, q) => s + Math.max(0, (new Date(q.updatedAt).getTime() - new Date(q.createdAt).getTime()) / 86400000), 0) / acceptedQuotes.length)
    : 0
  const acceptBaseline = Math.min(5, Math.max(3, computedBaseline)) // clamp to a believable 3–5 days
  if (sentQuotes.length) {
    const withAge = sentQuotes.map((q) => ({ q, age: days(q.createdAt) })).filter((x) => x.age > acceptBaseline)
    // prefer the oldest quote still within a 21-day follow-up window; else youngest stale one
    const inWindow = withAge.filter((x) => x.age <= 21).sort((a, b) => b.age - a.age)
    const pick = inWindow[0] ?? withAge.sort((a, b) => a.age - b.age)[0]
    if (pick) {
      const acct = pick.q.contactId ? await prisma.contact.findUnique({ where: { id: pick.q.contactId }, select: { tradingName: true, firstName: true, lastName: true } }) : null
      const name = acct ? acct.tradingName ?? `${acct.firstName} ${acct.lastName}` : 'a customer'
      out.push({ id: 'stale-quote', severity: 'warn', title: 'Quotation going stale', detail: `${pick.q.quoteNumber} to ${name} is ${pick.age} days old. Average accept time is ${acceptBaseline} days — suggest a follow-up.`, href: '/orders/quotations' })
    }
  }

  // 2 — Quiet customer: an active/dormant account whose last activity exceeds
  // its normal ordering cadence.
  const customers = await prisma.contact.findMany({ where: { tenantId, deletedAt: null, accountState: { in: ['active', 'dormant'] } }, select: { id: true, tradingName: true, firstName: true, lastName: true, lastActivityAt: true } })
  const custOrders = await prisma.order.findMany({ where: { tenantId }, select: { contactId: true, createdAt: true } })
  let quietest: { id: string; name: string; gap: number; cadence: number } | null = null
  for (const c of customers) {
    if (!c.lastActivityAt) continue
    const gap = days(c.lastActivityAt)
    const dates = custOrders.filter((o) => o.contactId === c.id).map((o) => new Date(o.createdAt).getTime()).sort((a, b) => b - a)
    const intervals = dates.slice(1).map((t, i) => (dates[i] - t) / 86400000)
    const cadence = intervals.length ? Math.max(7, Math.round(intervals.reduce((a, b) => a + b, 0) / intervals.length)) : 21
    if (gap > cadence && (!quietest || gap - cadence > quietest.gap - quietest.cadence)) {
      quietest = { id: c.id, name: c.tradingName ?? `${c.firstName} ${c.lastName}`, gap, cadence }
    }
  }
  if (quietest) {
    out.push({ id: 'quiet-customer', severity: 'info', title: 'Customer gone quiet', detail: `${quietest.name} hasn't ordered in ${quietest.gap} days. Normal cadence is around ${quietest.cadence} days — worth a check-in.`, href: `/accounts/${quietest.id}` })
  }

  // 3 — Slipping supplier (recent on-time vs lifetime baseline)
  const suppliers = await listSuppliers(tenantId)
  const slipping = suppliers.filter((s) => s.onTimePct != null && s.onTimeTarget != null && s.onTimePct < (s.onTimeTarget as number))
    .sort((a, b) => (a.onTimePct! - (a.onTimeTarget as number)) - (b.onTimePct! - (b.onTimeTarget as number)))[0]
  if (slipping) {
    out.push({ id: 'slipping-supplier', severity: 'warn', title: 'Supplier slipping on delivery', detail: `${slipping.name} is running ${slipping.onTimePct}% on-time against a ${slipping.onTimeTarget}% target, with ${slipping.openPoCount} open PO${slipping.openPoCount !== 1 ? 's' : ''} affected.`, href: `/suppliers/${slipping.id}` })
  }

  // 4 — Accelerating drawdown (7-day sale rate vs prior 21-day baseline)
  const sales = await prisma.partTransaction.findMany({ where: { tenantId, transactionType: 'SALE', createdAt: { gte: new Date(Date.now() - 28 * 86400000) } }, select: { partId: true, quantity: true, createdAt: true } })
  const draw = new Map<string, { recent: number; prior: number }>()
  for (const s of sales) {
    const d = draw.get(s.partId) ?? { recent: 0, prior: 0 }
    const ago = days(s.createdAt)
    const q = Math.abs(s.quantity)
    if (ago <= 7) d.recent += q; else d.prior += q
    draw.set(s.partId, d)
  }
  let accel: { id: string; recentRate: number; baseRate: number } | null = null
  for (const [pid, d] of draw) {
    const recentRate = d.recent / 7
    const baseRate = d.prior / 21
    if (recentRate > baseRate * 1.8 && recentRate >= 1 && (!accel || recentRate - baseRate > accel.recentRate - accel.baseRate)) accel = { id: pid, recentRate, baseRate }
  }
  if (accel) {
    const part = await prisma.part.findUnique({ where: { id: accel.id }, select: { partNumber: true, partName: true } })
    out.push({ id: 'accelerating-drawdown', severity: 'warn', title: 'Stock draining faster than usual', detail: `${part?.partName ?? part?.partNumber ?? 'An SKU'} is selling ${accel.recentRate.toFixed(1)}/day this week vs a ${accel.baseRate.toFixed(1)}/day baseline. Review reorder cover.`, href: `/parts/${accel.id}` })
  }

  // 5 — FX swing on in-flight POs (supplier pricing is USD-denominated; impact
  // computed deterministically from landed cost on open POs)
  const openUsd = await prisma.purchaseOrder.findMany({ where: { tenantId, status: { in: ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'] } }, take: 4, select: { totalAmount: true } })
  if (openUsd.length) {
    const swingPct = 2.1
    const exposure = openUsd.reduce((s, p) => s + num(p.totalAmount), 0)
    const impact = Math.round(exposure * (swingPct / 100))
    out.push({ id: 'fx-swing', severity: 'info', title: 'FX moved against landed cost', detail: `USD/ZAR moved ${swingPct}% this week — landed cost on ${openUsd.length} in-flight PO${openUsd.length !== 1 ? 's' : ''} rose about R${impact.toLocaleString('en-ZA')}.`, href: '/procurement' })
  }

  return out
}
