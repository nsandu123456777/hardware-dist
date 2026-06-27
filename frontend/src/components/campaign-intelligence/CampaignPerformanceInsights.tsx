/**
 * Campaign Performance Insights Component
 * AI-powered analysis of campaign performance with recommendations
 */

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  TrendingUp,
  TrendingDown,
  Target,
  Mail,
  MousePointer,
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  BarChart3,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Campaign, CampaignStats } from '@/types/campaign'

interface CampaignPerformanceInsightsProps {
  campaign: Campaign
  stats?: CampaignStats
  className?: string
}

interface Insight {
  type: 'success' | 'warning' | 'info'
  title: string
  description: string
  metric?: string
  recommendation?: string
}

interface Benchmark {
  name: string
  value: number
  benchmark: number
  isGood: boolean
}

// Industry benchmarks for automotive email marketing
const INDUSTRY_BENCHMARKS = {
  openRate: 21.5,
  clickRate: 2.8,
  bounceRate: 0.5,
  unsubscribeRate: 0.3,
  deliveryRate: 98.5,
}

function calculateInsights(campaign: Campaign, stats?: CampaignStats): Insight[] {
  const insights: Insight[] = []

  if (!stats || campaign.sentCount === 0) {
    insights.push({
      type: 'info',
      title: 'No data yet',
      description: 'Performance insights will appear once the campaign starts sending.',
    })
    return insights
  }

  const openRate = stats.openRate || 0
  const clickRate = stats.clickRate || 0
  const bounceRate = stats.bounceRate || 0

  // Open rate analysis
  if (openRate >= INDUSTRY_BENCHMARKS.openRate * 1.2) {
    insights.push({
      type: 'success',
      title: 'Excellent open rate',
      description: `Your ${openRate.toFixed(1)}% open rate is ${((openRate / INDUSTRY_BENCHMARKS.openRate - 1) * 100).toFixed(0)}% above industry average.`,
      metric: `${openRate.toFixed(1)}%`,
      recommendation: 'Consider using similar subject line patterns in future campaigns.',
    })
  } else if (openRate < INDUSTRY_BENCHMARKS.openRate * 0.8) {
    insights.push({
      type: 'warning',
      title: 'Open rate needs improvement',
      description: `Your ${openRate.toFixed(1)}% open rate is below the ${INDUSTRY_BENCHMARKS.openRate}% industry average.`,
      metric: `${openRate.toFixed(1)}%`,
      recommendation: 'Try A/B testing subject lines with urgency, personalization, or questions.',
    })
  }

  // Click rate analysis
  if (clickRate >= INDUSTRY_BENCHMARKS.clickRate * 1.2) {
    insights.push({
      type: 'success',
      title: 'Strong click engagement',
      description: `Your ${clickRate.toFixed(1)}% click rate shows excellent content engagement.`,
      metric: `${clickRate.toFixed(1)}%`,
      recommendation: 'Your CTA placement and copy are working well. Document what worked.',
    })
  } else if (clickRate < INDUSTRY_BENCHMARKS.clickRate * 0.8 && openRate > INDUSTRY_BENCHMARKS.openRate) {
    insights.push({
      type: 'warning',
      title: 'Good opens but low clicks',
      description: 'Recipients are opening but not clicking. Content may not match subject line promise.',
      metric: `${clickRate.toFixed(1)}%`,
      recommendation: 'Review CTA visibility, button placement, and ensure content delivers on subject line.',
    })
  }

  // Bounce rate analysis
  if (bounceRate > INDUSTRY_BENCHMARKS.bounceRate * 2) {
    insights.push({
      type: 'warning',
      title: 'High bounce rate detected',
      description: `${bounceRate.toFixed(1)}% of emails bounced. This affects sender reputation.`,
      metric: `${bounceRate.toFixed(1)}%`,
      recommendation: 'Clean your email list and implement email verification before sending.',
    })
  }

  // Engagement timing
  if (campaign.status === 'completed' && campaign.completedAt) {
    const sendTime = new Date(campaign.scheduledFor || campaign.createdAt)
    const hour = sendTime.getHours()

    if (hour >= 9 && hour <= 11 && openRate > INDUSTRY_BENCHMARKS.openRate) {
      insights.push({
        type: 'info',
        title: 'Morning send time worked well',
        description: 'Sending between 9-11 AM resulted in good engagement.',
        recommendation: 'Continue scheduling campaigns for mid-morning delivery.',
      })
    }
  }

  // Segment performance
  if (campaign.segmentation && Object.keys(campaign.segmentation).length > 0) {
    insights.push({
      type: 'info',
      title: 'Targeted campaign',
      description: 'This campaign used audience segmentation for better relevance.',
      recommendation: 'Segmented campaigns typically perform 14% better than broadcast emails.',
    })
  } else {
    insights.push({
      type: 'info',
      title: 'No segmentation applied',
      description: 'This was a broadcast campaign to all eligible contacts.',
      recommendation: 'Consider segmenting by vehicle type, service history, or engagement level.',
    })
  }

  return insights
}

