export type ComplianceStatus = 'ok' | 'watch' | 'action' | 'expired' | 'none'

export interface TrendPoint {
  label: string
  value: number
}

export interface ComplianceItem {
  kind: 'contractor' | 'firearm'
  documentType: string
  holder: string
  holderId: string
  link: string
  expiryAt: string | null
  daysRemaining: number | null
  status: ComplianceStatus
  deployment: string | null
}

export interface AttentionCardData {
  key: string
  title: string
  severity: 'low' | 'medium' | 'high'
  count: number
  examples: string[]
  link: string
}

export interface DashboardData {
  kpis: {
    revenueThisMonth: number
    revenueLastMonth: number
    revenueDeltaPct: number | null
    activeJobs: number
    activeManpower: number
    complianceScore: number
  }
  sparklines: {
    revenue: TrendPoint[]
    jobsCompleted: TrendPoint[]
    utilization: TrendPoint[]
    compliance: TrendPoint[]
  }
  attention: AttentionCardData[]
  complianceWatch: ComplianceItem[]
}

// ---- Revenue tab ----
export interface RevenueData {
  funnel: { stage: string; count: number; value: number }[]
  timeToStage: {
    enquiryToSent: number | null
    sentToAccepted: number | null
    acceptedToInvoice: number | null
    invoiceToPaid: number | null
  }
  consultants: {
    name: string
    quotesSent: number
    avgResponseDays: number | null
    conversionRate: number
    avgDealSize: number
    openQuotes: number
    overdueFollowups: number
  }[]
  clients: {
    topByRevenue: { id: string; name: string; totalRevenue: number }[]
    topByVolume: { id: string; name: string; quoteCount: number }[]
    dormant: { id: string; name: string; lastActivityAt: string | null }[]
  }
  revenueTrend: TrendPoint[]
}

// ---- Operations tab ----
export interface OperationsData {
  todaySnapshot: { jobsRunning: number; jobsStartingToday: number; jobsEndingToday: number; contractorsOnDuty: number }
  thisWeek: { contractedHours: number; runningValue: number; jobsCompleted: number; conflicts: number }
  pipelineDistribution: { stage: string; count: number }[]
  bottlenecks: {
    confirmedStale: { id: string; name: string; days: number }[]
    paidNoJob: number
    acceptedNoInvoice: { id: string; quoteNumber: string }[]
  }
  branchComparison: { name: string; jobs: number; value: number }[]
  completedTrend: TrendPoint[]
}

// ---- People tab ----
export interface PeopleData {
  roster: { totalActive: number; avgUtilization: number; idle: number; heavy: number }
  psiraBreakdown: { grade: string; count: number }[]
  certBreakdown: { firearmCompetent: number; firstAid: number; defensiveDriving: number }
  firearmRoster: { total: number; deployed: number; inService: number; available: number }
  utilization: { id: string; name: string; hours: number; utilizationPct: number; status: string }[]
  recruitmentFunnel: { stage: string; count: number }[]
  avgAppToPromotionDays: number | null
}

// ---- Compliance tab ----
export interface ComplianceData {
  scorecard: { fullyCompliant: number; expiringWithin30: number; expiringWithin60: number; currentlyExpired: number }
  byType: Record<string, ComplianceItem[]>
  overrideAudit: {
    contractorDoubleBookings: { id: string; holder: string; job: string; reason: string | null; at: string }[]
    firearmDoubleAllocations: { id: string; holder: string; job: string; reason: string | null; at: string }[]
  }
  lineage: { coveragePct: number; withoutLineage: { id: string; name: string }[] }
}

export type AnalyticsTab = 'revenue' | 'operations' | 'people' | 'compliance'
