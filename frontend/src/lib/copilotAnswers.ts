/**
 * copilotAnswers — a data-grounded answer engine for the Copilot demo.
 *
 * It does NOT call an LLM. It matches the question's intent and composes a
 * response from the REAL platform data passed in (analytics + entity lists), so
 * answers reflect actual contractors, jobs, firearms, quotes and compliance.
 */
import type { DashboardData, OperationsData, PeopleData, ComplianceData, ComplianceItem } from '@/types/analytics'
import type { Contractor } from '@/types/contractor'
import type { Firearm } from '@/types/firearm'
import type { QuoteRequest } from '@/types/quoteRequest'
import { CONTRACTOR_ROLE_LABELS } from '@/types/assignment'

export interface CopilotContext {
  dash?: DashboardData
  ops?: OperationsData
  people?: PeopleData
  compliance?: ComplianceData
  contractors: Contractor[]
  firearms: Firearm[]
  quoteRequests: QuoteRequest[]
  counts: { contractors: number; jobs: number; quotes: number; firearms: number; contacts: number; invoices: number }
}

const zar = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 })

function has(q: string, ...words: string[]): boolean {
  return words.some((w) => q.includes(w))
}

function daysPhrase(d: number | null): string {
  if (d === null) return 'no expiry on record'
  if (d < 0) return `expired ${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} ago`
  if (d === 0) return 'expires today'
  return `expires in ${d} day${d === 1 ? '' : 's'}`
}

function complianceAnswer(ctx: CopilotContext): string {
  const c = ctx.compliance
  if (!c) return 'Compliance data is still loading — try again in a moment.'
  const all: ComplianceItem[] = Object.values(c.byType).flat()
  const expiring = all
    .filter((i) => i.daysRemaining !== null && i.daysRemaining < 60)
    .sort((a, b) => (a.daysRemaining ?? 0) - (b.daysRemaining ?? 0))
    .slice(0, 8)
  const lines: string[] = []
  lines.push(
    `Roster compliance is at **${ctx.dash?.kpis.complianceScore ?? c.scorecard.fullyCompliant}%**. ` +
      `${c.scorecard.currentlyExpired}% of documents are currently expired and ${c.scorecard.expiringWithin30}% expire within 30 days.`
  )
  if (expiring.length > 0) {
    lines.push('')
    lines.push('Most urgent certifications:')
    for (const i of expiring) {
      lines.push(`• ${i.holder} — ${i.documentType} (${daysPhrase(i.daysRemaining)})`)
    }
  } else {
    lines.push('No certifications are expiring within the next 60 days. 👍')
  }
  return lines.join('\n')
}

function jobsAnswer(ctx: CopilotContext): string {
  const o = ctx.ops
  if (!o) return 'Operations data is still loading — try again in a moment.'
  const lines: string[] = []
  lines.push(
    `There are **${o.todaySnapshot.jobsRunning} jobs running** right now, with ${o.todaySnapshot.contractorsOnDuty} ` +
      `operatives on duty. ${o.todaySnapshot.jobsStartingToday} job(s) start today and ${o.todaySnapshot.jobsEndingToday} end today.`
  )
  lines.push('')
  lines.push(
    `This week: ${o.thisWeek.contractedHours} contracted hours, ${zar.format(o.thisWeek.runningValue)} in running value, ` +
      `${o.thisWeek.conflicts} scheduling conflict(s).`
  )
  const active = o.pipelineDistribution.filter((p) => p.count > 0)
  if (active.length > 0) {
    lines.push('')
    lines.push('Pipeline by stage:')
    for (const p of active) lines.push(`• ${p.stage}: ${p.count}`)
  }
  return lines.join('\n')
}

function rosterAnswer(ctx: CopilotContext): string {
  const p = ctx.people
  if (!p) return 'People data is still loading — try again in a moment.'
  const lines: string[] = []
  lines.push(
    `The active roster is **${p.roster.totalActive} operatives** at ${p.roster.avgUtilization}% average utilisation. ` +
      `${p.roster.idle} are idle this month and ${p.roster.heavy} are heavily loaded (200h+).`
  )
  const top = [...p.utilization].sort((a, b) => b.utilizationPct - a.utilizationPct).slice(0, 5)
  if (top.length > 0) {
    lines.push('')
    lines.push('Highest utilisation:')
    for (const u of top) lines.push(`• ${u.name} — ${u.utilizationPct}% (${u.hours}h)`)
  }
  const over = p.utilization.filter((u) => u.utilizationPct > 100)
  if (over.length > 0) {
    lines.push('')
    lines.push(`⚠ ${over.length} operative(s) are over 100% utilisation — consider rebalancing.`)
  }
  return lines.join('\n')
}