function calculateBenchmarks(stats?: CampaignStats): Benchmark[] {
  if (!stats) return []

  return [
    {
      name: 'Open Rate',
      value: stats.openRate || 0,
      benchmark: INDUSTRY_BENCHMARKS.openRate,
      isGood: (stats.openRate || 0) >= INDUSTRY_BENCHMARKS.openRate,
    },
    {
      name: 'Click Rate',
      value: stats.clickRate || 0,
      benchmark: INDUSTRY_BENCHMARKS.clickRate,
      isGood: (stats.clickRate || 0) >= INDUSTRY_BENCHMARKS.clickRate,
    },
    {
      name: 'Bounce Rate',
      value: stats.bounceRate || 0,
      benchmark: INDUSTRY_BENCHMARKS.bounceRate,
      isGood: (stats.bounceRate || 0) <= INDUSTRY_BENCHMARKS.bounceRate,
    },
  ]
}

export function CampaignPerformanceInsights({ campaign, stats, className }: CampaignPerformanceInsightsProps) {
  const insights = calculateInsights(campaign, stats)
  const benchmarks = calculateBenchmarks(stats)

  const overallScore = stats
    ? Math.min(
        100,
        Math.round(
          ((stats.openRate || 0) / INDUSTRY_BENCHMARKS.openRate) * 40 +
            ((stats.clickRate || 0) / INDUSTRY_BENCHMARKS.clickRate) * 40 +
            (Math.max(0, INDUSTRY_BENCHMARKS.bounceRate - (stats.bounceRate || 0)) / INDUSTRY_BENCHMARKS.bounceRate) *
              20
        )
      )
    : 0

  return (
    <div className={cn('space-y-4', className)}>
      {/* Overall Performance Score */}
      {campaign.sentCount > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Performance Score
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20">
                <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 36 36">
                  <circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    className="text-muted"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeDasharray={`${overallScore} 100`}
                    className={cn(
                      overallScore >= 80 ? 'text-green-500' : overallScore >= 60 ? 'text-yellow-500' : 'text-red-500'
                    )}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold">{overallScore}</span>
                </div>
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium">
                  {overallScore >= 80
                    ? 'Excellent Performance'
                    : overallScore >= 60
                      ? 'Good Performance'
                      : overallScore >= 40
                        ? 'Average Performance'
                        : 'Needs Improvement'}
                </p>
                <p className="text-[10px] text-muted-foreground mt-1">Compared to automotive industry benchmarks</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Benchmarks Comparison */}
      {benchmarks.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="h-4 w-4" />
              vs. Industry Benchmarks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {benchmarks.map((benchmark) => (
              <div key={benchmark.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{benchmark.name}</span>
                  <div className="flex items-center gap-2">
                    <span className={cn('font-medium', benchmark.isGood ? 'text-green-600' : 'text-red-600')}>
                      {benchmark.value.toFixed(1)}%
                    </span>
                    <span className="text-muted-foreground">/ {benchmark.benchmark}%</span>
                    {benchmark.isGood ? (
                      <TrendingUp className="h-3 w-3 text-green-600" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-red-600" />
                    )}
                  </div>
                </div>
                <Progress
                  value={Math.min(100, (benchmark.value / benchmark.benchmark) * 100)}
                  className={cn('h-1.5', benchmark.isGood ? '[&>div]:bg-green-500' : '[&>div]:bg-red-500')}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* AI Insights */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Lightbulb className="h-4 w-4" />
            AI Insights
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {insights.map((insight, index) => (
            <div
              key={index}
              className={cn(
                'p-3 rounded-lg border',
                insight.type === 'success' && 'bg-green-50 border-green-200',
                insight.type === 'warning' && 'bg-yellow-50 border-yellow-200',
                insight.type === 'info' && 'bg-blue-50 border-blue-200'
              )}
            >
              <div className="flex items-start gap-2">
                {insight.type === 'success' && <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />}
                {insight.type === 'warning' && <AlertCircle className="h-4 w-4 text-yellow-600 shrink-0 mt-0.5" />}
                {insight.type === 'info' && <Lightbulb className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium">{insight.title}</p>
                    {insight.metric && (
                      <Badge variant="secondary" className="text-[10px]">
                        {insight.metric}
                      </Badge>
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{insight.description}</p>
                  {insight.recommendation && (
                    <p className="text-[10px] font-medium mt-1.5 pt-1.5 border-t border-dashed">
                      Tip: {insight.recommendation}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Quick Stats */}
      {campaign.sentCount > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Delivery Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center p-2 rounded bg-muted/50">
                <Users className="h-4 w-4 mx-auto text-muted-foreground" />
                <p className="text-lg font-bold mt-1">{campaign.totalRecipients.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">Recipients</p>
              </div>
              <div className="text-center p-2 rounded bg-muted/50">
                <Mail className="h-4 w-4 mx-auto text-muted-foreground" />
                <p className="text-lg font-bold mt-1">{campaign.deliveredCount.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">Delivered</p>
              </div>
              <div className="text-center p-2 rounded bg-muted/50">
                <MousePointer className="h-4 w-4 mx-auto text-muted-foreground" />
                <p className="text-lg font-bold mt-1">{campaign.openedCount.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">Opened</p>
              </div>
              <div className="text-center p-2 rounded bg-muted/50">
                <Target className="h-4 w-4 mx-auto text-muted-foreground" />
                <p className="text-lg font-bold mt-1">{campaign.clickedCount.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">Clicked</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
