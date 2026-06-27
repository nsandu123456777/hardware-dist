import { Link } from 'react-router-dom'
import { useOperationsAnalytics } from '@/hooks/api'
import { TabSkeleton, EmptyHint, ZAR } from './_shared'
import {
  Panel,
  Metric,
  TrendArea,
  MiniBars,
  Donut,
  Legend,
  HBars,
  RadialGauge,
  CHART_COLORS,
} from './AnalyticsKit'

const TERMINAL_STAGES = new Set(['Completed', 'Cancelled'])

export function OperationsTab({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = useOperationsAnalytics(from, to)
  if (isLoading || !data) return <TabSkeleton />

  const { todaySnapshot, thisWeek, pipelineDistribution, bottlenecks, branchComparison, completedTrend } = data

  // --- Derived headline metrics -------------------------------------------
  const totalInPipeline = pipelineDistribution.reduce((s, p) => s + p.count, 0)
  const activeJobs = pipelineDistribution
    .filter((p) => !TERMINAL_STAGES.has(p.stage))
    .reduce((s, p) => s + p.count, 0)
  const completedCount = pipelineDistribution
    .filter((p) => p.stage === 'Completed')
    .reduce((s, p) => s + p.count, 0)

  const trendValues = completedTrend.map((t) => t.value)
  const avgJobValue = thisWeek.runningValue / Math.max(1, todaySnapshot.jobsRunning)

  // Share of pipeline that is active (non-terminal) vs total.
  const activeShare = totalInPipeline > 0 ? Math.round((activeJobs / totalInPipeline) * 100) : 0
  // Throughput of completions vs total tracked.
  const completionShare = totalInPipeline > 0 ? Math.round((completedCount / totalInPipeline) * 100) : 0
  // How loaded today's roster is relative to running jobs.
  const dutyShare =
    todaySnapshot.jobsRunning > 0
      ? Math.min(100, Math.round((todaySnapshot.contractorsOnDuty / todaySnapshot.jobsRunning) * 100))
      : todaySnapshot.contractorsOnDuty > 0
        ? 100
        : 0

  const totalBranchValue = branchComparison.reduce((s, b) => s + b.value, 0)
  const totalBranchJobs = branchComparison.reduce((s, b) => s + b.jobs, 0)
  const busiestBranch = branchComparison.reduce<typeof branchComparison[number] | null>(
    (best, b) => (best === null || b.jobs > best.jobs ? b : best),
    null
  )

  const pipelineDonut = pipelineDistribution.map((p) => ({ name: p.stage, value: p.count }))

  return (
    <div className="space-y-6">
      {/* 1. Headline metrics ------------------------------------------------ */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <Metric label="Active jobs" value={activeJobs} sub={`${totalInPipeline} in pipeline`} tone="emerald" />
        <Metric
          label="Running value"
          value={ZAR(thisWeek.runningValue)}
          sub={`avg ${ZAR(avgJobValue)} / job`}
          tone="sky"
          spark={trendValues}
        />
        <Metric label="Contracted hours" value={`${thisWeek.contractedHours}h`} sub="this week" tone="violet" />
        <Metric
          label="Contractors on duty"
          value={todaySnapshot.contractorsOnDuty}
          sub={`${todaySnapshot.jobsRunning} running now`}
          tone="cyan"
        />
        <Metric label="Jobs completed" value={thisWeek.jobsCompleted} sub="this week" tone="emerald" />
        <Metric
          label="Conflicts"
          value={thisWeek.conflicts}
          sub={thisWeek.conflicts > 0 ? 'needs attention' : 'all clear'}
          tone={thisWeek.conflicts > 0 ? 'amber' : 'default'}
        />
      </div>

      {/* 2. Completed jobs trend ------------------------------------------- */}
      <Panel
        title="Completed jobs trend"
        subtitle="Jobs marked complete over the period"
        action={
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary tabular-nums">
            {thisWeek.jobsCompleted} this week
          </span>
        }
      >
        <TrendArea data={completedTrend} color="#3b82f6" height={240} />
      </Panel>

      {/* 3. Pipeline distribution + Jobs by stage -------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Pipeline distribution" subtitle="Share of jobs per stage">
          {totalInPipeline === 0 ? (
            <EmptyHint>No jobs in the pipeline for this period.</EmptyHint>
          ) : (
            <>
              <Donut data={pipelineDonut} centerValue={totalInPipeline} centerLabel="total jobs" />
              <Legend items={pipelineDonut} />
            </>
          )}
        </Panel>

        <Panel title="Jobs by stage" subtitle="Ranked counts across the pipeline">
          {totalInPipeline === 0 ? (
            <EmptyHint>No stages to rank.</EmptyHint>
          ) : (
            <>
              <HBars items={pipelineDistribution.map((p) => ({ label: p.stage, value: p.count }))} />
              <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-4">
                <RadialGauge value={activeShare} label="Active share" color={CHART_COLORS[0]} size={88} />
                <RadialGauge value={completionShare} label="Completed share" color={CHART_COLORS[1]} size={88} />
              </div>
            </>
          )}
        </Panel>
      </div>

      {/* 4. Branch comparison ---------------------------------------------- */}
      <Panel
        title="Branch comparison"
        subtitle="Job volume and contracted value per branch"
        action={
          busiestBranch ? (
            <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              Busiest: {busiestBranch.name}
            </span>
          ) : null
        }
      >
        {branchComparison.length === 0 ? (
          <EmptyHint>Single-branch tenant — no branch split.</EmptyHint>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Jobs per branch
              </div>
              <MiniBars data={branchComparison.map((b) => ({ label: b.name, value: b.jobs }))} color="#8b5cf6" />
            </div>
            <div>
              <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Value per branch
              </div>
              <HBars
                items={branchComparison.map((b) => ({ label: b.name, value: b.value }))}
                valueFormat={ZAR}
                color="#10b981"
              />
              <div className="mt-3 flex items-center justify-between border-t pt-3 text-xs">
                <span className="text-muted-foreground">
                  {totalBranchJobs} jobs across {branchComparison.length} branches
                </span>
                <span className="font-semibold tabular-nums">{ZAR(totalBranchValue)}</span>
              </div>
            </div>
          </div>
        )}
      </Panel>

      {/* 5. Today ----------------------------------------------------------- */}
      <Panel title="Today" subtitle="Live operational snapshot">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Metric label="Jobs running" value={todaySnapshot.jobsRunning} tone="emerald" />
          <Metric label="Starting today" value={todaySnapshot.jobsStartingToday} tone="sky" />
          <Metric label="Ending today" value={todaySnapshot.jobsEndingToday} tone="violet" />
          <Metric label="Contractors on duty" value={todaySnapshot.contractorsOnDuty} tone="cyan" />
        </div>
        <div className="mt-4 flex items-center gap-4 border-t pt-4">
          <RadialGauge value={dutyShare} label="Roster coverage" color={CHART_COLORS[4]} size={92} />
          <p className="text-xs text-muted-foreground">
            {todaySnapshot.contractorsOnDuty} contractor{todaySnapshot.contractorsOnDuty === 1 ? '' : 's'} covering{' '}
            {todaySnapshot.jobsRunning} running job{todaySnapshot.jobsRunning === 1 ? '' : 's'}.{' '}
            {todaySnapshot.jobsStartingToday} starting and {todaySnapshot.jobsEndingToday} wrapping up today.
          </p>
        </div>
      </Panel>

      {/* 6. Bottlenecks ----------------------------------------------------- */}
      <Panel title="Bottlenecks" subtitle="Where jobs and billing are stuck">
        <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Metric
            label="Confirmed, unstaffed"
            value={bottlenecks.confirmedStale.length}
            sub="> 3 days old"
            tone={bottlenecks.confirmedStale.length > 0 ? 'amber' : 'default'}
          />
          <Metric
            label="Accepted, no invoice"
            value={bottlenecks.acceptedNoInvoice.length}
            sub="awaiting billing"
            tone={bottlenecks.acceptedNoInvoice.length > 0 ? 'violet' : 'default'}
          />
          <Metric
            label="Paid, no job"
            value={bottlenecks.paidNoJob}
            sub="needs job creation"
            tone={bottlenecks.paidNoJob > 0 ? 'rose' : 'default'}
          />
          <Metric
            label="Total flagged"
            value={bottlenecks.confirmedStale.length + bottlenecks.acceptedNoInvoice.length + bottlenecks.paidNoJob}
            sub="items needing action"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Confirmed &gt; 3 days, unstaffed
            </div>
            {bottlenecks.confirmedStale.length === 0 ? (
              <EmptyHint>None — every confirmed job is staffed.</EmptyHint>
            ) : (
              <ul className="divide-y rounded-lg border">
                {bottlenecks.confirmedStale.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <Link to={`/deals/${d.id}`} className="truncate hover:text-primary hover:underline">
                      {d.name}
                    </Link>
                    <span className="shrink-0 rounded-full bg-amber-400/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-400">
                      {d.days}d
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Accepted, no invoice
            </div>
            {bottlenecks.acceptedNoInvoice.length === 0 ? (
              <EmptyHint>None — all accepted quotes are invoiced.</EmptyHint>
            ) : (
              <ul className="divide-y rounded-lg border">
                {bottlenecks.acceptedNoInvoice.map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <Link to={`/billing/quotes/${q.id}`} className="truncate hover:text-primary hover:underline">
                      {q.quoteNumber}
                    </Link>
                    <span className="shrink-0 rounded-full bg-violet-400/10 px-2 py-0.5 text-xs font-medium text-violet-400">
                      no invoice
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Panel>
    </div>
  )
}
