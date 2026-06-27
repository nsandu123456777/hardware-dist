import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, parseISO, formatDistanceToNow } from 'date-fns'
import {
  MessageSquare,
  Mail,
  PhoneCall,
  CheckSquare,
  Video,
  ArrowRight,
  FileText,
  Send,
  Eye,
  Check,
  X,
  Loader2,
  ChevronRight,
  ExternalLink,
  Inbox,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type {
  TimelineItem,
  TimelineActivity,
  TimelineStageChange,
  TimelineQuoteEvent,
  TimelineNavigation,
} from '@/types/api'

// Icon mappings
const activityIcons: Record<string, React.ElementType> = {
  note: MessageSquare,
  email: Mail,
  call: PhoneCall,
  task: CheckSquare,
  meeting: Video,
}

const quoteEventIcons: Record<string, React.ElementType> = {
  sent: Send,
  viewed: Eye,
  accepted: Check,
  rejected: X,
}

const quoteEventColors: Record<string, string> = {
  sent: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30',
  viewed: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30',
  accepted: 'text-green-600 bg-green-100 dark:bg-green-900/30',
  rejected: 'text-red-600 bg-red-100 dark:bg-red-900/30',
}

interface EntityTimelineProps {
  items: TimelineItem[]
  isLoading?: boolean
  hasMore?: boolean
  onLoadMore?: () => void
  emptyMessage?: string
  className?: string
}

export function EntityTimeline({
  items,
  isLoading,
  hasMore,
  onLoadMore,
  emptyMessage = 'No timeline activity yet',
  className,
}: EntityTimelineProps) {
  const navigate = useNavigate()
  const [selectedItem, setSelectedItem] = useState<TimelineItem | null>(null)

  const handleNavigate = (navigation: TimelineNavigation | undefined) => {
    if (!navigation) return

    if (navigation.type === 'external') {
      window.open(navigation.path, '_blank')
    } else if (navigation.type === 'inbox' && navigation.params?.conversationId) {
      navigate(`/inbox?conversationId=${navigation.params.conversationId}`)
    } else {
      navigate(navigation.path)
    }
  }

  const formatTimestamp = (timestamp: string) => {
    const date = parseISO(timestamp)
    const distance = formatDistanceToNow(date, { addSuffix: true })
    return distance
  }

  const formatFullDate = (timestamp: string) => {
    return format(parseISO(timestamp), "MMMM d, yyyy 'at' h:mm a")
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
        <MessageSquare className="h-8 w-8 mb-2 opacity-50" />
        <p className="text-sm">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className={cn('relative', className)}>
      {/* Timeline line */}
      <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />

      {/* Timeline items */}
      <div className="space-y-0">
        {items.map((item, index) => (
          <TimelineItemRow
            key={item.id}
            item={item}
            isLast={index === items.length - 1}
            onSelect={() => setSelectedItem(item)}
            onNavigate={handleNavigate}
            formatTimestamp={formatTimestamp}
          />
        ))}
      </div>

      {/* Load more */}
      {hasMore && onLoadMore && (
        <div className="flex justify-center pt-4">
          <Button variant="outline" size="sm" onClick={onLoadMore}>
            Load more
          </Button>
        </div>
      )}

      {/* Detail Dialog */}
      <TimelineItemDialog
        item={selectedItem}
        open={!!selectedItem}
        onOpenChange={(open) => !open && setSelectedItem(null)}
        onNavigate={handleNavigate}
        formatFullDate={formatFullDate}
      />
    </div>
  )
}

interface TimelineItemRowProps {
  item: TimelineItem
  isLast: boolean
  onSelect: () => void
  onNavigate: (nav: TimelineNavigation | undefined) => void
  formatTimestamp: (timestamp: string) => string
}

function TimelineItemRow({ item, isLast, onSelect, onNavigate, formatTimestamp }: TimelineItemRowProps) {
  const { itemType, timestamp, activity, stageChange, quoteEvent, navigation } = item

  // Determine icon and styling based on item type
  let Icon: React.ElementType = MessageSquare
  let iconClassName = 'bg-muted text-muted-foreground'
  let title = ''
  let subtitle = ''
  let performer = ''

  if (itemType === 'activity' && activity) {
    Icon = activityIcons[activity.type] || MessageSquare
    title = activity.subject
    subtitle = activity.description || ''
    performer = activity.owner ? `${activity.owner.firstName} ${activity.owner.lastName}` : ''

    if (activity.type === 'email') {
      iconClassName = 'bg-blue-100 text-blue-600 dark:bg-blue-900/30'
    } else if (activity.type === 'call') {
      iconClassName = 'bg-green-100 text-green-600 dark:bg-green-900/30'
    } else if (activity.type === 'meeting') {
      iconClassName = 'bg-purple-100 text-purple-600 dark:bg-purple-900/30'
    } else if (activity.type === 'task') {
      iconClassName = activity.completedAt
        ? 'bg-green-100 text-green-600 dark:bg-green-900/30'
        : 'bg-orange-100 text-orange-600 dark:bg-orange-900/30'
    }
  } else if (itemType === 'stage_change' && stageChange) {
    Icon = ArrowRight
    iconClassName = 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30'
    title = stageChange.fromStage
      ? `Moved from ${stageChange.fromStage.name} to ${stageChange.toStage.name}`
      : `Entered ${stageChange.toStage.name}`
    performer = `${stageChange.movedBy.firstName} ${stageChange.movedBy.lastName}`
  } else if (itemType === 'quote_event' && quoteEvent) {
    Icon = quoteEventIcons[quoteEvent.eventType] || FileText
    iconClassName = quoteEventColors[quoteEvent.eventType] || 'bg-muted text-muted-foreground'

    const eventLabels: Record<string, string> = {
      sent: 'Quote sent',
      viewed: 'Quote viewed',
      accepted: 'Quote accepted',
      rejected: 'Quote rejected',
    }
    title = `${eventLabels[quoteEvent.eventType]} - ${quoteEvent.quoteNumber}`

    if (quoteEvent.recipientEmail) {
      subtitle = `To: ${quoteEvent.recipientEmail}`
    }

    if (quoteEvent.performedBy) {
      performer = `${quoteEvent.performedBy.firstName} ${quoteEvent.performedBy.lastName}`
    }
  }

  return (
    <div
      className={cn(
        'relative flex gap-4 py-3 pl-0 pr-2 cursor-pointer transition-colors hover:bg-muted/50 rounded-lg',
        !isLast && 'pb-4'
      )}
      onClick={onSelect}
    >
      {/* Icon */}
      <div
        className={cn('relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full', iconClassName)}
      >
        <Icon className="h-4 w-4" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm truncate">{title}</p>
            {subtitle && <p className="text-xs text-muted-foreground truncate mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground whitespace-nowrap">{formatTimestamp(timestamp)}</span>
            {navigation && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={(e) => {
                  e.stopPropagation()
                  onNavigate(navigation)
                }}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        {performer && <p className="text-xs text-muted-foreground mt-1">by {performer}</p>}
      </div>
    </div>
  )
}

interface TimelineItemDialogProps {
  item: TimelineItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onNavigate: (nav: TimelineNavigation | undefined) => void
  formatFullDate: (timestamp: string) => string
}

function TimelineItemDialog({ item, open, onOpenChange, onNavigate, formatFullDate }: TimelineItemDialogProps) {
  if (!item) return null

  const { itemType, timestamp, activity, stageChange, quoteEvent, navigation } = item

  const getNavigationLabel = () => {
    if (!navigation) return null

    switch (navigation.type) {
      case 'inbox':
        return 'View in Inbox'
      case 'quote':
        return 'View Quote'
      case 'deal':
        return 'View Deal'
      case 'contact':
        return 'View Contact'
      case 'company':
        return 'View Company'
      case 'external':
        return 'Open Link'
      default:
        return 'Navigate'
    }
  }

  const getNavigationIcon = () => {
    if (!navigation) return null

    switch (navigation.type) {
      case 'inbox':
        return Inbox
      case 'quote':
        return FileText
      case 'external':
        return ExternalLink
      default:
        return ChevronRight
    }
  }

  const NavIcon = getNavigationIcon()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {itemType === 'activity' && activity && <span className="capitalize">{activity.type} Details</span>}
            {itemType === 'stage_change' && 'Stage Change'}
            {itemType === 'quote_event' && 'Quote Event'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Timestamp */}
          <div className="text-sm text-muted-foreground">{formatFullDate(timestamp)}</div>

          {/* Activity Details */}
          {itemType === 'activity' && activity && <ActivityDetails activity={activity} />}

          {/* Stage Change Details */}
          {itemType === 'stage_change' && stageChange && <StageChangeDetails stageChange={stageChange} />}

          {/* Quote Event Details */}
          {itemType === 'quote_event' && quoteEvent && <QuoteEventDetails quoteEvent={quoteEvent} />}

          {/* Navigation Button */}
          {navigation && NavIcon && (
            <Button
              className="w-full gap-2"
              onClick={() => {
                onNavigate(navigation)
                onOpenChange(false)
              }}
            >
              <NavIcon className="h-4 w-4" />
              {getNavigationLabel()}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ActivityDetails({ activity }: { activity: TimelineActivity }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Subject</p>
        <p className="font-medium">{activity.subject}</p>
      </div>

      {activity.description && (
        <div>
          <p className="text-sm font-medium text-muted-foreground">Description</p>
          <p className="text-sm whitespace-pre-wrap">{activity.description}</p>
        </div>
      )}

      {activity.type === 'task' && (
        <>
          {activity.dueDate && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Due Date</p>
              <p className="text-sm">{format(parseISO(activity.dueDate), 'PPP p')}</p>
            </div>
          )}
          {activity.priority && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Priority</p>
              <Badge variant="outline" className="capitalize">
                {activity.priority}
              </Badge>
            </div>
          )}
          {activity.completedAt && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Completed</p>
              <p className="text-sm text-green-600">{format(parseISO(activity.completedAt), 'PPP p')}</p>
            </div>
          )}
        </>
      )}

      {activity.type === 'call' && (
        <>
          {activity.callDirection && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Direction</p>
              <Badge variant="outline" className="capitalize">
                {activity.callDirection}
              </Badge>
            </div>
          )}
          {activity.callDuration && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Duration</p>
              <p className="text-sm">
                {Math.floor(activity.callDuration / 60)} min {activity.callDuration % 60} sec
              </p>
            </div>
          )}
          {activity.callOutcome && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Outcome</p>
              <Badge variant="outline" className="capitalize">
                {activity.callOutcome}
              </Badge>
            </div>
          )}
        </>
      )}

      {activity.type === 'meeting' && activity.meetingStartTime && (
        <div>
          <p className="text-sm font-medium text-muted-foreground">Meeting Time</p>
          <p className="text-sm">{format(parseISO(activity.meetingStartTime), 'PPP p')}</p>
        </div>
      )}

      {activity.owner && (
        <div>
          <p className="text-sm font-medium text-muted-foreground">Owner</p>
          <p className="text-sm">
            {activity.owner.firstName} {activity.owner.lastName}
          </p>
        </div>
      )}
    </div>
  )
}

