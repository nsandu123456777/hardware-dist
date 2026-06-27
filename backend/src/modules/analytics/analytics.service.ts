import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import {
  expiryStatus,
  worstStatus,
  isCompliant30,
  type ComplianceStatus,
} from '../../utils/compliance.js'

// ============================================================================
// Shared types
// ============================================================================

export interface DateRange {
  from: Date
  to: Date
}

export interface ComplianceItem {
  kind: 'contractor' | 'firearm'
  documentType: string // PSIRA, Firearm Competency, First Aid, Medical, ID Document, Driver's Licence, Firearm Licence
  holder: string // contractor name or firearm serial
  holderId: string // contractorProfileId or firearmId
  link: string
  expiryAt: string | null
  daysRemaining: number | null
  status: ComplianceStatus
  deployment: string | null // current job name if deployed
}

const SECURITY_PIPELINE = 'Security Operations'
const DAY = 24 * 60 * 60 * 1000

// ============================================================================
// Date helpers
// ============================================================================

function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}
function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}
function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

// 12 week buckets ending this week (Monday-based)
function weekBuckets(now: Date, count = 12): Array<{ start: Date; end: Date; label: string }> {
  const monday = startOfDay(now)
  const dow = (monday.getDay() + 6) % 7 // 0 = Monday
  monday.setDate(monday.getDate() - dow)
  const buckets: Array<{ start: Date; end: Date; label: string }> = []
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(monday.getTime() - i * 7 * DAY)
    const end = new Date(start.getTime() + 7 * DAY)
    buckets.push({ start, end, label: `${start.getDate()}/${start.getMonth() + 1}` })
  }
  return buckets
}

function monthBuckets(now: Date, count = 12): Array<{ start: Date; end: Date; label: string }> {
  const buckets: Array<{ start: Date; end: Date; label: string }> = []
  const first = startOfMonth(now)
  for (let i = count - 1; i >= 0; i--) {
    const start = addMonths(first, -i)
    const end = addMonths(start, 1)
    buckets.push({
      start,
      end,
      label: start.toLocaleDateString('en-ZA', { month: 'short' }),
    })
  }
  return buckets
}

function num(v: { toNumber: () => number } | number | null | undefined): number {
  if (v === null || v === undefined) return 0
  return typeof v === 'number' ? v : v.toNumber()
}

// ============================================================================
// Service
// ============================================================================

class AnalyticsService {
  // ---- shared loaders -----------------------------------------------------

