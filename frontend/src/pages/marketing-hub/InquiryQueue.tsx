/**
 * Inquiry Queue Page
 * Manage and respond to customer inquiries from multiple channels
 */

import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Inbox,
  Search,
  Filter,
  MoreHorizontal,
  Mail,
  Phone,
  MessageSquare,
  Globe,
  Send,
  UserPlus,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  ArrowRight,
  RefreshCw,
  Loader2,
  Car,
  User,
  ThumbsUp,
  ThumbsDown,
  Zap,
  Bot,
  Sparkles,
  Reply,
  EyeOff,
  Ban,
} from 'lucide-react'
import { SiFacebook, SiInstagram } from 'react-icons/si'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import {
  useInquiries,
  useInquiryStats,
  useProcessInquiry,
  useRespondToInquiry,
  useConvertInquiry,
  useCloseInquiry,
  useMarkInquiryAsSpam,
  useInquiryApprovals,
  useApprovalStats,
  useApproveResponse,
  useRejectResponse,
} from '@/hooks/api/useMarketingHub'
import {
  useSocialComments,
  useSocialCommentStats,
  useSocialPosts,
  useSyncComments,
  useReplyToComment,
  useIgnoreComment,
  useMarkCommentAsSpam as useMarkSocialCommentAsSpam,
  type SocialComment,
  type SocialCommentStatus,
} from '@/hooks/api/useSocialMedia'
import type {
  Inquiry,
  InquiryStatus,
  InquirySource,
  InquiryIntent,
  Urgency,
  Sentiment,
  ApprovalItem,
} from '@/types/marketing-hub'

const sourceIcons: Record<InquirySource, React.ElementType> = {
  website_form: Globe,
  facebook_leads: SiFacebook,
  autotrader: Car,
  cars_coza: Car,
  email: Mail,
  whatsapp: MessageSquare,
  phone: Phone,
  walk_in: User,
  referral: UserPlus,
  other: Inbox,
}

const sourceLabels: Record<InquirySource, string> = {
  website_form: 'Website',
  facebook_leads: 'Facebook',
  autotrader: 'AutoTrader',
  cars_coza: 'Cars.co.za',
  email: 'Email',
  whatsapp: 'WhatsApp',
  phone: 'Phone',
  walk_in: 'Walk-in',
  referral: 'Referral',
  other: 'Other',
}

const intentLabels: Record<InquiryIntent, string> = {
  purchase_inquiry: 'Purchase',
  trade_in_inquiry: 'Trade-In',
  finance_inquiry: 'Finance',
  test_drive_request: 'Test Drive',
  price_inquiry: 'Price Check',
  availability_inquiry: 'Availability',
  service_inquiry: 'Service',
  parts_inquiry: 'Parts',
  complaint: 'Complaint',
  general_inquiry: 'General',
}

const statusColors: Record<InquiryStatus, string> = {
  new: 'text-blue-600 bg-blue-100',
  classifying: 'text-purple-600 bg-purple-100',
  classified: 'text-indigo-600 bg-indigo-100',
  routing: 'text-yellow-600 bg-yellow-100',
  assigned: 'text-orange-600 bg-orange-100',
  in_progress: 'text-cyan-600 bg-cyan-100',
  responded: 'text-green-600 bg-green-100',
  converted: 'text-emerald-600 bg-emerald-100',
  closed: 'text-gray-600 bg-gray-100',
  spam: 'text-red-600 bg-red-100',
}

const urgencyColors: Record<Urgency, string> = {
  low: 'text-gray-600 bg-gray-100',
  medium: 'text-yellow-600 bg-yellow-100',
  high: 'text-orange-600 bg-orange-100',
  critical: 'text-red-600 bg-red-100',
}

const sentimentColors: Record<Sentiment, string> = {
  positive: 'text-green-600',
  neutral: 'text-gray-600',
  negative: 'text-red-600',
}

const sentimentIcons: Record<Sentiment, React.ElementType> = {
  positive: ThumbsUp,
  neutral: Zap,
  negative: ThumbsDown,
}

