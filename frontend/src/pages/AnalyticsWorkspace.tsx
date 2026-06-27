import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarChart3 } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { CommandHeader } from '@/components/command/CommandKit'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { AnalyticsTab } from '@/types/analytics'
import { RevenueTab } from './analytics/RevenueTab'
import { OperationsTab } from './analytics/OperationsTab'
import { PeopleTab } from './analytics/PeopleTab'
import { ComplianceTab } from './analytics/ComplianceTab'

const TABS: { key: AnalyticsTab; label: string }[] = [
  { key: 'revenue', label: 'Revenue' },
  { key: 'operations', label: 'Operations' },
  { key: 'people', label: 'People' },
  { key: 'compliance', label: 'Compliance' },
]

type RangeKey = 'today' | 'week' | 'month' | 'quarter' | 'ytd' | '30d'
const RANGES: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'quarter', label: 'This quarter' },
  { key: 'ytd', label: 'YTD' },
  { key: '30d', label: 'Last 30 days' },
]

function rangeToDates(key: RangeKey): { from: string; to: string } {
  const now = new Date()
  const to = now
  let from: Date
  switch (key) {
    case 'today':
      from = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      break
    case 'week': {
      const dow = (now.getDay() + 6) % 7
      from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow)
      break
    }
    case 'month':
      from = new Date(now.getFullYear(), now.getMonth(), 1)
      break
    case 'quarter':
      from = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)
      break
    case 'ytd':
      from = new Date(now.getFullYear(), 0, 1)
      break
    default:
      from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  }
  return { from: from.toISOString(), to: to.toISOString() }
}

export default function AnalyticsWorkspace() {
  useDocumentTitle('Analytics')
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as AnalyticsTab) || 'revenue'
  const rangeKey = (params.get('range') as RangeKey) || '30d'

  const { from, to } = useMemo(() => rangeToDates(rangeKey), [rangeKey])

  const setTab = (t: AnalyticsTab) => {
    const next = new URLSearchParams(params)
    next.set('tab', t)
    setParams(next, { replace: true })
  }
  const setRange = (r: RangeKey) => {
    const next = new URLSearchParams(params)
    next.set('range', r)
    setParams(next, { replace: true })
  }

  return (
    <PageContainer className="space-y-6">
      <CommandHeader
        title="Analytics"
        subtitle="Deep dive across revenue, operations, people and compliance"
        icon={BarChart3}
        status={{ label: 'Live', tone: 'emerald' }}
      >
        <select
          value={rangeKey}
          onChange={(e) => setRange(e.target.value as RangeKey)}
          className="h-9 w-44 rounded-md border border-input bg-background px-3 text-sm shadow-sm"
        >
          {RANGES.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
        </select>
      </CommandHeader>

      {/* Tab nav */}
      <div className="flex gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'revenue' && <RevenueTab from={from} to={to} />}
      {tab === 'operations' && <OperationsTab from={from} to={to} />}
      {tab === 'people' && <PeopleTab from={from} to={to} />}
      {tab === 'compliance' && <ComplianceTab from={from} to={to} />}
    </PageContainer>
  )
}