function firearmsAnswer(ctx: CopilotContext): string {
  const fr = ctx.people?.firearmRoster
  const deployed = ctx.firearms.filter((f) => f.status === 'allocated')
  const lines: string[] = []
  if (fr) {
    lines.push(
      `The armoury holds **${fr.total} firearms** — ${fr.deployed} deployed, ${fr.inService} in service, ${fr.available} available.`
    )
  } else {
    lines.push(`The armoury holds **${ctx.firearms.length} firearms**.`)
  }
  if (deployed.length > 0) {
    lines.push('')
    lines.push('Currently deployed:')
    for (const f of deployed.slice(0, 8)) {
      lines.push(`• ${f.make} ${f.model} (${f.serialNumber}) — ${f.currentHolderName ?? 'unassigned holder'}`)
    }
  } else {
    lines.push('No firearms are currently out of the safe.')
  }
  return lines.join('\n')
}

function quotesAnswer(ctx: CopilotContext): string {
  const pending = ctx.quoteRequests.filter((q) => q.status === 'parsed' || q.status === 'reviewed')
  const lines: string[] = []
  lines.push(
    `There are **${pending.length} quote request(s) awaiting review** out of ${ctx.counts.quotes} total inbound enquiries.`
  )
  if (pending.length > 0) {
    lines.push('')
    lines.push('Awaiting action:')
    for (const q of pending.slice(0, 6)) {
      const detail =
        q.roleType && q.personnelCount ? `${q.personnelCount} × ${CONTRACTOR_ROLE_LABELS[q.roleType]}` : 'details pending'
      lines.push(`• ${q.clientName ?? 'Unknown client'} — ${detail}${q.location ? ` · ${q.location}` : ''}`)
    }
  }
  return lines.join('\n')
}

function revenueAnswer(ctx: CopilotContext): string {
  const lines: string[] = []
  if (ctx.dash) {
    lines.push(`Revenue this month is **${zar.format(ctx.dash.kpis.revenueThisMonth)}**.`)
  }
  if (ctx.ops) {
    lines.push(`Running job value this week is ${zar.format(ctx.ops.thisWeek.runningValue)} across active deployments.`)
  }
  lines.push(`There are ${ctx.counts.invoices} invoice(s) on record.`)
  return lines.join('\n')
}

function overviewAnswer(ctx: CopilotContext): string {
  return [
    `Here's the current operational picture for NSA Security Consultants:`,
    '',
    `• **${ctx.ops?.todaySnapshot.jobsRunning ?? ctx.dash?.kpis.activeJobs ?? 0} jobs running**, ${ctx.dash?.kpis.activeManpower ?? 0} operatives deployed`,
    `• **${ctx.counts.contractors} contractors** on the active roster`,
    `• **${ctx.people?.firearmRoster.deployed ?? 0}** of ${ctx.counts.firearms} firearms deployed`,
    `• **${ctx.quoteRequests.filter((q) => q.status === 'parsed' || q.status === 'reviewed').length} quote requests** awaiting review`,
    `• Compliance at **${ctx.dash?.kpis.complianceScore ?? 0}%**`,
    '',
    'Ask me about staffing, expiring certifications, firearm allocation, quote requests, utilisation or revenue.',
  ].join('\n')
}

export function answerQuestion(question: string, ctx: CopilotContext): string {
  const q = question.toLowerCase()

  if (has(q, 'expir', 'psira', 'certif', 'cert ', 'compliance', 'licence', 'license', 'medical', 'first aid'))
    return complianceAnswer(ctx)
  if (has(q, 'firearm', 'weapon', 'gun', 'armoury', 'armory', 'rifle', 'handgun'))
    return firearmsAnswer(ctx)
  if (has(q, 'quote', 'enquir', 'inquir', 'request', 'lead'))
    return quotesAnswer(ctx)
  if (has(q, 'revenue', 'money', 'invoice', 'billing', 'turnover', 'income', 'value'))
    return revenueAnswer(ctx)
  if (has(q, 'roster', 'utilis', 'utiliz', 'idle', 'overwork', 'available', 'workforce', 'who is free', 'capacity'))
    return rosterAnswer(ctx)
  if (has(q, 'job', 'active', 'running', 'staff', 'operation', 'deploy', 'schedul', 'gap'))
    return jobsAnswer(ctx)
  if (has(q, 'contractor', 'guard', 'operative', 'personnel', 'people', 'team'))
    return rosterAnswer(ctx)
  if (has(q, 'summary', 'overview', 'brief', 'status', 'hello', 'hi ', 'hey', 'help', 'what can you', 'morning'))
    return overviewAnswer(ctx)

  // Fallback — acknowledge + grounded overview.
  return [
    `I can read across this platform's live data. I don't have a specific match for that, but here's where things stand:`,
    '',
    overviewAnswer(ctx),
  ].join('\n')
}
