/**
 * AI Agents Page
 * Displays research agents for automotive users, empty state for non-automotive users
 */
// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Stats cards: text-xl → text-2xl, gap-3 → gap-4
// - Empty states: h-8 w-8 p-8 → h-12 w-12 p-12, text-sm → text-lg
// - Page container: space-y-4 → space-y-6
// =============================================================================

import { useState } from 'react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Bot,
  Play,
  PlayCircle,
  History,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  Lightbulb,
  Car,
  Users,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import {
  useResearchAgents,
  useAgentRuns,
  useResearchStats,
  useTriggerAgent,
  useTriggerAllAgents,
} from '@/hooks/api/useMarketingHub'
import type { AgentRunStatus } from '@/types/marketing-hub'

const agentIcons: Record<string, React.ElementType> = {
  'inventory-intelligence': Car,
  'customer-lifecycle': Users,
  default: Bot,
}

const agentColors: Record<string, string> = {
  'inventory-intelligence': 'text-blue-600 bg-blue-100',
  'customer-lifecycle': 'text-purple-600 bg-purple-100',
  default: 'text-gray-600 bg-gray-100',
}

const statusIcons: Record<AgentRunStatus, React.ElementType> = {
  pending: Clock,
  running: Loader2,
  completed: CheckCircle2,
  failed: XCircle,
}

const statusColors: Record<AgentRunStatus, string> = {
  pending: 'text-yellow-600 bg-yellow-100',
  running: 'text-blue-600 bg-blue-100',
  completed: 'text-green-600 bg-green-100',
  failed: 'text-red-600 bg-red-100',
}

