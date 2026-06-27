import { useState } from 'react'
import {
  Clock,
  MessageSquare,
  CheckCircle2,
  XCircle,
  FileText,
  Send,
  Download,
  Banknote,
  AlertCircle,
  Plus,
  User,
  ArrowRight,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatRelativeTime } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { TradeIn, TradeInActivityType, TradeInActivity } from '@/types/trade-in'
import { useAddTradeInComment, useTradeInActivities } from '@/hooks/api/useTradeIns'

interface TradeInTimelineProps {
  tradeIn: TradeIn
  onUpdate?: () => void
}

type IconComponent = typeof Clock

const ACTIVITY_CONFIG: Record<TradeInActivityType, { icon: IconComponent; color: string; bgColor: string }> = {
  CREATED: { icon: Plus, color: 'text-blue-500', bgColor: 'bg-blue-500/10' },
  UPDATED: { icon: FileText, color: 'text-gray-500', bgColor: 'bg-gray-500/10' },
  STATUS_CHANGED: { icon: ArrowRight, color: 'text-purple-500', bgColor: 'bg-purple-500/10' },
  APPRAISED: { icon: CheckCircle2, color: 'text-teal-500', bgColor: 'bg-teal-500/10' },
  APPROVAL_REQUESTED: { icon: Send, color: 'text-orange-500', bgColor: 'bg-orange-500/10' },
  APPROVED: { icon: CheckCircle2, color: 'text-green-500', bgColor: 'bg-green-500/10' },
  REJECTED: { icon: XCircle, color: 'text-red-500', bgColor: 'bg-red-500/10' },
  CONVERTED: { icon: ArrowRight, color: 'text-green-600', bgColor: 'bg-green-600/10' },
  COMMENT: { icon: MessageSquare, color: 'text-blue-400', bgColor: 'bg-blue-400/10' },
  DOCUMENT_UPLOADED: { icon: FileText, color: 'text-indigo-500', bgColor: 'bg-indigo-500/10' },
  CLEARANCE_REQUESTED: { icon: Send, color: 'text-amber-500', bgColor: 'bg-amber-500/10' },
  CLEARANCE_RECEIVED: { icon: Download, color: 'text-emerald-500', bgColor: 'bg-emerald-500/10' },
  SETTLEMENT_UPDATED: { icon: Banknote, color: 'text-cyan-500', bgColor: 'bg-cyan-500/10' },
  FINANCE_UPDATED: { icon: AlertCircle, color: 'text-orange-400', bgColor: 'bg-orange-400/10' },
}

function getActivityConfig(type: TradeInActivityType): { icon: IconComponent; color: string; bgColor: string } {
  return ACTIVITY_CONFIG[type] ?? ACTIVITY_CONFIG.UPDATED
}

interface ActivityIconProps {
  type: TradeInActivityType
}

function ActivityIcon({ type }: ActivityIconProps): React.ReactElement {
  const config = getActivityConfig(type)
  const Icon = config.icon
  return (
    <div className={cn('p-1.5 rounded-full', config.bgColor)}>
      <Icon className={cn('h-3 w-3', config.color)} />
    </div>
  )
}

interface ActivityItemProps {
  activity: TradeInActivity
  showLine: boolean
}

function ActivityItem({ activity, showLine }: ActivityItemProps): React.ReactElement {
  return (
    <div className="relative flex gap-3 pb-4 last:pb-0">
      {showLine && <div className="absolute left-[13px] top-7 bottom-0 w-px bg-border" />}
      <ActivityIcon type={activity.type} />
      <div className="flex-1 min-w-0 pt-0.5">
        <p className="text-xs">{activity.description}</p>
        <div className="flex items-center gap-2 mt-1">
          {activity.userName && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <User className="h-2.5 w-2.5" />
              {activity.userName}
            </span>
          )}
          <span className="text-[10px] text-muted-foreground">{formatRelativeTime(activity.createdAt)}</span>
        </div>
      </div>
    </div>
  )
}

interface AddCommentFormProps {
  onSubmit: (comment: string) => Promise<void>
  onCancel: () => void
  isPending: boolean
}

function AddCommentForm({ onSubmit, onCancel, isPending }: AddCommentFormProps): React.ReactElement {
  const [comment, setComment] = useState('')

  async function handleSubmit(): Promise<void> {
    if (!comment.trim()) return
    await onSubmit(comment.trim())
    setComment('')
  }

  function handleCancel(): void {
    setComment('')
    onCancel()
  }

  return (
    <div className="space-y-2 p-3 rounded-lg bg-muted/30">
      <Textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Add a note or comment..."
        className="text-xs min-h-[60px]"
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={handleCancel}>
          Cancel
        </Button>
        <Button size="sm" className="h-7 text-xs" onClick={handleSubmit} disabled={!comment.trim() || isPending}>
          {isPending ? 'Adding...' : 'Add Note'}
        </Button>
      </div>
    </div>
  )
}

export function TradeInTimeline({ tradeIn, onUpdate }: TradeInTimelineProps): React.ReactElement {
  const [showAll, setShowAll] = useState(false)
  const [isAddingComment, setIsAddingComment] = useState(false)

  const addComment = useAddTradeInComment()
  const { data: activitiesData } = useTradeInActivities(tradeIn.id, {
    limit: showAll ? 100 : 10,
    enabled: showAll,
  })

  // Use embedded activities by default, fetch full list when expanded
  const activities = showAll && activitiesData ? activitiesData.items : tradeIn.activities
  const totalActivities = showAll && activitiesData ? activitiesData.total : (tradeIn.activities?.length ?? 0)
  const hasMoreActivities = totalActivities > 10

  async function handleAddComment(comment: string): Promise<void> {
    await addComment.mutateAsync({ id: tradeIn.id, comment })
    setIsAddingComment(false)
    onUpdate?.()
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Activity Timeline
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={() => setIsAddingComment(!isAddingComment)}
          >
            <MessageSquare className="h-3 w-3 mr-1" />
            Add Note
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {isAddingComment && (
          <AddCommentForm
            onSubmit={handleAddComment}
            onCancel={() => setIsAddingComment(false)}
            isPending={addComment.isPending}
          />
        )}

        <div className="space-y-0">
          {activities && activities.length > 0 ? (
            activities.map((activity, index) => (
              <ActivityItem key={activity.id} activity={activity} showLine={index < activities.length - 1} />
            ))
          ) : (
            <p className="text-xs text-muted-foreground text-center py-4">No activity recorded yet.</p>
          )}
        </div>

        {hasMoreActivities && (
          <Button variant="ghost" size="sm" className="h-7 text-xs w-full" onClick={() => setShowAll(!showAll)}>
            <ChevronDown className={cn('h-3 w-3 mr-1 transition-transform', showAll && 'rotate-180')} />
            {showAll ? 'Show Less' : `Show All (${totalActivities})`}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
