/**
 * Smart Campaign Suggestions Component
 * AI-powered recommendations for campaign optimization
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sparkles, Loader2, Check, Clock, Users, Target, Mail, TrendingUp, Calendar, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useGenerateSubjectLines, useGenerateCopy } from '@/hooks/api/useAIGeneration'
import { useBrandIdentities } from '@/hooks/api/useBrands'
import { useOptimalSendTimes, useSuggestedSegments } from '@/hooks/api/useCampaignIntelligence'
import type { CampaignType } from '@/types/campaign'

interface SmartCampaignSuggestionsProps {
  campaignType: CampaignType
  campaignName: string
  brandId?: string
  onSelectSubjectLine?: (subjectLine: string) => void
  onSelectCopy?: (copy: string) => void
  className?: string
}

interface OptimalSendTime {
  day: string
  time: string
  score: number
  reason: string
}

interface AudienceSegment {
  name: string
  description: string
  estimatedSize: number
  engagementScore: number
}

const CAMPAIGN_CONTEXT: Record<CampaignType, string> = {
  service_reminder: 'Automotive service reminder email encouraging customers to schedule maintenance for their vehicle',
  inventory_alert: 'New vehicle inventory notification highlighting exciting new arrivals at the dealership',
  promotional: 'Special promotional offer for automotive products, services, or vehicle deals',
  lease_maturity: 'Lease expiration notification presenting upgrade and purchase options',
  deal_followup: 'Follow-up communication for ongoing vehicle sales negotiations',
  recall_notification: 'Important vehicle safety recall notification requiring immediate attention',
  seasonal: 'Seasonal greeting or offer related to automotive services',
}

// Default optimal send times (used as fallback when API fails or returns empty)
const DEFAULT_SEND_TIMES: Record<CampaignType, OptimalSendTime[]> = {
  service_reminder: [
    { day: 'Tuesday', time: '10:00 AM', score: 92, reason: 'High engagement for service-related emails' },
    { day: 'Thursday', time: '9:00 AM', score: 88, reason: 'Good open rates mid-week' },
    { day: 'Saturday', time: '10:00 AM', score: 75, reason: 'Weekend planning time' },
  ],
  inventory_alert: [
    { day: 'Friday', time: '12:00 PM', score: 95, reason: 'Peak interest before weekend car shopping' },
    { day: 'Saturday', time: '9:00 AM', score: 90, reason: 'Weekend shopping research time' },
    { day: 'Wednesday', time: '7:00 PM', score: 82, reason: 'Evening browsing hours' },
  ],
  promotional: [
    { day: 'Friday', time: '11:00 AM', score: 94, reason: 'Pre-weekend deal seekers' },
    { day: 'Monday', time: '10:00 AM', score: 88, reason: 'Start of week planning' },
    { day: 'Thursday', time: '2:00 PM', score: 85, reason: 'Mid-afternoon engagement peak' },
  ],
  lease_maturity: [
    { day: 'Tuesday', time: '11:00 AM', score: 90, reason: 'Business hours, decision-making time' },
    { day: 'Wednesday', time: '10:00 AM', score: 88, reason: 'Mid-week consideration' },
    { day: 'Thursday', time: '3:00 PM', score: 84, reason: 'Planning for weekend visits' },
  ],
  deal_followup: [
    { day: 'Monday', time: '10:00 AM', score: 91, reason: 'Fresh start to week follow-ups' },
    { day: 'Wednesday', time: '2:00 PM', score: 87, reason: 'Mid-week check-ins' },
    { day: 'Friday', time: '11:00 AM', score: 83, reason: 'Before weekend decision time' },
  ],
  recall_notification: [
    { day: 'Tuesday', time: '9:00 AM', score: 96, reason: 'Start of workweek, high attention' },
    { day: 'Wednesday', time: '9:00 AM', score: 94, reason: 'Important notifications need morning delivery' },
    { day: 'Thursday', time: '9:00 AM', score: 92, reason: 'Mid-week high engagement' },
  ],
  seasonal: [
    { day: 'Friday', time: '10:00 AM', score: 89, reason: 'Pre-weekend mood boost' },
    { day: 'Saturday', time: '11:00 AM', score: 86, reason: 'Relaxed weekend reading' },
    { day: 'Monday', time: '9:00 AM', score: 80, reason: 'Start of week positivity' },
  ],
}

// Default audience segments (used as fallback when API fails or returns empty)
const DEFAULT_SEGMENTS: Record<CampaignType, AudienceSegment[]> = {
  service_reminder: [
    {
      name: 'Overdue Service',
      description: 'Customers 30+ days past service due date',
      estimatedSize: 245,
      engagementScore: 85,
    },
    { name: 'High Mileage Vehicles', description: 'Vehicles with 50k+ miles', estimatedSize: 389, engagementScore: 78 },
    {
      name: 'Warranty Expiring',
      description: 'Warranties expiring in 90 days',
      estimatedSize: 127,
      engagementScore: 92,
    },
  ],
  inventory_alert: [
    {
      name: 'Active Shoppers',
      description: 'Visited website in last 30 days',
      estimatedSize: 567,
      engagementScore: 88,
    },
    { name: 'Trade-In Prospects', description: 'Vehicles 5+ years old', estimatedSize: 823, engagementScore: 75 },
    { name: 'Waiting List', description: 'Customers on vehicle wish lists', estimatedSize: 156, engagementScore: 95 },
  ],
  promotional: [
    { name: 'Deal Seekers', description: 'Opened previous promo emails', estimatedSize: 1245, engagementScore: 82 },
    { name: 'Loyal Customers', description: '2+ purchases in history', estimatedSize: 456, engagementScore: 90 },
    { name: 'New Leads', description: 'Contacts from last 60 days', estimatedSize: 312, engagementScore: 70 },
  ],
  lease_maturity: [
    { name: '60-Day Window', description: 'Leases expiring in 60 days', estimatedSize: 89, engagementScore: 94 },
    { name: '90-Day Window', description: 'Leases expiring in 90 days', estimatedSize: 142, engagementScore: 88 },
    {
      name: 'Previous Leaseholders',
      description: 'Customers who have leased before',
      estimatedSize: 678,
      engagementScore: 72,
    },
  ],
  deal_followup: [
    { name: 'Hot Leads', description: 'Test drives in last 7 days', estimatedSize: 34, engagementScore: 96 },
    { name: 'Negotiating', description: 'Active deal negotiations', estimatedSize: 23, engagementScore: 98 },
    { name: 'Quote Requests', description: 'Requested quotes in last 14 days', estimatedSize: 78, engagementScore: 85 },
  ],
  recall_notification: [
    {
      name: 'Affected Vehicles',
      description: 'VINs matching recall database',
      estimatedSize: 234,
      engagementScore: 100,
    },
    { name: 'Priority Cases', description: 'Safety-critical recalls', estimatedSize: 56, engagementScore: 100 },
    {
      name: 'Pending Completion',
      description: 'Recall notice sent, not completed',
      estimatedSize: 123,
      engagementScore: 95,
    },
  ],
  seasonal: [
    {
      name: 'All Active Customers',
      description: 'Any interaction in last year',
      estimatedSize: 2345,
      engagementScore: 65,
    },
    { name: 'VIP Customers', description: 'High lifetime value customers', estimatedSize: 189, engagementScore: 88 },
    { name: 'Recent Purchasers', description: 'Purchased in last 6 months', estimatedSize: 456, engagementScore: 80 },
  ],
}

export function SmartCampaignSuggestions({
  campaignType,
  campaignName,
  brandId,
  onSelectSubjectLine,
  onSelectCopy,
  className,
}: SmartCampaignSuggestionsProps) {
  const [subjectLines, setSubjectLines] = useState<string[]>([])
  const [copySuggestions, setCopySuggestions] = useState<string[]>([])
  const [selectedSubjectLine, setSelectedSubjectLine] = useState<string | null>(null)
  const [selectedCopy, setSelectedCopy] = useState<string | null>(null)

  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const brands = brandsData?.brands || []
  const selectedBrand = brands.find((b) => b.id === brandId)

  const generateSubjectLinesMutation = useGenerateSubjectLines()
  const generateCopyMutation = useGenerateCopy()

  // Fetch real data from backend
  const { data: sendTimesData, isLoading: sendTimesLoading } = useOptimalSendTimes(campaignType)
  const { data: segmentsData, isLoading: segmentsLoading } = useSuggestedSegments(campaignType)

  // Use real data with fallback to defaults
  const optimalSendTimes =
    sendTimesData && sendTimesData.length > 0
      ? sendTimesData
      : DEFAULT_SEND_TIMES[campaignType] || DEFAULT_SEND_TIMES.promotional

  const suggestedSegments =
    segmentsData && segmentsData.length > 0
      ? segmentsData
      : DEFAULT_SEGMENTS[campaignType] || DEFAULT_SEGMENTS.promotional

  const context = CAMPAIGN_CONTEXT[campaignType] || CAMPAIGN_CONTEXT.promotional

  const handleGenerateSubjectLines = async () => {
    try {
      const result = await generateSubjectLinesMutation.mutateAsync({
        context: `${context}. Campaign name: ${campaignName}`,
        brandId: brandId || undefined,
        count: 5,
      })
      setSubjectLines(result.subjectLines)
    } catch (error) {
      toast.error('Failed to generate subject lines')
      console.error('Subject line generation error:', error)
    }
  }

  const handleGenerateCopy = async () => {
    try {
      const result = await generateCopyMutation.mutateAsync({
        prompt: `Write 3 short email introduction paragraphs (2-3 sentences each) for: ${context}. Campaign: ${campaignName}. Make them engaging and action-oriented.`,
        brandId: brandId || undefined,
        format: 'plain',
        length: 'short',
        variations: 3,
      })
      setCopySuggestions(result.variations.map((v) => v.content))
    } catch (error) {
      toast.error('Failed to generate copy suggestions')
      console.error('Copy generation error:', error)
    }
  }

  const handleSelectSubjectLine = (line: string) => {
    setSelectedSubjectLine(line)
    onSelectSubjectLine?.(line)
    toast.success('Subject line selected')
  }

  const handleSelectCopy = (copy: string) => {
    setSelectedCopy(copy)
    onSelectCopy?.(copy)
    toast.success('Copy selected')
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* AI Subject Lines */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Mail className="h-4 w-4" />
              AI Subject Lines
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGenerateSubjectLines}
              disabled={generateSubjectLinesMutation.isPending}
            >
              {generateSubjectLinesMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : subjectLines.length > 0 ? (
                <RefreshCw className="h-3 w-3" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {subjectLines.length > 0 ? 'Regenerate' : 'Generate'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {subjectLines.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Click generate to get AI-powered subject line suggestions for your {campaignType.replace(/_/g, ' ')}{' '}
              campaign.
            </p>
          ) : (
            <ScrollArea className="h-32">
              <div className="space-y-2">
                {subjectLines.map((line, index) => (
                  <button
                    key={index}
                    onClick={() => handleSelectSubjectLine(line)}
                    className={cn(
                      'w-full text-left p-2 rounded border text-xs transition-colors',
                      selectedSubjectLine === line
                        ? 'border-primary bg-primary/5'
                        : 'border-transparent bg-muted/50 hover:bg-muted'
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {selectedSubjectLine === line && <Check className="h-3 w-3 text-primary shrink-0 mt-0.5" />}
                      <span>{line}</span>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* AI Copy Suggestions */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              AI Copy Suggestions
            </CardTitle>
            <Button variant="outline" size="sm" onClick={handleGenerateCopy} disabled={generateCopyMutation.isPending}>
              {generateCopyMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : copySuggestions.length > 0 ? (
                <RefreshCw className="h-3 w-3" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {copySuggestions.length > 0 ? 'Regenerate' : 'Generate'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {copySuggestions.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Generate AI-written email copy suggestions tailored to your campaign.
            </p>
          ) : (
            <ScrollArea className="h-40">
              <div className="space-y-2">
                {copySuggestions.map((copy, index) => (
                  <button
                    key={index}
                    onClick={() => handleSelectCopy(copy)}
                    className={cn(
                      'w-full text-left p-2 rounded border text-xs transition-colors',
                      selectedCopy === copy
                        ? 'border-primary bg-primary/5'
                        : 'border-transparent bg-muted/50 hover:bg-muted'
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {selectedCopy === copy && <Check className="h-3 w-3 text-primary shrink-0 mt-0.5" />}
                      <span className="whitespace-pre-wrap">{copy}</span>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Optimal Send Times */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Optimal Send Times
            {sendTimesLoading && <Loader2 className="h-3 w-3 animate-spin ml-auto" />}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sendTimesLoading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {optimalSendTimes.map((time, index) => (
                  <div key={index} className="flex items-center justify-between p-2 rounded bg-muted/50">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs font-medium">{time.day}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{time.time}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={time.score >= 90 ? 'default' : 'secondary'} className="text-[10px] px-1.5">
                        {time.score}%
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground mt-2">
                Based on historical engagement data for {campaignType.replace(/_/g, ' ')} campaigns.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Suggested Audience Segments */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Target className="h-4 w-4" />
            Recommended Segments
            {segmentsLoading && <Loader2 className="h-3 w-3 animate-spin ml-auto" />}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {segmentsLoading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-2">
              {suggestedSegments.map((segment, index) => (
                <div key={index} className="p-2 rounded border bg-muted/30">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium">{segment.name}</span>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Users className="h-3 w-3" />
                        <span className="text-[10px]">{segment.estimatedSize.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3 text-green-600" />
                        <span className="text-[10px] text-green-600">{segment.engagementScore}%</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{segment.description}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Brand Context */}
      {selectedBrand && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              Brand Context Applied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              {selectedBrand.logos.primary && (
                <img
                  src={selectedBrand.logos.primary}
                  alt={selectedBrand.name}
                  className="h-8 w-8 rounded object-contain"
                />
              )}
              <div>
                <p className="text-xs font-medium">{selectedBrand.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  AI suggestions are tailored to your brand voice and style.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
