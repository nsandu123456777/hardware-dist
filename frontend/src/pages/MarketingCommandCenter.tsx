/**
 * Marketing Command Center
 * Unified AI-powered marketing dashboard with real analytics
 */

import { useState, useMemo } from 'react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Sparkles,
  Palette,
  FileText,
  Bot,
  BarChart3,
  Mail,
  Zap,
  ArrowRight,
  TrendingUp,
  Users,
  DollarSign,
  Clock,
  Target,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { BrandHubPanel } from '@/components/brand-hub/BrandHubPanel'
import { CreativeStudioPanel } from '@/components/creative-studio/CreativeStudioPanel'
import { MarketingCommandCenter as AICommandCenter } from '@/components/ai-command-center'
import {
  useFunnelAnalysis,
  useROIMetrics,
  useROIByChannel,
  useCampaignMetrics,
  useInquiryMetrics,
  useInquiriesBySource,
  type DateRange,
} from '@/hooks/api/useMarketingAnalytics'
import { formatCurrency } from '@/utils/format'

type TabValue = 'overview' | 'brand-hub' | 'creative-studio' | 'ai-agent' | 'campaigns'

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

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ElementType
  trend?: number
  trendLabel?: string
  loading?: boolean
  variant?: 'default' | 'success' | 'warning' | 'danger'
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendLabel,
  loading,
  variant = 'default',
}: MetricCardProps) {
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
          <div className="flex items-center gap-2 mb-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-8 w-20 mb-1" />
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
          {(subtitle || trendLabel) && <span className="text-xs text-muted-foreground">{trendLabel || subtitle}</span>}
        </div>
      </CardContent>
    </Card>
  )
}

interface FunnelBarProps {
  stage: string
  label: string
  count: number
  conversionRate: number
  dropoff: number
  isBottleneck?: boolean
  maxCount: number
}

function FunnelBar({ label, count, conversionRate, dropoff, isBottleneck, maxCount }: FunnelBarProps) {
  const width = maxCount > 0 ? (count / maxCount) * 100 : 0

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className={cn('font-medium', isBottleneck && 'text-yellow-600')}>
          {label}
          {isBottleneck && <AlertTriangle className="inline h-3 w-3 ml-1" />}
        </span>
        <span className="text-muted-foreground">
          {count.toLocaleString()} ({conversionRate.toFixed(1)}%)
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
        {dropoff > 0 && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
            -{dropoff.toFixed(0)}% dropoff
          </span>
        )}
      </div>
    </div>
  )
}

