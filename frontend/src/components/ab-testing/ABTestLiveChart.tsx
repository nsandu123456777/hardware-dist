/**
 * A/B Test Live Chart Component
 * Real-time visualization of A/B test performance during campaign execution
 */

import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Activity, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ABTestResults } from '@/types/ab-test'

interface ABTestLiveChartProps {
  results: ABTestResults
  className?: string
}

const METRIC_COLORS = ['bg-blue-500', 'bg-emerald-500', 'bg-amber-500', 'bg-purple-500']

export function ABTestLiveChart({ results, className }: ABTestLiveChartProps) {
  // Calculate max values for scaling
  const maxSent = useMemo(() => Math.max(...results.variants.map((v) => v.sent), 1), [results.variants])
  const maxDelivered = useMemo(() => Math.max(...results.variants.map((v) => v.delivered), 1), [results.variants])
  const maxOpenRate = useMemo(() => Math.max(...results.variants.map((v) => v.openRate), 1), [results.variants])
  const maxClickRate = useMemo(() => Math.max(...results.variants.map((v) => v.clickRate), 1), [results.variants])

  // Find the leading variant
  const leadingVariant = useMemo(() => {
    return results.variants.reduce((leader, current) => {
      return current.openRate > leader.openRate ? current : leader
    }, results.variants[0])
  }, [results.variants])

  return (
    <Card className={cn(className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-500 animate-pulse" />
              Live Performance Comparison
            </CardTitle>
            <CardDescription className="text-xs mt-1">Auto-refreshes every 30 seconds</CardDescription>
          </div>
          {results.status === 'running' && (
            <Badge variant="outline" className="text-blue-600 border-blue-300">
              <span className="h-1.5 w-1.5 bg-blue-500 rounded-full animate-pulse mr-1.5" />
              Live
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Variant Comparison Bars */}
        <div className="space-y-4">
          {results.variants.map((variant, index) => {
            const isLeading = variant.id === leadingVariant.id
            const colorClass = METRIC_COLORS[index % METRIC_COLORS.length]

            // Calculate trends (would need historical data for real trends)
            const trend = variant.improvementOverControl || 0

            return (
              <div key={variant.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={cn('h-3 w-3 rounded-full', colorClass)} />
                    <span className="text-sm font-medium">{variant.name}</span>
                    {variant.isControl && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        Control
                      </Badge>
                    )}
                    {isLeading && !variant.isControl && (
                      <Badge className="bg-emerald-500 text-white text-[10px] px-1.5 py-0">Leading</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {trend !== 0 && (
                      <div
                        className={cn(
                          'flex items-center gap-0.5 text-xs',
                          trend > 0 ? 'text-emerald-600' : trend < 0 ? 'text-red-600' : 'text-muted-foreground'
                        )}
                      >
                        {trend > 0 ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : trend < 0 ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : (
                          <Minus className="h-3 w-3" />
                        )}
                        <span>
                          {trend > 0 ? '+' : ''}
                          {trend.toFixed(1)}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress bars for each metric */}
                <div className="grid grid-cols-4 gap-2">
                  <MetricBar label="Sent" value={variant.sent} max={maxSent} colorClass={colorClass} />
                  <MetricBar label="Delivered" value={variant.delivered} max={maxDelivered} colorClass={colorClass} />
                  <MetricBar
                    label="Open Rate"
                    value={variant.openRate}
                    max={maxOpenRate}
                    suffix="%"
                    colorClass={colorClass}
                  />
                  <MetricBar
                    label="Click Rate"
                    value={variant.clickRate}
                    max={maxClickRate}
                    suffix="%"
                    colorClass={colorClass}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 pt-2 border-t text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-blue-500" />
            <span>Sent: Total emails queued</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Delivered: Successfully received</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-amber-500" />
            <span>Open Rate: Unique opens</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-purple-500" />
            <span>Click Rate: Unique clicks</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface MetricBarProps {
  label: string
  value: number
  max: number
  suffix?: string
  colorClass: string
}

function MetricBar({ label, value, max, suffix = '', colorClass }: MetricBarProps) {
  const percentage = max > 0 ? (value / max) * 100 : 0

  return (
    <div className="space-y-1">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <Progress value={percentage} className={cn('h-1.5', `[&>div]:${colorClass}`)} />
      <div className="text-xs font-medium">
        {typeof value === 'number' && value % 1 !== 0 ? value.toFixed(1) : value.toLocaleString()}
        {suffix}
      </div>
    </div>
  )
}