function AgentCard({
  id,
  name,
  description,
  supportedInsightTypes,
  lastRun,
  totalRuns,
  totalInsights,
  isRunning,
  onRun,
}: {
  id: string
  name: string
  description: string
  supportedInsightTypes: string[]
  lastRun?: string | null
  totalRuns: number
  totalInsights: number
  isRunning: boolean
  onRun: () => void
}) {
  const Icon = agentIcons[id] || agentIcons.default
  const colorClass = agentColors[id] || agentColors.default

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className={cn('p-2 rounded-lg', colorClass)}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">{name}</CardTitle>
              <CardDescription className="text-xs mt-0.5">{description}</CardDescription>
            </div>
          </div>
          <Button size="sm" onClick={onRun} disabled={isRunning} className="gap-1.5">
            {isRunning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Run Now
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
          <div className="flex items-center gap-1">
            <History className="h-3.5 w-3.5" />
            <span>{totalRuns} runs</span>
          </div>
          <div className="flex items-center gap-1">
            <Lightbulb className="h-3.5 w-3.5" />
            <span>{totalInsights} insights</span>
          </div>
          {lastRun && (
            <div className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              <span>Last: {formatDistanceToNow(new Date(lastRun), { addSuffix: true })}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {supportedInsightTypes.slice(0, 4).map((type) => (
            <Badge key={type} variant="secondary" className="text-[10px] capitalize">
              {type.replace(/_/g, ' ')}
            </Badge>
          ))}
          {supportedInsightTypes.length > 4 && (
            <Badge variant="secondary" className="text-[10px]">
              +{supportedInsightTypes.length - 4} more
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function RunHistoryTable({ runs, isLoading }: { runs: ReturnType<typeof useAgentRuns>['data']; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (!runs?.runs?.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No runs yet</p>
        <p className="text-xs mt-1">Run an agent to see history here</p>
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Agent</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Analyzed</TableHead>
          <TableHead className="text-right">Insights</TableHead>
          <TableHead className="text-right">Duration</TableHead>
          <TableHead className="text-right">Started</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {runs.runs.map((run) => {
          const StatusIcon = statusIcons[run.status]
          const statusColorClass = statusColors[run.status]

          return (
            <TableRow key={run.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <div className={cn('p-1 rounded', agentColors[run.agentId] || agentColors.default)}>
                    {(() => {
                      const AgentIcon = agentIcons[run.agentId] || agentIcons.default
                      return <AgentIcon className="h-3.5 w-3.5" />
                    })()}
                  </div>
                  <span className="text-sm font-medium">{run.agentName}</span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant="secondary" className={cn('gap-1', statusColorClass)}>
                  <StatusIcon className={cn('h-3 w-3', run.status === 'running' && 'animate-spin')} />
                  <span className="capitalize">{run.status}</span>
                </Badge>
              </TableCell>
              <TableCell className="text-right text-sm">{run.itemsAnalyzed.toLocaleString()}</TableCell>
              <TableCell className="text-right text-sm">{run.insightsGenerated}</TableCell>
              <TableCell className="text-right text-sm text-muted-foreground">
                {run.duration ? `${(run.duration / 1000).toFixed(1)}s` : '-'}
              </TableCell>
              <TableCell className="text-right text-sm text-muted-foreground">
                {formatDistanceToNow(new Date(run.createdAt), { addSuffix: true })}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

function StatsCards({ stats, isLoading }: { stats: ReturnType<typeof useResearchStats>['data']; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="pt-3 pb-3">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-6 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (!stats) {
    return null
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <History className="h-3.5 w-3.5" />
            <span className="text-xs font-medium">Total Runs</span>
          </div>
          <p className="text-xl font-bold">{stats.totalRuns}</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Lightbulb className="h-3.5 w-3.5" />
            <span className="text-xs font-medium">Total Insights</span>
          </div>
          <p className="text-xl font-bold">{stats.totalInsights}</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <TrendingUp className="h-3.5 w-3.5" />
            <span className="text-xs font-medium">Insights per Run</span>
          </div>
          <p className="text-xl font-bold">
            {stats.totalRuns > 0 ? (stats.totalInsights / stats.totalRuns).toFixed(1) : '0'}
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Clock className="h-3.5 w-3.5" />
            <span className="text-xs font-medium">Last Run</span>
          </div>
          <p className="text-sm font-medium">
            {stats.lastRunAt ? formatDistanceToNow(new Date(stats.lastRunAt), { addSuffix: true }) : 'Never'}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function AutomotiveAgentsContent() {
  const [activeTab, setActiveTab] = useState<'agents' | 'history'>('agents')
  const [runningAgents, setRunningAgents] = useState<Set<string>>(new Set())

  const { data: agents, isLoading: agentsLoading, error: agentsError } = useResearchAgents()
  const { data: runs, isLoading: runsLoading, refetch: refetchRuns } = useAgentRuns({ limit: 20 })
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useResearchStats()

  const triggerAgent = useTriggerAgent()
  const triggerAllAgents = useTriggerAllAgents()

  const handleRunAgent = async (agentId: string) => {
    setRunningAgents((prev) => new Set(prev).add(agentId))
    try {
      await triggerAgent.mutateAsync(agentId)
      refetchRuns()
      refetchStats()
    } finally {
      setRunningAgents((prev) => {
        const next = new Set(prev)
        next.delete(agentId)
        return next
      })
    }
  }

  const handleRunAllAgents = async () => {
    if (!agents) return
    const allIds = new Set(agents.map((a) => a.id))
    setRunningAgents(allIds)
    try {
      await triggerAllAgents.mutateAsync()
      refetchRuns()
      refetchStats()
    } finally {
      setRunningAgents(new Set())
    }
  }

  // Get stats per agent
  const getAgentStats = (agentId: string) => {
    const agentStats = stats?.byAgent?.[agentId]
    return {
      totalRuns: agentStats?.runs || 0,
      totalInsights: agentStats?.insights || 0,
    }
  }

  return (
    <PageContainer className="space-y-4">
      <PageTitle
        title="AI Agents"
        description="AI agents that analyze your inventory and customer data to generate actionable insights"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                refetchRuns()
                refetchStats()
              }}
              className="gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={handleRunAllAgents}
              disabled={triggerAllAgents.isPending || runningAgents.size > 0}
              className="gap-1.5"
            >
              {triggerAllAgents.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <PlayCircle className="h-3.5 w-3.5" />
                  Run All Agents
                </>
              )}
            </Button>
          </div>
        }
      />

      <StatsCards stats={stats} isLoading={statsLoading} />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'agents' | 'history')}>
        <TabsList>
          <TabsTrigger value="agents" className="gap-1.5">
            <Bot className="h-3.5 w-3.5" />
            Agents
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <History className="h-3.5 w-3.5" />
            Run History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agents" className="mt-3">
          {agentsLoading ? (
            <div className="grid md:grid-cols-2 gap-3">
              {[1, 2].map((i) => (
                <Card key={i}>
                  <CardContent className="pt-4">
                    <Skeleton className="h-24 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : agents?.length ? (
            <div className="grid md:grid-cols-2 gap-3">
              {agents.map((agent) => {
                const agentStats = getAgentStats(agent.id)
                return (
                  <AgentCard
                    key={agent.id}
                    id={agent.id}
                    name={agent.name}
                    description={agent.description}
                    supportedInsightTypes={agent.supportedInsightTypes}
                    lastRun={stats?.lastRunAt}
                    totalRuns={agentStats.totalRuns}
                    totalInsights={agentStats.totalInsights}
                    isRunning={runningAgents.has(agent.id)}
                    onRun={() => handleRunAgent(agent.id)}
                  />
                )
              })}
            </div>
          ) : agentsError ? (
            <div className="text-center py-8 text-muted-foreground">
              <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-red-500" />
              <p className="text-sm text-red-600">Failed to load AI agents</p>
              <p className="text-xs mt-1">{(agentsError as Error)?.message || 'Unknown error'}</p>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No AI agents configured</p>
              <p className="text-xs mt-1">Contact support to enable AI agents</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-3">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Run History</CardTitle>
                  <CardDescription className="text-xs">Recent agent runs and their results</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => refetchRuns()} className="gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <RunHistoryTable runs={runs} isLoading={runsLoading} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}

export default function Agents() {
  return <AutomotiveAgentsContent />
}
