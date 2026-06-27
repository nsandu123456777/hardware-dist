import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Pause,
  Play,
  Loader2,
  Mail,
  MailCheck,
  MailOpen,
  MousePointerClick,
  MailX,
  AlertTriangle,
  Send,
  Clock,
  FlaskConical,
  Pencil,
  Heart,
  MessageCircle,
  Share2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'
import { SiFacebook, SiInstagram } from 'react-icons/si'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  useCampaign,
  useCampaignStats,
  useCampaignProgress,
  usePauseCampaign,
  useResumeCampaign,
  type CampaignStatus,
} from '@/hooks/api/useCampaigns'
import { useABTests, useABTestResults } from '@/hooks/api/useABTests'
import { useSocialPosts, useSyncComments } from '@/hooks/api/useSocialMedia'
import { ABTestBuilder } from '@/components/ab-testing/ABTestBuilder'
import { ABTestResults } from '@/components/ab-testing/ABTestResults'
import { ABTestLiveChart } from '@/components/ab-testing/ABTestLiveChart'
import { formatDate } from '@/utils/format'

const STATUS_CONFIG: Record<
  CampaignStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  draft: { label: 'Draft', variant: 'secondary' },
  scheduled: { label: 'Scheduled', variant: 'outline' },
  sending: { label: 'Sending', variant: 'default' },
  completed: { label: 'Completed', variant: 'default' },
  paused: { label: 'Paused', variant: 'secondary' },
  failed: { label: 'Failed', variant: 'destructive' },
}

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showABTestBuilder, setShowABTestBuilder] = useState(false)

  // API queries
  const { data: campaign, isLoading: loadingCampaign, refetch: refetchCampaign } = useCampaign(id || '')
  const { data: stats } = useCampaignStats(id || '')
  // Progress hook auto-polls every 2 seconds while campaign is sending
  const { data: progressData } = useCampaignProgress(id || '', campaign?.status)
  // A/B tests for this campaign
  const { data: abTestsData } = useABTests({ campaignId: id })
  const abTests = abTestsData?.tests || []

  // Get the active/running A/B test (if any)
  const activeABTest = abTests.find((t) => t.status === 'running')

  // Get live results for active test
  const { data: liveTestResults } = useABTestResults(activeABTest?.id || '')

  // Determine channel types
  const channels = (campaign?.channels as string[]) || ['email']
  const hasEmailChannel = channels.includes('email')
  const hasSocialChannels = channels.includes('facebook') || channels.includes('instagram')

  // Get social posts for this campaign (if social channels)
  const { data: socialPostsData } = useSocialPosts(
    { mainCampaignId: id }
    // Note: The hook doesn't have enabled option, so we query anyway but it will be empty for email-only
  )
  const socialPosts = socialPostsData?.data || []

  const pauseCampaign = usePauseCampaign()
  const resumeCampaign = useResumeCampaign()
  const syncComments = useSyncComments()
  const [syncingPostId, setSyncingPostId] = useState<string | null>(null)

  const handleSyncComments = async (postId: string) => {
    setSyncingPostId(postId)
    try {
      const result = await syncComments.mutateAsync(postId)
      toast.success(`Synced ${result.newComments} new comments`)
    } catch (_error) {
      toast.error('Failed to sync comments')
    } finally {
      setSyncingPostId(null)
    }
  }

  const handlePause = async () => {
    if (!id) return
    try {
      await pauseCampaign.mutateAsync(id)
      toast.success('Campaign paused')
    } catch (error) {
      toast.error('Failed to pause campaign')
      console.error('Pause error:', error)
    }
  }

  const handleResume = async () => {
    if (!id) return
    try {
      await resumeCampaign.mutateAsync(id)
      toast.success('Campaign resumed')
    } catch (error) {
      toast.error('Failed to resume campaign')
      console.error('Resume error:', error)
    }
  }

  if (loadingCampaign) {
    return (
      <PageContainer className="space-y-6">
        <PageTitle title="Campaign Details" description="Loading campaign..." />
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </PageContainer>
    )
  }

  if (!campaign) {
    return (
      <PageContainer className="space-y-6">
        <PageTitle title="Campaign Not Found" description="The requested campaign could not be found" />
        <div className="text-center py-12">
          <p className="text-muted-foreground">Campaign not found</p>
          <Button variant="outline" onClick={() => navigate('/campaigns')} className="mt-4">
            Back to Campaigns
          </Button>
        </div>
      </PageContainer>
    )
  }

  const statusConfig = STATUS_CONFIG[campaign.status as CampaignStatus]

  // Use real-time progress data if available, otherwise fall back to campaign data
  const sentCount = progressData?.sentCount ?? campaign.sentCount
  const totalRecipients = progressData?.totalRecipients ?? campaign.totalRecipients
  const progress = totalRecipients > 0 ? Math.round((sentCount / totalRecipients) * 100) : 0

  const openRate = stats?.openRate || 0
  const clickRate = stats?.clickRate || 0
  const bounceRate = stats?.bounceRate || 0

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title={campaign.name}
        description="Campaign details and performance metrics"
        actions={
          <div className="flex items-center gap-2">
            {/* Edit button for draft/scheduled campaigns */}
            {(campaign.status === 'draft' || campaign.status === 'scheduled') && (
              <Button variant="outline" onClick={() => navigate(`/campaigns/${id}/edit`)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            )}
            {/* A/B Test button for draft campaigns */}
            {campaign.status === 'draft' && (
              <Button variant="outline" onClick={() => setShowABTestBuilder(true)}>
                <FlaskConical className="h-3.5 w-3.5" />
                A/B Test
              </Button>
            )}
            {campaign.status === 'sending' && (
              <Button variant="outline" onClick={handlePause} disabled={pauseCampaign.isPending}>
                {pauseCampaign.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Pause className="h-3.5 w-3.5" />
                )}
                Pause
              </Button>
            )}
            {campaign.status === 'paused' && (
              <Button variant="outline" onClick={handleResume} disabled={resumeCampaign.isPending}>
                {resumeCampaign.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Resume
              </Button>
            )}
          </div>
        }
      />
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
              {campaign.scheduledFor && campaign.status === 'scheduled' && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  Scheduled for {formatDate(campaign.scheduledFor)}
                </div>
              )}
            </div>
            {campaign.description && <p className="text-sm text-muted-foreground">{campaign.description}</p>}
            {campaign.template && (
              <div className="mt-2 text-sm">
                <span className="text-muted-foreground">Template:</span>{' '}
                <span className="font-medium">{campaign.template.name}</span>
              </div>
            )}
          </div>
          <Button variant="outline" onClick={() => navigate('/campaigns')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </div>

        {/* Progress (for sending campaigns) */}
        {campaign.status === 'sending' && (
          <Card>
            <CardHeader>
              <CardTitle>Sending Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Email progress */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {sentCount.toLocaleString()} of {totalRecipients.toLocaleString()} emails sent
                    </span>
                    <span className="font-medium">{progress}%</span>
                  </div>
                  <Progress value={progress} />
                </div>
                {/* Batch progress (if available) */}
                {progressData && progressData.totalBatches > 0 && (
                  <div className="text-xs text-muted-foreground">
                    {progressData.completedBatches} of {progressData.totalBatches} batches completed
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Live A/B Test Results (for sending campaigns with active test) */}
        {campaign.status === 'sending' && activeABTest && liveTestResults && (
          <ABTestLiveChart results={liveTestResults} />
        )}

        {/* Email Stats Cards - only show if email channel */}
        {hasEmailChannel && (
          <>
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Mail className="h-4 w-4" />
              Email Performance
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Total Recipients</CardTitle>
                  <Mail className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.totalRecipients.toLocaleString()}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Sent</CardTitle>
                  <Send className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.sentCount.toLocaleString()}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Delivered</CardTitle>
                  <MailCheck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.deliveredCount.toLocaleString()}</div>
                  {campaign.sentCount > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {Math.round((campaign.deliveredCount / campaign.sentCount) * 100)}% delivery rate
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Opened</CardTitle>
                  <MailOpen className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.openedCount.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground">{openRate.toFixed(1)}% open rate</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Clicked</CardTitle>
                  <MousePointerClick className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.clickedCount.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground">{clickRate.toFixed(1)}% click rate</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Bounced</CardTitle>
                  <MailX className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.bouncedCount.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground">{bounceRate.toFixed(1)}% bounce rate</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Complained</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.complainedCount.toLocaleString()}</div>
                  {campaign.deliveredCount > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {((campaign.complainedCount / campaign.deliveredCount) * 100).toFixed(2)}% rate
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium">Failed</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{campaign.failedCount.toLocaleString()}</div>
                </CardContent>
              </Card>
            </div>
          </>
        )}

        {/* Social Stats - only show if social channels */}
        {hasSocialChannels && (
          <>
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              {channels.includes('facebook') && <SiFacebook className="h-4 w-4 text-[#1877F2]" />}
              {channels.includes('instagram') && <SiInstagram className="h-4 w-4 text-[#E4405F]" />}
              Social Performance
            </div>
            {socialPosts.length > 0 ? (
              <div className="space-y-4">
                {socialPosts.map((post) => {
                  const PlatformIcon = post.platform === 'facebook' ? SiFacebook : SiInstagram
                  const platformColor = post.platform === 'facebook' ? 'text-[#1877F2]' : 'text-[#E4405F]'
                  return (
                    <Card key={post.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <PlatformIcon className={`h-4 w-4 ${platformColor}`} />
                            <CardTitle className="text-sm capitalize">{post.platform} Post</CardTitle>
                            <Badge variant={post.status === 'published' ? 'default' : 'secondary'}>{post.status}</Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            {post.status === 'published' && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleSyncComments(post.id)}
                                disabled={syncingPostId === post.id}
                              >
                                {syncingPostId === post.id ? (
                                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-3.5 w-3.5 mr-1" />
                                )}
                                Sync Comments
                              </Button>
                            )}
                            {post.platformPermalink && (
                              <Button variant="ghost" size="sm" asChild>
                                <a href={post.platformPermalink} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3.5 w-3.5 mr-1" />
                                  View Post
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {/* Post content preview */}
                        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{post.content}</p>

                        {/* Engagement metrics */}
                        <div className="grid grid-cols-3 gap-4">
                          <div className="flex items-center gap-2">
                            <Heart className="h-4 w-4 text-red-500" />
                            <div>
                              <div className="text-lg font-bold">{post.likesCount.toLocaleString()}</div>
                              <div className="text-xs text-muted-foreground">Likes</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <MessageCircle className="h-4 w-4 text-blue-500" />
                            <div>
                              <div className="text-lg font-bold">{post.commentsCount.toLocaleString()}</div>
                              <div className="text-xs text-muted-foreground">Comments</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Share2 className="h-4 w-4 text-green-500" />
                            <div>
                              <div className="text-lg font-bold">{post.sharesCount.toLocaleString()}</div>
                              <div className="text-xs text-muted-foreground">Shares</div>
                            </div>
                          </div>
                        </div>

                        {post.publishedAt && (
                          <p className="text-xs text-muted-foreground mt-3">Published {formatDate(post.publishedAt)}</p>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  <p className="text-sm">No social posts found for this campaign.</p>
                  <p className="text-xs mt-1">Social posts will appear here once published.</p>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* Campaign Details */}
        <Card>
          <CardHeader>
            <CardTitle>Campaign Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="text-xs text-muted-foreground">Type</div>
                <div className="font-medium capitalize">{campaign.type.replace(/_/g, ' ')}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Created</div>
                <div className="font-medium">{formatDate(campaign.createdAt)}</div>
              </div>
              {campaign.completedAt && (
                <div>
                  <div className="text-xs text-muted-foreground">Completed</div>
                  <div className="font-medium">{formatDate(campaign.completedAt)}</div>
                </div>
              )}
              {campaign.scheduledFor && (
                <div>
                  <div className="text-xs text-muted-foreground">Scheduled For</div>
                  <div className="font-medium">{formatDate(campaign.scheduledFor)}</div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Template Preview */}
        {campaign.template && (
          <Card>
            <CardHeader>
              <CardTitle>Email Template</CardTitle>
              <CardDescription>{campaign.template.subject}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border bg-muted/50 p-4">
                <div className="prose prose-sm max-w-none">
                  <div dangerouslySetInnerHTML={{ __html: campaign.template.html }} />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* A/B Tests Section */}
        {abTests.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4" />
                  <CardTitle>A/B Tests</CardTitle>
                </div>
                {campaign.status === 'draft' && (
                  <Button variant="outline" size="sm" onClick={() => setShowABTestBuilder(true)}>
                    <FlaskConical className="h-3.5 w-3.5" />
                    Add Test
                  </Button>
                )}
              </div>
              <CardDescription>
                {abTests.length} test{abTests.length !== 1 ? 's' : ''} configured for this campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {abTests.map((test) => (
                <ABTestResults key={test.id} test={test} />
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* A/B Test Builder Modal */}
      <ABTestBuilder
        campaignId={id || ''}
        campaignName={campaign.name}
        brandId={campaign.template?.brandId || undefined}
        open={showABTestBuilder}
        onOpenChange={setShowABTestBuilder}
        onSuccess={() => {
          refetchCampaign()
        }}
      />
    </PageContainer>
  )
}