export default function MarketingCommandCenter() {
  const [activeTab, setActiveTab] = useState<TabValue>('overview')
  const [dateRangeOption, setDateRangeOption] = useState<DateRangeOption>('30d')

  const dateRange = useMemo(() => getDateRange(dateRangeOption), [dateRangeOption])

  // Fetch analytics data
  const { data: funnel, isLoading: funnelLoading } = useFunnelAnalysis(dateRange)
  const { data: roi, isLoading: roiLoading } = useROIMetrics(dateRange)
  const { data: channels, isLoading: channelsLoading } = useROIByChannel(dateRange)
  const { data: campaigns, isLoading: campaignsLoading } = useCampaignMetrics(dateRange)
  const { data: inquiries, isLoading: inquiriesLoading } = useInquiryMetrics(dateRange)
  const { data: sources, isLoading: sourcesLoading } = useInquiriesBySource(dateRange)

  // Calculate max count for funnel visualization
  const maxFunnelCount = funnel?.stages?.[0]?.count || 1

  // Get top 5 channels sorted by leads
  const topChannels = useMemo(() => {
    if (!channels) return []
    return [...channels].sort((a, b) => b.leads - a.leads).slice(0, 5)
  }, [channels])

  // Get top 5 sources sorted by count
  const topSources = useMemo(() => {
    if (!sources) return []
    return [...sources].sort((a, b) => b.count - a.count).slice(0, 5)
  }, [sources])

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Marketing Command Center"
        description="AI-powered marketing analytics and tools"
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
            <Badge variant="outline" className="gap-1">
              <Sparkles className="h-3 w-3" />
              AI-Powered
            </Badge>
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabValue)} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview" className="gap-1.5">
            <BarChart3 className="h-3.5 w-3.5" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="brand-hub" className="gap-1.5">
            <Palette className="h-3.5 w-3.5" />
            Brand Hub
          </TabsTrigger>
          <TabsTrigger value="creative-studio" className="gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Creative Studio
          </TabsTrigger>
          <TabsTrigger value="ai-agent" className="gap-1.5">
            <Bot className="h-3.5 w-3.5" />
            AI Assistant
          </TabsTrigger>
          <TabsTrigger value="campaigns" className="gap-1.5">
            <Mail className="h-3.5 w-3.5" />
            Campaigns
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab - Real Analytics */}
        <TabsContent value="overview" className="space-y-6">
          {/* Key Metrics Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            <MetricCard
              title="Total Inquiries"
              value={inquiries?.total?.toLocaleString() || '0'}
              icon={Users}
              loading={inquiriesLoading}
              subtitle={`${inquiries?.pending || 0} pending`}
            />
            <MetricCard
              title="Conversion Rate"
              value={`${(inquiries?.conversionRate || 0).toFixed(1)}%`}
              icon={Target}
              loading={inquiriesLoading}
              variant={inquiries?.conversionRate && inquiries.conversionRate > 5 ? 'success' : 'default'}
            />
            <MetricCard
              title="ROI"
              value={`${(roi?.roiPercentage || 0).toFixed(0)}%`}
              icon={TrendingUp}
              loading={roiLoading}
              variant={
                roi?.roiPercentage && roi.roiPercentage > 0
                  ? 'success'
                  : roi?.roiPercentage && roi.roiPercentage < 0
                    ? 'danger'
                    : 'default'
              }
            />
            <MetricCard
              title="Revenue"
              value={formatCurrency(roi?.revenue?.totalDealValue || 0)}
              icon={DollarSign}
              loading={roiLoading}
              subtitle={`${roi?.dealCount || 0} deals`}
            />
            <MetricCard
              title="Avg Response Time"
              value={`${Math.round(inquiries?.avgResponseMinutes || 0)}m`}
              icon={Clock}
              loading={inquiriesLoading}
              variant={
                inquiries?.avgResponseMinutes && inquiries.avgResponseMinutes < 30
                  ? 'success'
                  : inquiries?.avgResponseMinutes && inquiries.avgResponseMinutes > 60
                    ? 'warning'
                    : 'default'
              }
            />
            <MetricCard
              title="Marketing Costs"
              value={formatCurrency(roi?.costs?.totalCosts || 0)}
              icon={Zap}
              loading={roiLoading}
              subtitle="This period"
            />
          </div>

          {/* Funnel & Channels Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Marketing Funnel */}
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
                      Bottleneck identified
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {funnelLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="space-y-1">
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-6 w-full" />
                      </div>
                    ))}
                  </div>
                ) : funnel?.stages ? (
                  <>
                    {funnel.stages.map((stage) => (
                      <FunnelBar
                        key={stage.stage}
                        stage={stage.stage}
                        label={stage.label}
                        count={stage.count}
                        conversionRate={stage.conversionRate}
                        dropoff={stage.dropoff}
                        isBottleneck={stage.stage === funnel.bottleneckStage}
                        maxCount={maxFunnelCount}
                      />
                    ))}
                    <div className="pt-2 flex items-center justify-between text-xs border-t">
                      <span className="text-muted-foreground">Overall Conversion</span>
                      <span className="font-medium">{funnel.overallConversionRate.toFixed(1)}%</span>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Target className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No funnel data available</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Channel Performance */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  Channel Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {channelsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : topChannels.length > 0 ? (
                  <div className="space-y-3">
                    {topChannels.map((channel) => (
                      <div
                        key={channel.channel}
                        className="flex items-center justify-between p-2 rounded hover:bg-muted/50"
                      >
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium capitalize">{channel.channel.replace(/_/g, ' ')}</span>
                            <span className="text-xs text-muted-foreground">{channel.leads} leads</span>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span>{channel.deals} deals</span>
                            <span>{formatCurrency(channel.revenue)}</span>
                            <span
                              className={cn(
                                'font-medium',
                                channel.roiPercentage > 0 ? 'text-green-600' : 'text-red-600'
                              )}
                            >
                              {channel.roiPercentage > 0 ? '+' : ''}
                              {channel.roiPercentage.toFixed(0)}% ROI
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No channel data available</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Campaign & Lead Sources Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Campaign Performance */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Campaign Performance
                  </CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/campaigns">
                      View All
                      <ArrowRight className="h-3 w-3 ml-1" />
                    </Link>
                  </Button>
                </div>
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
                      <p className="text-xl font-bold">{campaigns.campaigns}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Emails Sent</p>
                      <p className="text-xl font-bold">{campaigns.sent.toLocaleString()}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Open Rate</p>
                      <p className="text-xl font-bold">{campaigns.openRate.toFixed(1)}%</p>
                      <Progress value={campaigns.openRate} className="h-1 mt-1" />
                    </div>
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Click Rate</p>
                      <p className="text-xl font-bold">{campaigns.clickRate.toFixed(1)}%</p>
                      <Progress value={campaigns.clickRate} className="h-1 mt-1" />
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Mail className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No campaign data available</p>
                    <Button variant="outline" size="sm" className="mt-2" asChild>
                      <Link to="/campaigns/new">Create Campaign</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Lead Sources */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Lead Sources
                </CardTitle>
              </CardHeader>
              <CardContent>
                {sourcesLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : topSources.length > 0 ? (
                  <div className="space-y-2">
                    {topSources.map((source, index) => {
                      const maxCount = topSources[0]?.count || 1
                      const width = (source.count / maxCount) * 100
                      return (
                        <div key={source.source} className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-4">{index + 1}</span>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium capitalize">{source.source.replace(/_/g, ' ')}</span>
                              <span className="text-xs text-muted-foreground">{source.count} leads</span>
                            </div>
                            <div className="h-2 bg-muted rounded overflow-hidden">
                              <div className="h-full bg-primary rounded" style={{ width: `${width}%` }} />
                            </div>
                            <div className="flex items-center justify-between mt-0.5">
                              <span className="text-[10px] text-muted-foreground">
                                {source.conversionRate.toFixed(1)}% conversion
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {Math.round(source.avgResponseMinutes)}m avg response
                              </span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No lead source data available</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Marketing Hub & Cost Breakdown */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Marketing Hub Navigation */}
            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle>Marketing Hub</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <Link
                    to="/agents"
                    className="p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 text-purple-600 bg-purple-100">
                      <Bot className="h-4 w-4" />
                    </div>
                    <h3 className="font-medium text-xs">AI Agents</h3>
                    <p className="text-[10px] text-muted-foreground">Run AI agents</p>
                  </Link>
                  <Link
                    to="/marketing/insights"
                    className="p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 text-yellow-600 bg-yellow-100">
                      <Zap className="h-4 w-4" />
                    </div>
                    <h3 className="font-medium text-xs">Insights</h3>
                    <p className="text-[10px] text-muted-foreground">AI recommendations</p>
                  </Link>
                  <Link
                    to="/marketing/promotions"
                    className="p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 text-green-600 bg-green-100">
                      <Target className="h-4 w-4" />
                    </div>
                    <h3 className="font-medium text-xs">Promotions</h3>
                    <p className="text-[10px] text-muted-foreground">Manage offers</p>
                  </Link>
                  <Link
                    to="/marketing/inquiries"
                    className="p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 text-blue-600 bg-blue-100">
                      <Users className="h-4 w-4" />
                    </div>
                    <h3 className="font-medium text-xs">Inquiry Queue</h3>
                    <p className="text-[10px] text-muted-foreground">Lead management</p>
                  </Link>
                  <Link
                    to="/marketing/analytics"
                    className="p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 text-indigo-600 bg-indigo-100">
                      <BarChart3 className="h-4 w-4" />
                    </div>
                    <h3 className="font-medium text-xs">Analytics</h3>
                    <p className="text-[10px] text-muted-foreground">Detailed metrics</p>
                  </Link>
                  <Link
                    to="/marketing/reports"
                    className="p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 text-orange-600 bg-orange-100">
                      <FileText className="h-4 w-4" />
                    </div>
                    <h3 className="font-medium text-xs">Reports</h3>
                    <p className="text-[10px] text-muted-foreground">Generate reports</p>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Cost Breakdown */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Cost Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                {roiLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-8 w-full" />
                    ))}
                  </div>
                ) : roi?.costs ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">AI Costs</span>
                      <span className="text-sm font-medium">{formatCurrency(roi.costs.aiCosts)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Email Costs</span>
                      <span className="text-sm font-medium">{formatCurrency(roi.costs.emailCosts)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Campaign Costs</span>
                      <span className="text-sm font-medium">{formatCurrency(roi.costs.campaignCosts)}</span>
                    </div>
                    <div className="pt-2 border-t flex items-center justify-between">
                      <span className="text-xs font-medium">Total</span>
                      <span className="text-sm font-bold">{formatCurrency(roi.costs.totalCosts)}</span>
                    </div>
                    <div className="pt-2 border-t">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-muted-foreground">Cost per Lead</span>
                        <span className="text-sm font-medium">{formatCurrency(roi.costPerLead)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Cost per Deal</span>
                        <span className="text-sm font-medium">{formatCurrency(roi.costPerDeal)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">No cost data available</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Brand Hub Tab */}
        <TabsContent value="brand-hub">
          <BrandHubPanel />
        </TabsContent>

        {/* Creative Studio Tab */}
        <TabsContent value="creative-studio">
          <CreativeStudioPanel />
        </TabsContent>

        {/* AI Agent Tab */}
        <TabsContent value="ai-agent" className="h-[calc(100vh-220px)]">
          <AICommandCenter className="h-full rounded-lg border" />
        </TabsContent>

        {/* Campaigns Tab */}
        <TabsContent value="campaigns">
          <div className="text-center py-12">
            <Mail className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-semibold mb-2">Campaign Management</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Create and manage your email marketing campaigns with AI-powered optimization.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button asChild>
                <Link to="/campaigns/new">
                  <Mail className="h-4 w-4 mr-2" />
                  Create Campaign
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/campaigns">View All Campaigns</Link>
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