function StageChangeDetails({ stageChange }: { stageChange: TimelineStageChange }) {
  const formatDuration = (seconds: number | null) => {
    if (!seconds) return null

    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)

    if (days > 0) return `${days} day${days > 1 ? 's' : ''}`
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''}`
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''}`
    return 'Less than a minute'
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {stageChange.fromStage && (
          <>
            <Badge variant="outline" style={{ borderColor: stageChange.fromStage.color }}>
              {stageChange.fromStage.name}
            </Badge>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </>
        )}
        <Badge style={{ backgroundColor: stageChange.toStage.color, color: 'white' }}>{stageChange.toStage.name}</Badge>
      </div>

      {stageChange.duration && (
        <div>
          <p className="text-sm font-medium text-muted-foreground">Time in previous stage</p>
          <p className="text-sm">{formatDuration(stageChange.duration)}</p>
        </div>
      )}

      <div>
        <p className="text-sm font-medium text-muted-foreground">Moved by</p>
        <p className="text-sm">
          {stageChange.movedBy.firstName} {stageChange.movedBy.lastName}
        </p>
      </div>
    </div>
  )
}

function QuoteEventDetails({ quoteEvent }: { quoteEvent: TimelineQuoteEvent }) {
  const eventLabels: Record<string, string> = {
    sent: 'Quote Sent',
    viewed: 'Quote Viewed',
    accepted: 'Quote Accepted',
    rejected: 'Quote Rejected',
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Event</p>
        <Badge className={quoteEventColors[quoteEvent.eventType]}>{eventLabels[quoteEvent.eventType]}</Badge>
      </div>

      <div>
        <p className="text-sm font-medium text-muted-foreground">Quote Number</p>
        <p className="font-medium">{quoteEvent.quoteNumber}</p>
      </div>

      {quoteEvent.quoteName && (
        <div>
          <p className="text-sm font-medium text-muted-foreground">Quote Name</p>
          <p className="text-sm">{quoteEvent.quoteName}</p>
        </div>
      )}

      <div>
        <p className="text-sm font-medium text-muted-foreground">Value</p>
        <p className="text-lg font-semibold text-primary">{formatCurrency(quoteEvent.quoteValue)}</p>
      </div>

      {quoteEvent.recipientEmail && (
        <div>
          <p className="text-sm font-medium text-muted-foreground">Recipient</p>
          <p className="text-sm">{quoteEvent.recipientEmail}</p>
        </div>
      )}

      {quoteEvent.performedBy && (
        <div>
          <p className="text-sm font-medium text-muted-foreground">Performed by</p>
          <p className="text-sm">
            {quoteEvent.performedBy.firstName} {quoteEvent.performedBy.lastName}
          </p>
        </div>
      )}
    </div>
  )
}

export default EntityTimeline