  private async loadComplianceItems(tenantId: string, now: Date): Promise<ComplianceItem[]> {
    const [profiles, firearms, activeAllocations, activeAssignments] = await Promise.all([
      prisma.contractorProfile.findMany({
        where: { tenantId, deletedAt: null, active: true },
        select: {
          id: true,
          contactId: true,
          psiraExpiryAt: true,
          firearmCompetencyExpiryAt: true,
          firstAidExpiryAt: true,
          medicalExpiryAt: true,
          idDocumentExpiryAt: true,
          driversLicenseExpiryAt: true,
          contact: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.firearm.findMany({
        where: { tenantId, status: { not: 'decommissioned' } },
        select: { id: true, make: true, model: true, serialNumber: true, licenceExpiryAt: true },
      }),
      prisma.firearmAllocation.findMany({
        where: { tenantId, returnedAt: null },
        select: { firearmId: true, dealId: true },
      }),
      prisma.contractorAssignment.findMany({
        where: { tenantId, status: { notIn: ['cancelled', 'completed'] }, startAt: { lte: now }, endAt: { gte: now } },
        select: { contractorId: true, deal: { select: { name: true } } },
      }),
    ])

    const dealNameById = new Map<string, string>()
    const dealIds = Array.from(new Set(activeAllocations.map((a) => a.dealId)))
    if (dealIds.length) {
      const deals = await prisma.deal.findMany({ where: { id: { in: dealIds } }, select: { id: true, name: true } })
      deals.forEach((d) => dealNameById.set(d.id, d.name))
    }
    const firearmDeployment = new Map<string, string>()
    activeAllocations.forEach((a) => firearmDeployment.set(a.firearmId, dealNameById.get(a.dealId) ?? 'Deployed'))
    const contractorDeployment = new Map<string, string>()
    activeAssignments.forEach((a) => contractorDeployment.set(a.contractorId, a.deal?.name ?? 'On duty'))

    const items: ComplianceItem[] = []
    type ExpiryKey =
      | 'psiraExpiryAt'
      | 'firearmCompetencyExpiryAt'
      | 'firstAidExpiryAt'
      | 'medicalExpiryAt'
      | 'idDocumentExpiryAt'
      | 'driversLicenseExpiryAt'
    const docDefs: Array<{ key: ExpiryKey; label: string }> = [
      { key: 'psiraExpiryAt', label: 'PSIRA' },
      { key: 'firearmCompetencyExpiryAt', label: 'Firearm Competency' },
      { key: 'firstAidExpiryAt', label: 'First Aid' },
      { key: 'medicalExpiryAt', label: 'Medical' },
      { key: 'idDocumentExpiryAt', label: 'ID Document' },
      { key: 'driversLicenseExpiryAt', label: "Driver's Licence" },
    ]
    for (const p of profiles) {
      const name = `${p.contact.firstName} ${p.contact.lastName}`.trim()
      for (const def of docDefs) {
        const value = p[def.key]
        const es = expiryStatus(value, now)
        if (es.status === 'none') continue
        items.push({
          kind: 'contractor',
          documentType: def.label,
          holder: name,
          holderId: p.id,
          link: `/security/contractors/${p.id}`,
          expiryAt: es.expiryAt,
          daysRemaining: es.daysRemaining,
          status: es.status,
          deployment: contractorDeployment.get(p.contactId) ?? null,
        })
      }
    }
    for (const f of firearms) {
      const es = expiryStatus(f.licenceExpiryAt, now)
      items.push({
        kind: 'firearm',
        documentType: 'Firearm Licence',
        holder: `${f.make} ${f.model} · ${f.serialNumber}`,
        holderId: f.id,
        link: `/firearms/${f.id}`,
        expiryAt: es.expiryAt,
        daysRemaining: es.daysRemaining,
        status: es.status,
        deployment: firearmDeployment.get(f.id) ?? null,
      })
    }
    return items
  }

  // Compliance score: % of contractors + firearms with nothing expiring in 30 days
  private complianceScore(items: ComplianceItem[], unitCount: number): number {
    if (unitCount === 0) return 100
    // group worst status per holder
    const worstByHolder = new Map<string, ComplianceStatus>()
    for (const it of items) {
      const prev = worstByHolder.get(it.holderId) ?? 'none'
      worstByHolder.set(it.holderId, worstStatus([prev, it.status]))
    }
    let compliant = 0
    for (const status of worstByHolder.values()) {
      if (isCompliant30(status)) compliant++
    }
    // holders with no expiry records at all count as compliant
    compliant += Math.max(0, unitCount - worstByHolder.size)
    return Math.round((compliant / unitCount) * 100)
  }

  // ---- DASHBOARD ----------------------------------------------------------

  async getDashboard(request: FastifyRequest) {
    const tenantId = request.tenant!.id
    const now = new Date()
    const monthStart = startOfMonth(now)
    const lastMonthStart = addMonths(monthStart, -1)

    const [
      invoicesPaid,
      activeAssignments,
      contractors,
      firearms,
      complianceItems,
      quotes,
      invoicesAll,
      confirmedUnstaffed,
      candidatesPending,
      paidForTrend,
      completedDeals,
      assignmentsForUtil,
    ] = await Promise.all([
      prisma.invoice.findMany({
        where: { tenantId, status: 'paid', paidAt: { gte: lastMonthStart } },
        select: { total: true, paidAt: true },
      }),
      prisma.contractorAssignment.count({
        where: { tenantId, status: { notIn: ['cancelled', 'completed'] }, startAt: { lte: now }, endAt: { gte: now } },
      }),
      prisma.contractorProfile.count({ where: { tenantId, deletedAt: null, active: true } }),
      prisma.firearm.count({ where: { tenantId, status: { not: 'decommissioned' } } }),
      this.loadComplianceItems(tenantId, now),
      prisma.quote.findMany({
        where: { tenantId, deletedAt: null, sentAt: { not: null }, respondedAt: null, status: { notIn: ['rejected', 'expired', 'draft', 'converted', 'accepted'] } },
        select: { id: true, quoteNumber: true, sentAt: true, contact: { select: { firstName: true, lastName: true } } },
      }),
      prisma.invoice.findMany({
        where: { tenantId, status: { notIn: ['paid', 'cancelled', 'written_off'] } },
        select: { id: true, invoiceNumber: true, issueDate: true, total: true },
      }),
      prisma.deal.findMany({
        where: { tenantId, deletedAt: null, stage: { name: 'Confirmed' }, pipeline: { name: SECURITY_PIPELINE } },
        select: { id: true, name: true, stageEnteredAt: true, securityAssignments: { select: { id: true } } },
      }),
      prisma.recruitmentCandidate.count({
        where: { tenantId, status: { in: ['pending_review', 'flagged_for_review'] } },
      }),
      prisma.invoice.findMany({
        where: { tenantId, status: 'paid', paidAt: { gte: new Date(now.getTime() - 12 * 7 * DAY) } },
        select: { total: true, paidAt: true },
      }),
      prisma.deal.findMany({
        where: { tenantId, deletedAt: null, isWon: true, actualCloseDate: { gte: new Date(now.getTime() - 12 * 7 * DAY) } },
        select: { actualCloseDate: true },
      }),
      prisma.contractorAssignment.findMany({
        where: { tenantId, status: { notIn: ['cancelled'] }, endAt: { gte: new Date(now.getTime() - 12 * 7 * DAY) } },
        select: { startAt: true, endAt: true },
      }),
    ])

    // Headline KPIs
    const revenueThisMonth = invoicesPaid
      .filter((i) => i.paidAt && i.paidAt >= monthStart)
      .reduce((s, i) => s + num(i.total), 0)
    const revenueLastMonth = invoicesPaid
      .filter((i) => i.paidAt && i.paidAt >= lastMonthStart && i.paidAt < monthStart)
      .reduce((s, i) => s + num(i.total), 0)
    const revenueDeltaPct =
      revenueLastMonth > 0 ? Math.round(((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100) : null

    const unitCount = contractors + firearms
    const score = this.complianceScore(complianceItems, unitCount)

    // Sparklines (12 weeks)
    const weeks = weekBuckets(now)
    const revenueTrend = weeks.map((w) => ({
      label: w.label,
      value: paidForTrend.filter((i) => i.paidAt && i.paidAt >= w.start && i.paidAt < w.end).reduce((s, i) => s + num(i.total), 0),
    }))
    const jobsTrend = weeks.map((w) => ({
      label: w.label,
      value: completedDeals.filter((d) => d.actualCloseDate && d.actualCloseDate >= w.start && d.actualCloseDate < w.end).length,
    }))
    const utilTrend = weeks.map((w) => {
      let hours = 0
      for (const a of assignmentsForUtil) {
        const s = Math.max(a.startAt.getTime(), w.start.getTime())
        const e = Math.min(a.endAt.getTime(), w.end.getTime())
        if (e > s) hours += (e - s) / (60 * 60 * 1000)
      }
      return { label: w.label, value: contractors > 0 ? Math.round(hours / contractors) : 0 }
    })
    const complianceTrend = weeks.map((w) => ({
      label: w.label,
      value: this.complianceScore(
        complianceItems.map((it) => ({ ...it, ...expiryStatus(it.expiryAt, w.end) })),
        unitCount
      ),
    }))

    // Needs attention
    const exampleNames = (its: ComplianceItem[]) => its.slice(0, 3).map((i) => i.holder)
    const psira30 = complianceItems.filter((i) => i.documentType === 'PSIRA' && (i.status === 'action' || i.status === 'expired'))
    const firearmLicence30 = complianceItems.filter((i) => i.documentType === 'Firearm Licence' && (i.status === 'action' || i.status === 'expired'))
    const firearmComp30 = complianceItems.filter((i) => i.documentType === 'Firearm Competency' && (i.status === 'action' || i.status === 'expired'))
    const overdueQuotes = quotes.filter((q) => q.sentAt && now.getTime() - q.sentAt.getTime() > 7 * DAY)
    const unpaidOld = invoicesAll.filter((i) => now.getTime() - i.issueDate.getTime() > 14 * DAY)
    const unstaffed = confirmedUnstaffed.filter((d) => d.securityAssignments.length === 0)

    const attention = [
      { key: 'psira', title: 'PSIRAs expiring within 30 days', severity: 'high', count: psira30.length, examples: exampleNames(psira30), link: '/analytics?tab=compliance' },
      { key: 'firearm_licence', title: 'Firearm licences expiring within 30 days', severity: 'high', count: firearmLicence30.length, examples: firearmLicence30.slice(0, 3).map((i) => i.holder), link: '/analytics?tab=compliance' },
      { key: 'firearm_comp', title: 'Firearm competencies expiring within 30 days', severity: 'high', count: firearmComp30.length, examples: exampleNames(firearmComp30), link: '/analytics?tab=compliance' },
      { key: 'quotes_overdue', title: 'Quotes sent, no response > 7 days', severity: 'medium', count: overdueQuotes.length, examples: overdueQuotes.slice(0, 3).map((q) => q.quoteNumber), link: '/analytics?tab=revenue' },
      { key: 'invoices_overdue', title: 'Invoices unpaid > 14 days', severity: 'medium', count: unpaidOld.length, examples: unpaidOld.slice(0, 3).map((i) => i.invoiceNumber), link: '/analytics?tab=revenue' },
      { key: 'unstaffed', title: 'Jobs at Confirmed but unstaffed', severity: 'medium', count: unstaffed.length, examples: unstaffed.slice(0, 3).map((d) => d.name), link: '/analytics?tab=operations' },
      { key: 'candidates', title: 'Candidates pending review', severity: 'low', count: candidatesPending, examples: [], link: '/recruitment/candidates' },
    ].filter((a) => a.count > 0)

    // Compliance watch — top 10 expiring in next 90 days
    const watch = complianceItems
      .filter((i) => i.daysRemaining !== null && i.daysRemaining < 90)
      .sort((a, b) => (a.daysRemaining ?? 0) - (b.daysRemaining ?? 0))
      .slice(0, 10)

    return {
      kpis: {
        revenueThisMonth,
        revenueLastMonth,
        revenueDeltaPct,
        activeJobs: activeAssignments,
        activeManpower: contractors,
        complianceScore: score,
      },
      sparklines: { revenue: revenueTrend, jobsCompleted: jobsTrend, utilization: utilTrend, compliance: complianceTrend },
      attention,
      complianceWatch: watch,
    }
  }

  // ---- REVENUE ------------------------------------------------------------

  async getRevenue(request: FastifyRequest, range: DateRange) {
    const tenantId = request.tenant!.id
    const now = new Date()
    const inRange = { gte: range.from, lte: range.to }

    const [enquiries, quotes, invoices, users, contacts] = await Promise.all([
      prisma.securityQuoteRequest.count({ where: { tenantId, createdAt: inRange } }),
      prisma.quote.findMany({
        where: { tenantId, deletedAt: null },
        select: { id: true, status: true, total: true, sentAt: true, respondedAt: true, createdAt: true, ownerId: true, contactId: true, invoiceId: true },
      }),
      prisma.invoice.findMany({
        where: { tenantId },
        select: { id: true, status: true, total: true, issueDate: true, paidAt: true, createdAt: true },
      }),
      prisma.user.findMany({ select: { id: true, firstName: true, lastName: true } }),
      prisma.contact.findMany({
        where: { tenantId, contactType: { not: 'contractor' } },
        select: { id: true, firstName: true, lastName: true, totalRevenue: true, lastActivityAt: true },
      }),
    ])

    const userName = new Map(users.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()]))
    const within = (d: Date | null) => !!d && d >= range.from && d <= range.to

    // Funnel (count + value)
    const sent = quotes.filter((q) => within(q.sentAt))
    const accepted = quotes.filter((q) => within(q.respondedAt) && (q.status === 'accepted' || q.status === 'converted'))
    const invoicesIssued = invoices.filter((i) => within(i.issueDate))
    const invoicesPaid = invoices.filter((i) => within(i.paidAt))
    const sumv = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((s, x) => s + f(x), 0)

    const funnel = [
      { stage: 'Enquiries', count: enquiries, value: 0 },
      { stage: 'Quotes Sent', count: sent.length, value: sumv(sent, (q) => num(q.total)) },
      { stage: 'Quotes Accepted', count: accepted.length, value: sumv(accepted, (q) => num(q.total)) },
      { stage: 'Invoices Issued', count: invoicesIssued.length, value: sumv(invoicesIssued, (i) => num(i.total)) },
      { stage: 'Invoices Paid', count: invoicesPaid.length, value: sumv(invoicesPaid, (i) => num(i.total)) },
    ]

    // Time-to-stage averages (days)
    const rnd = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10)
    const avg = (vals: number[]) => (vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null)
    const invoiceById = new Map(invoices.map((i) => [i.id, i]))
    const sentResp = quotes.filter((q) => q.sentAt && q.respondedAt)
    const acceptedToInvoiceVals = quotes
      .filter((q) => q.invoiceId && q.respondedAt && invoiceById.has(q.invoiceId))
      .map((q) => (invoiceById.get(q.invoiceId!)!.issueDate.getTime() - q.respondedAt!.getTime()) / DAY)
      .filter((v) => v >= 0)
    const timeToStage = {
      enquiryToSent: null as number | null, // no per-quote enquiry link; left null
      sentToAccepted: rnd(avg(sentResp.map((q) => (q.respondedAt!.getTime() - q.sentAt!.getTime()) / DAY))),
      acceptedToInvoice: rnd(avg(acceptedToInvoiceVals)),
      invoiceToPaid: rnd(avg(invoices.filter((i) => i.paidAt && i.issueDate).map((i) => (i.paidAt!.getTime() - i.issueDate.getTime()) / DAY))),
    }

    // Per-consultant
    const byOwner = new Map<string, { sent: number; respTimes: number[]; accepted: number; values: number[]; open: number; overdue: number }>()
    for (const q of quotes) {
      const o = byOwner.get(q.ownerId) ?? { sent: 0, respTimes: [], accepted: 0, values: [], open: 0, overdue: 0 }
      if (within(q.sentAt)) {
        o.sent++
        o.values.push(num(q.total))
        if (q.respondedAt) o.respTimes.push((q.respondedAt.getTime() - q.sentAt!.getTime()) / DAY)
        if (q.status === 'accepted' || q.status === 'converted') o.accepted++
        if (!q.respondedAt && q.status === 'sent') {
          o.open++
          if (now.getTime() - q.sentAt!.getTime() > 7 * DAY) o.overdue++
        }
      }
      byOwner.set(q.ownerId, o)
    }
    const consultants = Array.from(byOwner.entries()).map(([id, o]) => ({
      name: userName.get(id) ?? 'Unknown',
      quotesSent: o.sent,
      avgResponseDays: o.respTimes.length ? Math.round((o.respTimes.reduce((a, b) => a + b, 0) / o.respTimes.length) * 10) / 10 : null,
      conversionRate: o.sent ? Math.round((o.accepted / o.sent) * 100) : 0,
      avgDealSize: o.values.length ? Math.round(o.values.reduce((a, b) => a + b, 0) / o.values.length) : 0,
      openQuotes: o.open,
      overdueFollowups: o.overdue,
    }))

    // Per-client
    const topByRevenue = [...contacts]
      .filter((c) => num(c.totalRevenue) > 0)
      .sort((a, b) => num(b.totalRevenue) - num(a.totalRevenue))
      .slice(0, 10)
      .map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}`.trim(), totalRevenue: num(c.totalRevenue) }))
    const quoteCountByContact = new Map<string, number>()
    quotes.forEach((q) => q.contactId && quoteCountByContact.set(q.contactId, (quoteCountByContact.get(q.contactId) ?? 0) + 1))
    const topByVolume = contacts
      .map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}`.trim(), quoteCount: quoteCountByContact.get(c.id) ?? 0 }))
      .filter((c) => c.quoteCount > 0)
      .sort((a, b) => b.quoteCount - a.quoteCount)
      .slice(0, 10)
    const dormant = contacts
      .filter((c) => num(c.totalRevenue) > 0 && (!c.lastActivityAt || now.getTime() - c.lastActivityAt.getTime() > 60 * DAY))
      .slice(0, 10)
      .map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}`.trim(), lastActivityAt: c.lastActivityAt?.toISOString() ?? null }))

    // Monthly revenue trend (12 months)
    const months = monthBuckets(now)
    const revenueTrend = months.map((m) => ({
      label: m.label,
      value: invoices.filter((i) => i.paidAt && i.paidAt >= m.start && i.paidAt < m.end).reduce((s, i) => s + num(i.total), 0),
    }))

    return { funnel, timeToStage, consultants, clients: { topByRevenue, topByVolume, dormant }, revenueTrend }
  }

  // ---- OPERATIONS ---------------------------------------------------------

  async getOperations(request: FastifyRequest, range: DateRange) {
    const tenantId = request.tenant!.id
    const now = new Date()
    const todayStart = startOfDay(now)
    const todayEnd = new Date(todayStart.getTime() + DAY)
    const weekStart = new Date(todayStart.getTime() - ((now.getDay() + 6) % 7) * DAY)
    const weekEnd = new Date(weekStart.getTime() + 7 * DAY)

    const [assignments, deals, stages, invoices, quotes] = await Promise.all([
      prisma.contractorAssignment.findMany({
        where: { tenantId },
        select: { id: true, contractorId: true, startAt: true, endAt: true, status: true, dealId: true },
      }),
      prisma.deal.findMany({
        where: { tenantId, deletedAt: null, pipeline: { name: SECURITY_PIPELINE } },
        select: { id: true, name: true, value: true, stageEnteredAt: true, actualCloseDate: true, isWon: true, branchId: true, invoices: { select: { id: true } }, stage: { select: { name: true, order: true } }, securityAssignments: { select: { id: true } } },
      }),
      prisma.pipelineStage.findMany({ where: { pipeline: { tenantId, name: SECURITY_PIPELINE } }, select: { name: true, order: true } }),
      prisma.invoice.findMany({ where: { tenantId, status: 'paid' }, select: { id: true, dealId: true } }),
      prisma.quote.findMany({ where: { tenantId, deletedAt: null, status: 'accepted', invoiceId: null }, select: { id: true, quoteNumber: true } }),
    ])

    const active = assignments.filter((a) => a.status !== 'cancelled' && a.status !== 'completed')
    const todaySnapshot = {
      jobsRunning: active.filter((a) => a.startAt <= now && a.endAt >= now).length,
      jobsStartingToday: assignments.filter((a) => a.startAt >= todayStart && a.startAt < todayEnd).length,
      jobsEndingToday: assignments.filter((a) => a.endAt >= todayStart && a.endAt < todayEnd).length,
      contractorsOnDuty: new Set(active.filter((a) => a.startAt <= now && a.endAt >= now).map((a) => a.contractorId)).size,
    }

    // conflicts this week (overlapping assignments per contractor)
    let conflicts = 0
    const byContractor = new Map<string, typeof assignments>()
    active.forEach((a) => {
      const arr = byContractor.get(a.contractorId) ?? []
      arr.push(a)
      byContractor.set(a.contractorId, arr)
    })
    for (const arr of byContractor.values()) {
      for (let i = 0; i < arr.length; i++)
        for (let j = i + 1; j < arr.length; j++)
          if (arr[i].startAt < arr[j].endAt && arr[j].startAt < arr[i].endAt) conflicts++
    }

    const weekHours = active.reduce((s, a) => {
      const st = Math.max(a.startAt.getTime(), weekStart.getTime())
      const en = Math.min(a.endAt.getTime(), weekEnd.getTime())
      return s + (en > st ? (en - st) / (60 * 60 * 1000) : 0)
    }, 0)
    const runningValue = deals.filter((d) => ['Confirmed', 'Staffed', 'In Progress'].includes(d.stage?.name ?? '')).reduce((s, d) => s + num(d.value), 0)
    const jobsCompletedWeek = deals.filter((d) => d.isWon && d.actualCloseDate && d.actualCloseDate >= weekStart && d.actualCloseDate < weekEnd).length
    const thisWeek = {
      contractedHours: Math.round(weekHours),
      runningValue,
      jobsCompleted: jobsCompletedWeek,
      conflicts,
    }

    const pipelineDistribution = stages
      .sort((a, b) => a.order - b.order)
      .map((s) => ({ stage: s.name, count: deals.filter((d) => d.stage?.name === s.name).length }))

    const bottlenecks = {
      confirmedStale: deals
        .filter((d) => d.stage?.name === 'Confirmed' && d.securityAssignments.length === 0 && now.getTime() - d.stageEnteredAt.getTime() > 3 * DAY)
        .map((d) => ({ id: d.id, name: d.name, days: Math.floor((now.getTime() - d.stageEnteredAt.getTime()) / DAY) })),
      paidNoJob: invoices.filter((i) => !i.dealId).length,
      acceptedNoInvoice: quotes.map((q) => ({ id: q.id, quoteNumber: q.quoteNumber })),
    }

    // branch comparison
    const branchIds = Array.from(new Set(deals.map((d) => d.branchId).filter(Boolean) as string[]))
    const branches = branchIds.length
      ? await prisma.branch.findMany({ where: { id: { in: branchIds } }, select: { id: true, name: true } })
      : []
    const branchName = new Map(branches.map((b) => [b.id, b.name]))
    const branchComparison = branchIds.map((id) => ({
      name: branchName.get(id) ?? 'Unknown',
      jobs: deals.filter((d) => d.branchId === id).length,
      value: deals.filter((d) => d.branchId === id).reduce((s, d) => s + num(d.value), 0),
    }))

    const months = monthBuckets(now)
    const completedTrend = months.map((m) => ({
      label: m.label,
      value: deals.filter((d) => d.isWon && d.actualCloseDate && d.actualCloseDate >= m.start && d.actualCloseDate < m.end).length,
    }))

    return { todaySnapshot, thisWeek, pipelineDistribution, bottlenecks, branchComparison, completedTrend }
  }

  // ---- PEOPLE -------------------------------------------------------------

  async getPeople(request: FastifyRequest, range: DateRange) {
    const tenantId = request.tenant!.id
    const now = new Date()
    const monthStart = startOfMonth(now)

    const [profiles, assignments, firearms, candidates] = await Promise.all([
      prisma.contractorProfile.findMany({
        where: { tenantId, deletedAt: null, active: true },
        select: { id: true, contactId: true, psiraGrade: true, firearmCompetent: true, firstAidCertified: true, defensiveDriving: true, contact: { select: { firstName: true, lastName: true } } },
      }),
      prisma.contractorAssignment.findMany({
        where: { tenantId, status: { notIn: ['cancelled'] } },
        select: { contractorId: true, startAt: true, endAt: true, status: true },
      }),
      prisma.firearm.findMany({ where: { tenantId }, select: { status: true } }),
      prisma.recruitmentCandidate.findMany({ where: { tenantId }, select: { status: true, createdAt: true, promotedAt: true } }),
    ])

    // hours this month per contractor (by Contact id) — assignment window clipped to the month
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime()
    const hoursByContact = new Map<string, number>()
    for (const a of assignments) {
      const overlapStart = Math.max(a.startAt.getTime(), monthStart.getTime())
      const overlapEnd = Math.min(a.endAt.getTime(), monthEnd)
      if (overlapEnd > overlapStart) {
        hoursByContact.set(a.contractorId, (hoursByContact.get(a.contractorId) ?? 0) + (overlapEnd - overlapStart) / (60 * 60 * 1000))
      }
    }
    const CAPACITY = 160
    const onDutyContacts = new Set(assignments.filter((a) => a.status !== 'completed' && a.startAt <= now && a.endAt >= now).map((a) => a.contractorId))
    const bookedContacts = new Set(assignments.filter((a) => a.status !== 'completed' && a.startAt > now).map((a) => a.contractorId))

    const utilization = profiles.map((p) => {
      const hours = Math.round(hoursByContact.get(p.contactId) ?? 0)
      const status = onDutyContacts.has(p.contactId) ? 'on_duty' : bookedContacts.has(p.contactId) ? 'booked' : 'available'
      return { id: p.id, name: `${p.contact.firstName} ${p.contact.lastName}`.trim(), hours, utilizationPct: Math.round((hours / CAPACITY) * 100), status }
    })
    utilization.sort((a, b) => b.hours - a.hours)

    const idle = utilization.filter((u) => u.hours === 0).length
    const heavy = utilization.filter((u) => u.hours >= 200).length
    const avgUtil = utilization.length ? Math.round(utilization.reduce((s, u) => s + u.utilizationPct, 0) / utilization.length) : 0

    const psiraBreakdown = ['A', 'B', 'C', 'D', 'E'].map((g) => ({ grade: g, count: profiles.filter((p) => p.psiraGrade === g).length })).filter((x) => x.count > 0)
    const certBreakdown = {
      firearmCompetent: profiles.filter((p) => p.firearmCompetent).length,
      firstAid: profiles.filter((p) => p.firstAidCertified).length,
      defensiveDriving: profiles.filter((p) => p.defensiveDriving).length,
    }
    const firearmRoster = {
      total: firearms.length,
      deployed: firearms.filter((f) => f.status === 'allocated').length,
      inService: firearms.filter((f) => f.status === 'in_service').length,
      available: firearms.filter((f) => f.status === 'in_stock').length,
    }

    // Recruitment funnel — a candidate that reached a later stage counts toward
    // all earlier stages. Promotion is tracked via promotedAt (no 'promoted'
    // status), so the final stage is gated on that.
    const funnelStages = ['Applications', 'Called In', 'Awaiting Assessment', 'Grouped', 'Booked', 'Passed', 'Promoted']
    const reachedRank = (s: string): number => {
      const map: Record<string, number> = {
        pending_review: 0,
        flagged_for_review: 0,
        called_in: 1,
        awaiting_assessment: 2,
        grouped: 3,
        assessment_booked: 4,
        passed_assessment: 5,
      }
      return map[s] ?? -1 // rejected / do_not_use don't count toward the funnel
    }
    const promoted = candidates.filter((c) => c.promotedAt)
    const recruitmentFunnel = funnelStages.map((label, idx) => {
      if (idx === 6) return { stage: label, count: promoted.length }
      return { stage: label, count: candidates.filter((c) => reachedRank(c.status) >= idx).length }
    })
    const avgAppToPromotionDays = promoted.length
      ? Math.round((promoted.reduce((s, c) => s + (c.promotedAt!.getTime() - c.createdAt.getTime()) / DAY, 0) / promoted.length) * 10) / 10
      : null

    void range
    return {
      roster: { totalActive: profiles.length, avgUtilization: avgUtil, idle, heavy },
      psiraBreakdown,
      certBreakdown,
      firearmRoster,
      utilization,
      recruitmentFunnel,
      avgAppToPromotionDays,
    }
  }

  // ---- COMPLIANCE ---------------------------------------------------------

  async getCompliance(request: FastifyRequest, range: DateRange) {
    const tenantId = request.tenant!.id
    const now = new Date()
    const items = await this.loadComplianceItems(tenantId, now)

    const [contractors, firearms, assignments, allocations, profiles] = await Promise.all([
      prisma.contractorProfile.count({ where: { tenantId, deletedAt: null, active: true } }),
      prisma.firearm.count({ where: { tenantId, status: { not: 'decommissioned' } } }),
      prisma.contractorAssignment.findMany({
        where: { tenantId, isOverride: true, createdAt: { gte: new Date(now.getTime() - 30 * DAY) } },
        select: { id: true, overrideReason: true, role: true, startAt: true, contractor: { select: { firstName: true, lastName: true } }, deal: { select: { name: true } } },
      }),
      prisma.firearmAllocation.findMany({
        where: { tenantId, isOverride: true, createdAt: { gte: new Date(now.getTime() - 30 * DAY) } },
        select: { id: true, overrideReason: true, startAt: true, dealId: true, firearm: { select: { make: true, model: true, serialNumber: true } } },
      }),
      prisma.contractorProfile.findMany({
        where: { tenantId, deletedAt: null, active: true },
        select: { id: true, contactId: true, contact: { select: { firstName: true, lastName: true } }, recruitmentSource: { select: { id: true } } },
      }),
    ])

    const unitCount = contractors + firearms
    const worstByHolder = new Map<string, ComplianceStatus>()
    for (const it of items) worstByHolder.set(it.holderId, worstStatus([worstByHolder.get(it.holderId) ?? 'none', it.status]))
    const tally = { ok: 0, watch: 0, action: 0, expired: 0 }
    for (const s of worstByHolder.values()) {
      if (s === 'expired') tally.expired++
      else if (s === 'action') tally.action++
      else if (s === 'watch') tally.watch++
      else tally.ok++
    }
    tally.ok += Math.max(0, unitCount - worstByHolder.size)
    const pct = (n: number) => (unitCount ? Math.round((n / unitCount) * 100) : 0)
    const scorecard = {
      fullyCompliant: pct(tally.ok),
      expiringWithin30: pct(tally.action),
      expiringWithin60: pct(items.filter((i) => i.daysRemaining !== null && i.daysRemaining >= 0 && i.daysRemaining < 60).length ? tally.action + tally.watch : tally.action),
      currentlyExpired: pct(tally.expired),
    }

    // group items by document type
    const byType: Record<string, ComplianceItem[]> = {}
    for (const it of items) {
      ;(byType[it.documentType] ??= []).push(it)
    }
    Object.values(byType).forEach((arr) => arr.sort((a, b) => (a.daysRemaining ?? 0) - (b.daysRemaining ?? 0)))

    const allocDealIds = Array.from(new Set(allocations.map((a) => a.dealId)))
    const allocDeals = allocDealIds.length
      ? await prisma.deal.findMany({ where: { id: { in: allocDealIds } }, select: { id: true, name: true } })
      : []
    const allocDealName = new Map(allocDeals.map((d) => [d.id, d.name]))
    const overrideAudit = {
      contractorDoubleBookings: assignments.map((a) => ({ id: a.id, holder: `${a.contractor.firstName} ${a.contractor.lastName}`.trim(), job: a.deal?.name ?? '', reason: a.overrideReason, at: a.startAt.toISOString() })),
      firearmDoubleAllocations: allocations.map((a) => ({ id: a.id, holder: `${a.firearm.make} ${a.firearm.model} · ${a.firearm.serialNumber}`, job: allocDealName.get(a.dealId) ?? '', reason: a.overrideReason, at: a.startAt.toISOString() })),
    }

    const withLineage = profiles.filter((p) => p.recruitmentSource).length
    const lineage = {
      coveragePct: profiles.length ? Math.round((withLineage / profiles.length) * 100) : 0,
      withoutLineage: profiles.filter((p) => !p.recruitmentSource).map((p) => ({ id: p.id, name: `${p.contact.firstName} ${p.contact.lastName}`.trim() })),
    }

    void range
    return { scorecard, byType, overrideAudit, lineage }
  }
}

export const analyticsService = new AnalyticsService()
