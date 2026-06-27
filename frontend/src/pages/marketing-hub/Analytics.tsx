/**
 * Marketing Hub Analytics Page
 * Comprehensive analytics dashboard with metrics, funnel, ROI, and performance data
 */

import { useState, useMemo } from 'react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  BarChart3,
  TrendingUp,
  Users,
  DollarSign,
  Target,
  Zap,
  Mail,
  Bot,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Lightbulb,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  useCampaignAnalytics,
  useInquiryAnalytics,
  useInsightAnalytics,
  useAIUsageAnalytics,
  useFunnelAnalysis,
  useROIMetrics,
  useChannelROI,
  useRepPerformance,
  useRecommendations,
} from '@/hooks/api/useMarketingHub'
import type { DateRange, FunnelStage, ChannelROI, SalesRepPerformance, Recommendation } from '@/types/marketing-hub'

type DateRangeOption = '7d' | '30d' | '90d' | 'ytd'

function getDateRange(option: DateRangeOption): DateRange {
  const end = new Date()
  const start = new Date()

  switch (option) {
    case '7d':
      start.setDate(start.getDate() - 7)
      break
    case '30d':
      start.setDate(start.getDate() - 30)
      break
    case '90d':
      start.setDate(start.getDate() - 90)
      break
    case 'ytd':
      start.setMonth(0, 1)
      start.setHours(0, 0, 0, 0)
      break
  }

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  }
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`
}

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ElementType
  trend?: number
  loading?: boolean
  variant?: 'default' | 'success' | 'warning' | 'danger'
}

function MetricCard({ title, value, subtitle, icon: Icon, trend, loading, variant = 'default' }: MetricCardProps) {
  const variantColors = {
    default: 'text-muted-foreground',
    success: 'text-green-600',
    warning: 'text-yellow-600',
    danger: 'text-red-600',
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-4">
          <Skeleton className="h-4 w-20 mb-2" />
          <Skeleton className="h-8 w-24 mb-1" />
          <Skeleton className="h-3 w-16" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="pt-4">
        <div className={cn('flex items-center gap-2 mb-1', variantColors[variant])}>
          <Icon className="h-4 w-4" />
          <span className="text-xs font-medium">{title}</span>
        </div>
        <p className="text-2xl font-bold">{value}</p>
        <div className="flex items-center gap-2 mt-1">
          {trend !== undefined && (
            <span
              className={cn('flex items-center text-xs font-medium', trend >= 0 ? 'text-green-600' : 'text-red-600')}
            >
              {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(trend).toFixed(1)}%
            </span>
          )}
          {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
        </div>
      </CardContent>
    </Card>
  )
}

function FunnelChart({
  stages,
  bottleneckStage,
  isLoading,
}: {
  stages?: FunnelStage[]
  bottleneckStage?: string | null
  isLoading: boolean
}) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="space-y-1">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        ))}
      </div>
    )
  }

  if (!stages?.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Target className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No funnel data available</p>
      </div>
    )
  }

  const maxCount = stages[0]?.count || 1

  return (
    <div className="space-y-3">
      {stages.map((stage) => {
        const width = maxCount > 0 ? (stage.count / maxCount) * 100 : 0
        const isBottleneck = stage.stage === bottleneckStage

        return (
          <div key={stage.stage} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className={cn('font-medium', isBottleneck && 'text-yellow-600')}>
                {stage.stage}
                {isBottleneck && <AlertTriangle className="inline h-3 w-3 ml-1" />}
              </span>
              <span className="text-muted-foreground">
                {stage.count.toLocaleString()} ({formatPercent(stage.conversionRate)})
              </span>
            </div>
            <div className="relative h-6 bg-muted rounded overflow-hidden">
              <div
                className={cn(
                  'absolute inset-y-0 left-0 rounded transition-all',
                  isBottleneck ? 'bg-yellow-500' : 'bg-primary'
                )}
                style={{ width: `${width}%` }}
              />
              {stage.dropoffRate > 0 && (
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                  -{formatPercent(stage.dropoffRate)} dropoff
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ChannelROITable({ channels, isLoading }: { channels?: ChannelROI[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (!channels?.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No channel data available</p>
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Channel</TableHead>
          <TableHead className="text-right">Leads</TableHead>
          <TableHead className="text-right">Deals</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
          <TableHead className="text-right">ROI</TableHead>
          <TableHead className="text-right">Cost/Lead</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {channels.map((channel) => (
          <TableRow key={channel.channel}>
            <TableCell className="font-medium capitalize">{channel.channel.replace(/_/g, ' ')}</TableCell>
            <TableCell className="text-right">{channel.leads}</TableCell>
            <TableCell className="text-right">{channel.deals}</TableCell>
            <TableCell className="text-right">{formatCurrency(channel.revenue)}</TableCell>
            <TableCell className="text-right">
              <span
                className={cn(
                  'font-medium',
                  channel.roi > 0 ? 'text-green-600' : channel.roi < 0 ? 'text-red-600' : ''
                )}
              >
                {formatPercent(channel.roi)}
              </span>
            </TableCell>
            <TableCell className="text-right">{formatCurrency(channel.costPerLead)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function RepPerformanceTable({ reps, isLoading }: { reps?: SalesRepPerformance[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (!reps?.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No performance data available</p>
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Sales Rep</TableHead>
          <TableHead className="text-right">Inquiries</TableHead>
          <TableHead className="text-right">Conversion</TableHead>
          <TableHead className="text-right">Avg Response</TableHead>
          <TableHead className="text-right">Avg Deal Value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {reps.map((rep) => (
          <TableRow key={rep.repId}>
            <TableCell className="font-medium">{rep.repName}</TableCell>
            <TableCell className="text-right">{rep.inquiriesHandled}</TableCell>
            <TableCell className="text-right">
              <span
                className={cn(
                  'font-medium',
                  rep.conversionRate >= 10 ? 'text-green-600' : rep.conversionRate < 5 ? 'text-red-600' : ''
                )}
              >
                {formatPercent(rep.conversionRate)}
              </span>
            </TableCell>
            <TableCell className="text-right">{Math.round(rep.avgResponseTime)}m</TableCell>
            <TableCell className="text-right">{formatCurrency(rep.avgDealValue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  const priorityColors = {
    high: 'text-red-600 bg-red-100',
    medium: 'text-yellow-600 bg-yellow-100',
    low: 'text-gray-600 bg-gray-100',
  }

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start gap-3">
          <div className={cn('p-2 rounded-lg', priorityColors[recommendation.priority])}>
            <Lightbulb className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="secondary" className="text-[10px]">
                {recommendation.category}
              </Badge>
              <Badge className={cn('text-[10px]', priorityColors[recommendation.priority])}>
                {recommendation.priority}
              </Badge>
            </div>
            <h4 className="text-sm font-medium mb-1">{recommendation.title}</h4>
            <p className="text-xs text-muted-foreground mb-2">{recommendation.description}</p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-green-600 font-medium">
                +{formatPercent(recommendation.expectedImpact)} expected impact
              </span>
              <Button size="sm" variant="outline" className="h-7 text-xs">
                Apply
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function AnalyticsPage() {
  const [dateRangeOption, setDateRangeOption] = useState<DateRangeOption>('30d')
  const [activeTab, setActiveTab] = useState<'overview' | 'channels' | 'team' | 'recommendations'>('overview')

  const dateRange = useMemo(() => getDateRange(dateRangeOption), [dateRangeOption])

  // Fetch all analytics data
  const { data: campaigns, isLoading: campaignsLoading } = useCampaignAnalytics({ dateRange })
  const { data: inquiries, isLoading: inquiriesLoading } = useInquiryAnalytics({ dateRange })
  const { data: insights, isLoading: insightsLoading } = useInsightAnalytics({ dateRange })
  const { data: aiUsage, isLoading: aiLoading } = useAIUsageAnalytics({ dateRange })
  const { data: funnel, isLoading: funnelLoading } = useFunnelAnalysis({ dateRange })
  const { data: roi, isLoading: roiLoading } = useROIMetrics({ dateRange })
  const { data: channels, isLoading: channelsLoading } = useChannelROI({ dateRange })
  const { data: reps, isLoading: repsLoading } = useRepPerformance({ dateRange })
  const { data: recommendations, isLoading: recsLoading } = useRecommendations()

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Marketing Analytics"
        description="Performance metrics and insights for your marketing efforts"
        actions={
          <div className="flex items-center gap-2">
            <Select value={dateRangeOption} onValueChange={(v) => setDateRangeOption(v as DateRangeOption)}>
              <SelectTrigger className="w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="90d">Last 90 days</SelectItem>
                <SelectItem value="ytd">Year to date</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="overview" className="gap-1.5">
            <BarChart3 className="h-3.5 w-3.5" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="channels" className="gap-1.5">
            <Target className="h-3.5 w-3.5" />
            Channels
          </TabsTrigger>
          <TabsTrigger value="team" className="gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Team
          </TabsTrigger>
          <TabsTrigger value="recommendations" className="gap-1.5">
            <Lightbulb className="h-3.5 w-3.5" />
            Recommendations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            <MetricCard
              title="Total Inquiries"
              value={inquiries?.metrics?.inquiries_received?.toLocaleString() || '0'}
              icon={Users}
              loading={inquiriesLoading}
            />
            <MetricCard
              title="Conversion Rate"
              value={formatPercent(inquiries?.metrics?.response_rate || 0)}
              icon={Target}
              loading={inquiriesLoading}
              variant={
                inquiries?.metrics?.response_rate && inquiries.metrics.response_rate > 50 ? 'success' : 'default'
              }
            />
            <MetricCard
              title="Total ROI"
              value={formatPercent(roi?.roi || 0)}
              icon={TrendingUp}
              loading={roiLoading}
              variant={roi?.roi && roi.roi > 0 ? 'success' : roi?.roi && roi.roi < 0 ? 'danger' : 'default'}
            />
            <MetricCard
              title="Revenue"
              value={formatCurrency(roi?.totalRevenue || 0)}
              icon={DollarSign}
              loading={roiLoading}
            />
            <MetricCard
              title="Cost per Lead"
              value={formatCurrency(roi?.costPerLead || 0)}
              icon={Zap}
              loading={roiLoading}
            />
            <MetricCard
              title="AI Approvals"
              value={formatPercent(aiUsage?.approvalRate || 0)}
              icon={Bot}
              loading={aiLoading}
            />
          </div>

          {/* Funnel & Campaign Performance */}
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Target className="h-4 w-4" />
                    Marketing Funnel
                  </CardTitle>
                  {funnel?.bottleneckStage && (
                    <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      Bottleneck: {funnel.bottleneckStage}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <FunnelChart
                  stages={funnel?.funnel}
                  bottleneckStage={funnel?.bottleneckStage}
                  isLoading={funnelLoading}
                />
                {funnel && (
                  <div className="pt-3 mt-3 border-t flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Overall Conversion</span>
                    <span className="font-medium">{formatPercent(funnel.overallConversionRate)}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Campaign Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {campaignsLoading ? (
                  <div className="grid grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-16" />
                    ))}
                  </div>
                ) : campaigns ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Campaigns Sent</p>
                      <p className="text-xl font-bold">{campaigns.metrics?.campaigns_sent || 0}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Emails Delivered</p>
                      <p className="text-xl font-bold">{(campaigns.metrics?.emails_delivered || 0).toLocaleString()}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Open Rate</p>
                      <p className="text-xl font-bold">{formatPercent(campaigns.metrics?.open_rate || 0)}</p>
                      <Progress value={campaigns.metrics?.open_rate || 0} className="h-1 mt-1" />
                    </div>
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Click Rate</p>
                      <p className="text-xl font-bold">{formatPercent(campaigns.metrics?.click_rate || 0)}</p>
                      <Progress value={campaigns.metrics?.click_rate || 0} className="h-1 mt-1" />
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Mail className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No campaign data available</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* AI & Insights Performance */}
          <div className="grid lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Bot className="h-4 w-4" />
                  AI Usage
                </CardTitle>
              </CardHeader>
              <CardContent>
                {aiLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-8" />
                    ))}
                  </div>
                ) : aiUsage ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Classifications</span>
                      <span className="text-sm font-medium">{aiUsage.ai_classifications}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Responses Generated</span>
                      <span className="text-sm font-medium">{aiUsage.ai_responses_generated}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Responses Approved</span>
                      <span className="text-sm font-medium">{aiUsage.ai_responses_approved}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t">
                      <span className="text-xs font-medium">Approval Rate</span>
                      <span
                        className={cn(
                          'text-sm font-bold',
                          aiUsage.approvalRate >= 80
                            ? 'text-green-600'
                            : aiUsage.approvalRate < 50
                              ? 'text-red-600'
                              : ''
                        )}
                      >
                        {formatPercent(aiUsage.approvalRate)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">AI Cost</span>
                      <span className="text-sm font-medium">{formatCurrency(aiUsage.ai_cost)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No AI usage data</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  Insights Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {insightsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-8" />
                    ))}
                  </div>
                ) : insights ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Generated</span>
                      <span className="text-sm font-medium">{insights.insightsGenerated}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Actioned</span>
                      <span className="text-sm font-medium text-green-600">{insights.insightsActioned}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Dismissed</span>
                      <span className="text-sm font-medium text-gray-500">{insights.insightsDismissed}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t">
                      <span className="text-xs font-medium">Avg Confidence</span>
                      <span className="text-sm font-bold">{formatPercent(insights.avgConfidence * 100)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No insights data</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  ROI Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                {roiLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-8" />
                    ))}
                  </div>
                ) : roi ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Investment</span>
                      <span className="text-sm font-medium">{formatCurrency(roi.totalInvestment)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Revenue</span>
                      <span className="text-sm font-medium text-green-600">{formatCurrency(roi.totalRevenue)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t">
                      <span className="text-xs font-medium">Net ROI</span>
                      <span
                        className={cn(
                          'text-sm font-bold',
                          roi.roi > 0 ? 'text-green-600' : roi.roi < 0 ? 'text-red-600' : ''
                        )}
                      >
                        {formatPercent(roi.roi)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Cost per Lead</span>
                      <span className="text-sm font-medium">{formatCurrency(roi.costPerLead)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Cost per Conversion</span>
                      <span className="text-sm font-medium">{formatCurrency(roi.costPerConversion)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No ROI data</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="channels" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Channel ROI Analysis</CardTitle>
              <CardDescription className="text-xs">Performance metrics by marketing channel</CardDescription>
            </CardHeader>
            <CardContent>
              <ChannelROITable channels={channels} isLoading={channelsLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Sales Team Performance</CardTitle>
              <CardDescription className="text-xs">Individual performance metrics for your sales team</CardDescription>
            </CardHeader>
            <CardContent>
              <RepPerformanceTable reps={reps} isLoading={repsLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recommendations" className="mt-4">
          {recsLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-40" />
              ))}
            </div>
          ) : recommendations?.length ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendations.map((rec) => (
                <RecommendationCard key={rec.id} recommendation={rec} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Lightbulb className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No recommendations available</p>
              <p className="text-xs mt-1">Recommendations will appear based on your marketing performance</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