function StatsBar() {
  const { data: stats, isLoading: statsLoading } = useInquiryStats()
  const { data: approvalStats } = useApprovalStats()
  const { data: socialStats } = useSocialCommentStats()

  if (statsLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    )
  }

  // Combine inquiry stats with social comment stats
  const inquiryTotal = stats?.total ?? 0
  const socialTotal = socialStats?.total ?? 0
  const total = inquiryTotal + socialTotal

  const inquiryNew = (stats?.byStatus as Record<string, number>)?.['new'] ?? 0
  const socialNew = socialStats?.byStatus?.new ?? 0
  const newCount = inquiryNew + socialNew

  const byStatus = stats?.byStatus ?? {}
  const responseMetrics = stats?.responseMetrics ?? {}

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
              <p className="text-xl font-bold">{total}</p>
            </div>
            <Inbox className="h-5 w-5 text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-blue-600 uppercase tracking-wide">New</p>
              <p className="text-xl font-bold text-blue-600">{newCount}</p>
            </div>
            <Clock className="h-5 w-5 text-blue-600" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-orange-600 uppercase tracking-wide">In Progress</p>
              <p className="text-xl font-bold text-orange-600">
                {(byStatus as Record<string, number>)['in_progress'] || 0}
              </p>
            </div>
            <Loader2 className="h-5 w-5 text-orange-600" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-green-600 uppercase tracking-wide">Converted</p>
              <p className="text-xl font-bold text-green-600">
                {(byStatus as Record<string, number>)['converted'] || 0}
              </p>
            </div>
            <CheckCircle className="h-5 w-5 text-green-600" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Avg Response</p>
              <p className="text-xl font-bold">
                {Math.round((responseMetrics as Record<string, number>)['averageResponseMinutes'] || 0)}m
              </p>
            </div>
            <Clock className="h-5 w-5 text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-purple-600 uppercase tracking-wide">AI Approvals</p>
              <p className="text-xl font-bold text-purple-600">{approvalStats?.pendingCount || 0}</p>
            </div>
            <Bot className="h-5 w-5 text-purple-600" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function InquiryRow({
  inquiry,
  onView,
  onProcess,
  onAssign,
  onRespond,
  onConvert,
  onClose,
  onMarkSpam,
  isActioning,
}: {
  inquiry: Inquiry
  onView: () => void
  onProcess: () => void
  onAssign: () => void
  onRespond: () => void
  onConvert: () => void
  onClose: () => void
  onMarkSpam: () => void
  isActioning: boolean
}) {
  const SourceIcon = sourceIcons[inquiry.source] || Inbox
  const SentimentIcon = inquiry.sentiment ? sentimentIcons[inquiry.sentiment] : null

  return (
    <TableRow className="group">
      <TableCell>
        <div className="flex items-center gap-2">
          <div className={cn('p-1.5 rounded', statusColors[inquiry.status])}>
            <SourceIcon className="h-3.5 w-3.5" />
          </div>
          <div>
            <p className="text-sm font-medium line-clamp-1">
              {inquiry.contactName || inquiry.contactEmail || 'Unknown Contact'}
            </p>
            <p className="text-xs text-muted-foreground">{sourceLabels[inquiry.source]}</p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <p className="text-sm line-clamp-2 max-w-[300px]">{inquiry.subject || inquiry.message}</p>
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1">
          <Badge className={cn('text-[10px] w-fit', statusColors[inquiry.status])}>
            {inquiry.status.replace(/_/g, ' ')}
          </Badge>
          {inquiry.intent && (
            <Badge variant="outline" className="text-[10px] w-fit">
              {intentLabels[inquiry.intent]}
            </Badge>
          )}
        </div>
      </TableCell>
      <TableCell>
        {inquiry.urgency && (
          <Badge className={cn('text-[10px]', urgencyColors[inquiry.urgency])}>{inquiry.urgency}</Badge>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          {SentimentIcon && (
            <SentimentIcon className={cn('h-3.5 w-3.5', inquiry.sentiment && sentimentColors[inquiry.sentiment])} />
          )}
          {inquiry.intentConfidence && (
            <span className="text-xs text-muted-foreground">{Math.round(inquiry.intentConfidence * 100)}%</span>
          )}
        </div>
      </TableCell>
      <TableCell>
        <span className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(inquiry.createdAt), { addSuffix: true })}
        </span>
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" disabled={isActioning}>
              {isActioning ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onView}>
              <Eye className="h-4 w-4 mr-2" />
              View Details
            </DropdownMenuItem>
            {inquiry.status === 'new' && (
              <DropdownMenuItem onClick={onProcess}>
                <Sparkles className="h-4 w-4 mr-2" />
                AI Classify
              </DropdownMenuItem>
            )}
            {['classified', 'routing'].includes(inquiry.status) && (
              <DropdownMenuItem onClick={onAssign}>
                <UserPlus className="h-4 w-4 mr-2" />
                Assign
              </DropdownMenuItem>
            )}
            {['assigned', 'in_progress'].includes(inquiry.status) && (
              <DropdownMenuItem onClick={onRespond}>
                <Send className="h-4 w-4 mr-2" />
                Respond
              </DropdownMenuItem>
            )}
            {inquiry.status === 'responded' && (
              <DropdownMenuItem onClick={onConvert}>
                <ArrowRight className="h-4 w-4 mr-2" />
                Convert to Deal
              </DropdownMenuItem>
            )}
            {!['closed', 'spam', 'converted'].includes(inquiry.status) && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onClose}>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Close
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onMarkSpam} className="text-red-600">
                  <XCircle className="h-4 w-4 mr-2" />
                  Mark as Spam
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

function ApprovalCard({
  approval,
  onApprove,
  onReject,
  isLoading,
}: {
  approval: ApprovalItem
  onApprove: () => void
  onReject: () => void
  isLoading: boolean
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <Badge variant="secondary" className="text-[10px] mb-1">
              {approval.responseType}
            </Badge>
            <CardTitle>{approval.subject}</CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {formatDistanceToNow(new Date(approval.createdAt), { addSuffix: true })}
            </CardDescription>
          </div>
          <Bot className="h-5 w-5 text-purple-600" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="bg-muted/50 rounded-lg p-3 mb-3 text-xs whitespace-pre-wrap max-h-32 overflow-y-auto">
          {approval.body}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={onReject} disabled={isLoading}>
            <XCircle className="h-3.5 w-3.5" />
            Reject
          </Button>
          <Button size="sm" className="flex-1 gap-1.5" onClick={onApprove} disabled={isLoading}>
            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
            Approve
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function ApprovalsTab() {
  const { data, isLoading, refetch } = useInquiryApprovals({ status: 'pending' })
  const approveResponse = useApproveResponse()
  const rejectResponse = useRejectResponse()
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set())

  const handleApprove = async (id: string) => {
    setLoadingIds((prev) => new Set(prev).add(id))
    try {
      await approveResponse.mutateAsync(id)
    } finally {
      setLoadingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  const handleReject = async (id: string) => {
    setLoadingIds((prev) => new Set(prev).add(id))
    try {
      await rejectResponse.mutateAsync({ approvalId: id })
    } finally {
      setLoadingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  if (isLoading) {
    return (
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-48" />
        ))}
      </div>
    )
  }

  if (!data?.approvals?.length) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Bot className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p className="text-sm">No pending approvals</p>
        <p className="text-xs mt-1">AI-generated responses will appear here for review</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {data.approvals.length} response{data.approvals.length !== 1 ? 's' : ''} pending approval
        </p>
        <Button variant="ghost" size="sm" onClick={() => refetch()} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.approvals.map((approval) => (
          <ApprovalCard
            key={approval.id}
            approval={approval}
            onApprove={() => handleApprove(approval.id)}
            onReject={() => handleReject(approval.id)}
            isLoading={loadingIds.has(approval.id)}
          />
        ))}
      </div>
    </div>
  )
}

// ============================================================================
// Social Comments Tab
// ============================================================================

const socialCommentStatusColors: Record<SocialCommentStatus, string> = {
  new: 'text-blue-600 bg-blue-100',
  responded: 'text-green-600 bg-green-100',
  ignored: 'text-gray-600 bg-gray-100',
  spam: 'text-red-600 bg-red-100',
}

function SocialCommentRow({
  comment,
  onReply,
  onIgnore,
  onMarkSpam,
  isActioning,
}: {
  comment: SocialComment
  onReply: () => void
  onIgnore: () => void
  onMarkSpam: () => void
  isActioning: boolean
}) {
  const PlatformIcon = comment.platform === 'facebook' ? SiFacebook : SiInstagram

  return (
    <TableRow className="group">
      <TableCell>
        <div className="flex items-center gap-2">
          <div className={cn('p-1.5 rounded', comment.platform === 'facebook' ? 'bg-blue-100' : 'bg-pink-100')}>
            <PlatformIcon
              className={cn('h-3.5 w-3.5', comment.platform === 'facebook' ? 'text-blue-600' : 'text-pink-600')}
            />
          </div>
          <div>
            <p className="text-sm font-medium">{comment.authorName}</p>
            <p className="text-xs text-muted-foreground">{comment.account.platformName}</p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <p className="text-sm line-clamp-2 max-w-[300px]">{comment.content}</p>
        {comment.post && (
          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
            On: {comment.post.content.substring(0, 50)}...
          </p>
        )}
      </TableCell>
      <TableCell>
        <Badge className={cn('text-[10px]', socialCommentStatusColors[comment.status])}>{comment.status}</Badge>
      </TableCell>
      <TableCell>
        {comment.sentiment && (
          <div className="flex items-center gap-1">
            {comment.sentiment === 'positive' && <ThumbsUp className="h-3.5 w-3.5 text-green-600" />}
            {comment.sentiment === 'negative' && <ThumbsDown className="h-3.5 w-3.5 text-red-600" />}
            {comment.sentiment === 'neutral' && <Zap className="h-3.5 w-3.5 text-gray-600" />}
            <span className="text-xs text-muted-foreground capitalize">{comment.sentiment}</span>
          </div>
        )}
      </TableCell>
      <TableCell>
        <span className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(comment.platformCreatedAt), { addSuffix: true })}
        </span>
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" disabled={isActioning}>
              {isActioning ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {comment.status === 'new' && (
              <>
                <DropdownMenuItem onClick={onReply}>
                  <Reply className="h-4 w-4 mr-2" />
                  Reply
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onIgnore}>
                  <EyeOff className="h-4 w-4 mr-2" />
                  Ignore
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onMarkSpam} className="text-red-600">
                  <Ban className="h-4 w-4 mr-2" />
                  Mark as Spam
                </DropdownMenuItem>
              </>
            )}
            {comment.status === 'responded' && comment.responseContent && (
              <DropdownMenuItem disabled>
                <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                Replied: {comment.responseContent.substring(0, 30)}...
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

function SocialCommentsTab() {
  const [statusFilter, setStatusFilter] = useState<SocialCommentStatus | 'all'>('all')
  const [replyDialog, setReplyDialog] = useState<{ open: boolean; comment: SocialComment | null }>({
    open: false,
    comment: null,
  })
  const [replyText, setReplyText] = useState('')
  const [actioningIds, setActioningIds] = useState<Set<string>>(new Set())
  const [isSyncingAll, setIsSyncingAll] = useState(false)

  const { data, isLoading, isError, refetch } = useSocialComments({
    status: statusFilter === 'all' ? undefined : statusFilter,
    limit: 50,
  })

  // Get published posts to enable syncing
  const { data: postsData } = useSocialPosts({ status: 'published', limit: 100 })
  const publishedPosts = postsData?.data || []

  const replyToComment = useReplyToComment()
  const ignoreComment = useIgnoreComment()
  const markAsSpam = useMarkSocialCommentAsSpam()
  const syncComments = useSyncComments()

  // Sync comments from ALL published posts
  const handleSyncAll = async () => {
    if (publishedPosts.length === 0) {
      return
    }
    setIsSyncingAll(true)
    let totalNew = 0
    try {
      for (const post of publishedPosts) {
        try {
          const result = await syncComments.mutateAsync(post.id)
          totalNew += result.newComments
        } catch {
          // Continue even if one post fails
        }
      }
      if (totalNew > 0) {
        toast.success(`Synced ${totalNew} new comments from ${publishedPosts.length} posts`)
      } else {
        toast.info(`No new comments found across ${publishedPosts.length} posts`)
      }
      refetch()
    } finally {
      setIsSyncingAll(false)
    }
  }

  const handleAction = async (id: string, action: () => Promise<unknown>) => {
    setActioningIds((prev) => new Set(prev).add(id))
    try {
      await action()
    } finally {
      setActioningIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  const handleReply = async () => {
    if (!replyDialog.comment || !replyText.trim()) return
    await handleAction(replyDialog.comment.id, () =>
      replyToComment.mutateAsync({
        commentId: replyDialog.comment!.id,
        responseContent: replyText,
      })
    )
    setReplyDialog({ open: false, comment: null })
    setReplyText('')
  }

  const comments = data?.data || []
  const pagination = data?.pagination
  const totalCount = pagination?.total || 0

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p className="text-sm text-red-600">Failed to load comments</p>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-3 gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" />
          Try Again
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Filters and Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as SocialCommentStatus | 'all')}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All ({totalCount})</SelectItem>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="responded">Responded</SelectItem>
              <SelectItem value="ignored">Ignored</SelectItem>
              <SelectItem value="spam">Spam</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="default"
          size="sm"
          onClick={handleSyncAll}
          disabled={isSyncingAll || publishedPosts.length === 0}
          className="gap-1.5"
        >
          {isSyncingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Sync All Comments
          {publishedPosts.length > 0 && (
            <Badge variant="secondary" className="ml-1 text-[10px]">
              {publishedPosts.length} posts
            </Badge>
          )}
        </Button>
      </div>

      {/* Comments Table */}
      <Card>
        <CardContent className="p-0">
          {comments.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Author</TableHead>
                  <TableHead>Comment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sentiment</TableHead>
                  <TableHead>Posted</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {comments.map((comment) => (
                  <SocialCommentRow
                    key={comment.id}
                    comment={comment}
                    onReply={() => {
                      setReplyDialog({ open: true, comment })
                      setReplyText('')
                    }}
                    onIgnore={() => handleAction(comment.id, () => ignoreComment.mutateAsync(comment.id))}
                    onMarkSpam={() => handleAction(comment.id, () => markAsSpam.mutateAsync(comment.id))}
                    isActioning={actioningIds.has(comment.id)}
                  />
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No social comments found</p>
              <p className="text-xs mt-1 max-w-md mx-auto">
                {statusFilter !== 'all'
                  ? 'Try changing the status filter to see more comments'
                  : publishedPosts.length > 0
                    ? `You have ${publishedPosts.length} published posts. Click "Sync All Comments" above to fetch comments from Facebook.`
                    : 'No published social posts found. Create and publish social posts via Campaigns to start receiving comments.'}
              </p>
              {publishedPosts.length > 0 && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleSyncAll}
                  disabled={isSyncingAll}
                  className="mt-4 gap-1.5"
                >
                  {isSyncingAll ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Sync All Comments
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reply Dialog */}
      <Dialog
        open={replyDialog.open}
        onOpenChange={(open) => setReplyDialog({ open, comment: open ? replyDialog.comment : null })}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reply to Comment</DialogTitle>
            <DialogDescription>
              Replying to {replyDialog.comment?.authorName} on {replyDialog.comment?.platform}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Original comment */}
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Original comment:</p>
              <p className="text-sm">{replyDialog.comment?.content}</p>
            </div>
            {/* Reply input */}
            <div className="space-y-2">
              <Label>Your Reply</Label>
              <Textarea
                placeholder="Type your reply..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplyDialog({ open: false, comment: null })}>
              Cancel
            </Button>
            <Button onClick={handleReply} disabled={!replyText.trim() || replyToComment.isPending}>
              {replyToComment.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              <Send className="h-4 w-4 mr-2" />
              Send Reply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function InquiryQueuePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'queue' | 'approvals' | 'social'>('queue')
  const [actioningIds, setActioningIds] = useState<Set<string>>(new Set())
  const [respondDialog, setRespondDialog] = useState<{ open: boolean; inquiryId: string | null }>({
    open: false,
    inquiryId: null,
  })
  const [responseText, setResponseText] = useState({ subject: '', body: '' })

  const statusFilter = searchParams.get('status') as InquiryStatus | null
  const sourceFilter = searchParams.get('source') as InquirySource | null
  const urgencyFilter = searchParams.get('urgency') as Urgency | null

  const { data, isLoading, refetch } = useInquiries({
    status: statusFilter || undefined,
    source: sourceFilter || undefined,
    urgency: urgencyFilter || undefined,
    limit: 50,
  })

  const processInquiry = useProcessInquiry()
  const respondToInquiry = useRespondToInquiry()
  const convertInquiry = useConvertInquiry()
  const closeInquiry = useCloseInquiry()
  const markAsSpam = useMarkInquiryAsSpam()

  const updateFilter = (key: string, value: string | null) => {
    const newParams = new URLSearchParams(searchParams)
    if (value) {
      newParams.set(key, value)
    } else {
      newParams.delete(key)
    }
    setSearchParams(newParams)
  }

  const handleAction = async (id: string, action: () => Promise<unknown>) => {
    setActioningIds((prev) => new Set(prev).add(id))
    try {
      await action()
    } finally {
      setActioningIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  const handleRespond = async () => {
    if (!respondDialog.inquiryId) return
    await handleAction(respondDialog.inquiryId, () =>
      respondToInquiry.mutateAsync({
        id: respondDialog.inquiryId!,
        response: responseText,
      })
    )
    setRespondDialog({ open: false, inquiryId: null })
    setResponseText({ subject: '', body: '' })
  }

  const inquiries = Array.isArray(data?.inquiries) ? data.inquiries : []
  const filteredInquiries = inquiries.filter((inquiry) => {
    if (!search) return true
    const searchLower = search.toLowerCase()
    return (
      inquiry.contactName?.toLowerCase().includes(searchLower) ||
      inquiry.contactEmail?.toLowerCase().includes(searchLower) ||
      inquiry.message.toLowerCase().includes(searchLower) ||
      inquiry.subject?.toLowerCase().includes(searchLower)
    )
  })

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Inquiry Queue"
        description="Manage and respond to customer inquiries"
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <StatsBar />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'queue' | 'approvals' | 'social')}>
        <TabsList>
          <TabsTrigger value="queue" className="gap-1.5">
            <Inbox className="h-3.5 w-3.5" />
            Queue
          </TabsTrigger>
          <TabsTrigger value="approvals" className="gap-1.5">
            <Bot className="h-3.5 w-3.5" />
            AI Approvals
          </TabsTrigger>
          <TabsTrigger value="social" className="gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" />
            Social Comments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="mt-4 space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search inquiries..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />

              <Select
                value={statusFilter || 'all'}
                onValueChange={(v) => updateFilter('status', v === 'all' ? null : v)}
              >
                <SelectTrigger className="w-[130px] h-8 text-xs">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="classified">Classified</SelectItem>
                  <SelectItem value="assigned">Assigned</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="responded">Responded</SelectItem>
                  <SelectItem value="converted">Converted</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={sourceFilter || 'all'}
                onValueChange={(v) => updateFilter('source', v === 'all' ? null : v)}
              >
                <SelectTrigger className="w-[130px] h-8 text-xs">
                  <SelectValue placeholder="Source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  {Object.entries(sourceLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={urgencyFilter || 'all'}
                onValueChange={(v) => updateFilter('urgency', v === 'all' ? null : v)}
              >
                <SelectTrigger className="w-[120px] h-8 text-xs">
                  <SelectValue placeholder="Urgency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Urgencies</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Inquiries Table */}
          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-4 space-y-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : filteredInquiries?.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Contact</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead>Status / Intent</TableHead>
                      <TableHead>Urgency</TableHead>
                      <TableHead>AI</TableHead>
                      <TableHead>Received</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInquiries.map((inquiry) => (
                      <InquiryRow
                        key={inquiry.id}
                        inquiry={inquiry}
                        onView={() => {
                          /* TODO: View dialog */
                        }}
                        onProcess={() => handleAction(inquiry.id, () => processInquiry.mutateAsync(inquiry.id))}
                        onAssign={() => {
                          /* TODO: Assign dialog */
                        }}
                        onRespond={() => {
                          setRespondDialog({ open: true, inquiryId: inquiry.id })
                          setResponseText({ subject: `Re: ${inquiry.subject || 'Your Inquiry'}`, body: '' })
                        }}
                        onConvert={() => handleAction(inquiry.id, () => convertInquiry.mutateAsync({ id: inquiry.id }))}
                        onClose={() => handleAction(inquiry.id, () => closeInquiry.mutateAsync({ id: inquiry.id }))}
                        onMarkSpam={() => handleAction(inquiry.id, () => markAsSpam.mutateAsync(inquiry.id))}
                        isActioning={actioningIds.has(inquiry.id)}
                      />
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <Inbox className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm">No inquiries found</p>
                  <p className="text-xs mt-1">
                    {statusFilter || sourceFilter || urgencyFilter || search
                      ? 'Try adjusting your filters'
                      : 'New inquiries will appear here'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals" className="mt-4">
          <ApprovalsTab />
        </TabsContent>

        <TabsContent value="social" className="mt-4">
          <SocialCommentsTab />
        </TabsContent>
      </Tabs>

      {/* Respond Dialog */}
      <Dialog
        open={respondDialog.open}
        onOpenChange={(open) => setRespondDialog({ open, inquiryId: open ? respondDialog.inquiryId : null })}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Respond to Inquiry</DialogTitle>
            <DialogDescription>Send a response to this customer inquiry.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input
                value={responseText.subject}
                onChange={(e) => setResponseText({ ...responseText, subject: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea
                placeholder="Type your response..."
                value={responseText.body}
                onChange={(e) => setResponseText({ ...responseText, body: e.target.value })}
                rows={6}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRespondDialog({ open: false, inquiryId: null })}>
              Cancel
            </Button>
            <Button onClick={handleRespond} disabled={!responseText.body.trim() || respondToInquiry.isPending}>
              {respondToInquiry.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Send Response
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
