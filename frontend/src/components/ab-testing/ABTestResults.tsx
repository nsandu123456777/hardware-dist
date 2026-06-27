/**
 * A/B Test Results Component
 * Display and analyze A/B test results with statistical significance
 */

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Target,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  BarChart3,
  Users,
  Mail,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useABTestResults, useSelectWinner, useSendWinnerToRemaining } from '@/hooks/api/useABTests'
import { toast } from 'sonner'
import type { ABTest, ABTestResults as ABTestResultsType, WinnerCriteria } from '@/types/ab-test'
import { Send } from 'lucide-react'

interface ABTestResultsProps {
  test: ABTest
  className?: string
  onWinnerSelected?: () => void
}

const CRITERIA_LABELS: Record<WinnerCriteria, string> = {
  open_rate: 'Open Rate',
  click_rate: 'Click Rate',
  conversion_rate: 'Conversion Rate',
}

function getMetricValue(variant: ABTestResultsType['variants'][number], criteria: WinnerCriteria): number {
  switch (criteria) {
    case 'open_rate':
      return variant.openRate
    case 'click_rate':
      return variant.clickRate
    case 'conversion_rate':
      return variant.conversionRate
    default:
      return 0
  }
}

export function ABTestResults({ test, className, onWinnerSelected }: ABTestResultsProps) {
  const { data: results, isLoading, refetch } = useABTestResults(test.id)
  const selectWinner = useSelectWinner()
  const sendWinnerToRemaining = useSendWinnerToRemaining()

  const handleSelectWinner = async (variantId: string) => {
    try {
      await selectWinner.mutateAsync({ testId: test.id, variantId })
      toast.success('Winner selected! The winning variant will be sent to remaining recipients.')
      onWinnerSelected?.()
    } catch (error) {
      toast.error('Failed to select winner')
      console.error('Select winner error:', error)
    }
  }

  const handleSendWinnerToRemaining = async () => {
    try {
      const result = await sendWinnerToRemaining.mutateAsync(test.id)
      if (result.data.queuedRecipients > 0) {
        toast.success(
          `Sending winning variant to ${result.data.queuedRecipients.toLocaleString()} remaining recipients`
        )
      } else {
        toast.info('No remaining recipients to send to')
      }
      onWinnerSelected?.()
    } catch (error) {
      toast.error('Failed to send winner to remaining recipients')
      console.error('Send winner error:', error)
    }
  }

  if (isLoading) {
    return (
      <div className={cn('flex items-center justify-center py-12', className)}>
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!results) {
    return (
      <div className={cn('text-center py-12 text-muted-foreground', className)}>
        <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No results available yet</p>
      </div>
    )
  }

  const bestVariant = results.variants.reduce((best, current) => {
    const bestValue = getMetricValue(best, test.winnerCriteria)
    const currentValue = getMetricValue(current, test.winnerCriteria)
    return currentValue > bestValue ? current : best
  }, results.variants[0])

  const hasStatisticalSignificance = results.variants.some((v) => v.isStatisticallySignificant)

  return (
    <div className={cn('space-y-4', className)}>
      {/* Status Banner */}
      <Card
        className={cn(
          test.status === 'completed' && 'border-green-200 bg-green-50',
          test.status === 'running' && 'border-blue-200 bg-blue-50'
        )}
      >
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {test.status === 'completed' ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <Clock className="h-5 w-5 text-blue-600 animate-pulse" />
              )}
              <div>
                <p className="font-medium text-sm">
                  {test.status === 'completed' ? 'Test Completed' : 'Test In Progress'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {test.status === 'completed'
                    ? results.winner
                      ? `Winner: ${results.winner.variantName}`
                      : 'No significant winner detected'
                    : `Testing ${results.variants.length} variants`}
                </p>
              </div>
            </div>
            {test.status === 'running' && (
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Refresh Results
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Winner Banner */}
      {results.winner && (
        <Card className="border-yellow-200 bg-gradient-to-r from-yellow-50 to-orange-50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Trophy className="h-6 w-6 text-yellow-600" />
                <div>
                  <p className="font-semibold">{results.winner.variantName} is the winner!</p>
                  <p className="text-sm text-muted-foreground">
                    {CRITERIA_LABELS[results.winner.criteria]}: {results.winner.value.toFixed(1)}% with{' '}
                    {results.winner.confidence.toFixed(0)}% confidence
                  </p>
                </div>
              </div>
              {test.sendWinnerToRemaining && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleSendWinnerToRemaining}
                  disabled={sendWinnerToRemaining.isPending}
                  className="bg-yellow-600 hover:bg-yellow-700"
                >
                  {sendWinnerToRemaining.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Send to Remaining
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Overall Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Users className="h-4 w-4" />
              <span className="text-xs">Total Sent</span>
            </div>
            <p className="text-2xl font-bold">{results.totalSent.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Mail className="h-4 w-4" />
              <span className="text-xs">Delivered</span>
            </div>
            <p className="text-2xl font-bold">{results.totalDelivered.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Target className="h-4 w-4" />
              <span className="text-xs">Testing Metric</span>
            </div>
            <p className="text-lg font-bold">{CRITERIA_LABELS[test.winnerCriteria]}</p>
          </CardContent>
        </Card>
      </div>

      {/* Variant Results */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Variant Performance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {results.variants.map((variant, index) => {
            const isWinner = results.winner?.variantId === variant.id
            const isBest = variant.id === bestVariant.id && !results.winner
            const metricValue = getMetricValue(variant, test.winnerCriteria)
            const maxMetricValue = Math.max(...results.variants.map((v) => getMetricValue(v, test.winnerCriteria)))

            return (
              <div
                key={variant.id}
                className={cn(
                  'p-4 rounded-lg border',
                  isWinner && 'border-yellow-300 bg-yellow-50',
                  isBest && !isWinner && 'border-blue-200 bg-blue-50'
                )}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{variant.name}</span>
                    {isWinner && (
                      <Badge className="bg-yellow-500 text-white">
                        <Trophy className="h-3 w-3 mr-1" />
                        Winner
                      </Badge>
                    )}
                    {isBest && !isWinner && <Badge variant="secondary">Leading</Badge>}
                    {variant.isStatisticallySignificant && (
                      <Badge variant="outline" className="text-green-600 border-green-300">
                        Significant
                      </Badge>
                    )}
                  </div>
                  {test.status === 'running' && !test.winningVariantId && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSelectWinner(variant.id)}
                      disabled={selectWinner.isPending}
                    >
                      {selectWinner.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Select Winner'}
                    </Button>
                  )}
                </div>

                {/* Metric Bar */}
                <div className="space-y-2 mb-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{CRITERIA_LABELS[test.winnerCriteria]}</span>
                    <span className="font-medium">{metricValue.toFixed(1)}%</span>
                  </div>
                  <Progress
                    value={(metricValue / maxMetricValue) * 100}
                    className={cn(
                      'h-2',
                      isWinner && '[&>div]:bg-yellow-500',
                      isBest && !isWinner && '[&>div]:bg-blue-500'
                    )}
                  />
                </div>

                {/* Detailed Stats */}
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-lg font-semibold">{variant.openRate.toFixed(1)}%</p>
                    <p className="text-xs text-muted-foreground">Open Rate</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold">{variant.clickRate.toFixed(1)}%</p>
                    <p className="text-xs text-muted-foreground">Click Rate</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold">{variant.conversionRate.toFixed(1)}%</p>
                    <p className="text-xs text-muted-foreground">Conversion</p>
                  </div>
                </div>

                {/* Improvement vs Control */}
                {variant.improvementOverControl !== undefined && index > 0 && (
                  <div className="mt-3 pt-3 border-t">
                    <div className="flex items-center gap-2">
                      {variant.improvementOverControl > 0 ? (
                        <TrendingUp className="h-4 w-4 text-green-600" />
                      ) : (
                        <TrendingDown className="h-4 w-4 text-red-600" />
                      )}
                      <span
                        className={cn(
                          'text-sm font-medium',
                          variant.improvementOverControl > 0 ? 'text-green-600' : 'text-red-600'
                        )}
                      >
                        {variant.improvementOverControl > 0 ? '+' : ''}
                        {variant.improvementOverControl.toFixed(1)}% vs Control
                      </span>
                      {variant.confidenceScore && (
                        <span className="text-xs text-muted-foreground">
                          ({variant.confidenceScore.toFixed(0)}% confidence)
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Recommendations */}
      {results.recommendations.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="h-4 w-4" />
              Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {results.recommendations.map((rec, index) => (
                <li key={index} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Statistical Note */}
      {!hasStatisticalSignificance && test.status === 'running' && (
        <Card className="border-dashed">
          <CardContent className="py-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-muted-foreground shrink-0" />
              <div>
                <p className="text-sm font-medium">Not Yet Statistically Significant</p>
                <p className="text-xs text-muted-foreground mt-1">
                  The test needs more data to determine a winner with {test.confidenceLevel}% confidence. Current
                  sample: {results.totalSent} / {test.minimumSampleSize * results.variants.length} minimum required.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
