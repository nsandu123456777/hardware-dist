import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDistanceToNow, startOfDay, startOfWeek } from 'date-fns'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { TimelineItem } from '@/hooks/api/useContactTimeline'
import { useContactTimeline } from '@/hooks/api/useContactTimeline'
import { activityTypeConfig, eventSubtypeLabels } from './activityTypeConfig'
import { cn } from '@/utils/cn'

interface ActivityTimelineProps {
  contactId: string
  maxHeight?: string
}

function groupByDate(items: TimelineItem[]): Record<string, TimelineItem[]> {
  const groups: Record<string, TimelineItem[]> = {}
  const now = new Date()
  const todayStart = startOfDay(now)
  const weekStart = startOfWeek(now)

  for (const item of items) {
    const itemDate = new Date(item.timestamp)
    let group: string

    if (itemDate >= todayStart) {
      group = 'Today'
    } else if (itemDate >= weekStart) {
      group = 'This Week'
    } else {
      group = 'Earlier'
    }

    if (!groups[group]) groups[group] = []
    groups[group].push(item)
  }

  return groups
}

function getEventLabel(item: TimelineItem): string {
  // Check for event subtypes
  if (item.type === 'quote_event' && item.quoteEventType) {
    return eventSubtypeLabels.quote_event?.[item.quoteEventType] || item.subject
  }
  if (item.type === 'invoice_event' && item.invoiceEventType) {
    return eventSubtypeLabels.invoice_event?.[item.invoiceEventType] || item.subject
  }
  if (item.type === 'deal_event' && item.dealEventType) {
    return eventSubtypeLabels.deal_event?.[item.dealEventType] || item.subject
  }
  if (item.type === 'booking_event' && item.bookingEventType) {
    return eventSubtypeLabels.booking_event?.[item.bookingEventType] || item.subject
  }

  // Fallback to subject
  return item.subject
}

function isClickable(item: TimelineItem): boolean {
  return !!(item.quote || item.invoice || item.deal)
}

export function ActivityTimeline({ contactId, maxHeight = '300px' }: ActivityTimelineProps) {
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const navigate = useNavigate()

  const filterTypes = typeFilter === 'all' ? undefined : typeFilter.split(',')
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useContactTimeline(contactId, {
    type: filterTypes,
  })

  const allItems = data?.pages.flatMap((page) => page.items) ?? []
  const groupedItems = groupByDate(allItems)

  function handleItemClick(item: TimelineItem) {
    if (item.quote) {
      navigate(`/billing/quotes/${item.quote.id}`)
    } else if (item.invoice) {
      navigate(`/billing/invoices/${item.invoice.id}`)
    } else if (item.deal) {
      navigate(`/pipeline?dealId=${item.deal.id}`)
    }
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Activity</h3>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-8 w-[140px] text-xs">
            <SelectValue placeholder="Filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Activity</SelectItem>
            <SelectItem value="quote_event">Quotes</SelectItem>
            <SelectItem value="invoice_event">Invoices</SelectItem>
            <SelectItem value="deal_event">Deals</SelectItem>
            <SelectItem value="booking_event">Bookings</SelectItem>
            <SelectItem value="task,note,call,meeting">Tasks & Notes</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Timeline */}
      <div className="rounded-md border overflow-y-auto" style={{ maxHeight }}>
        <div className="p-4 space-y-4">
          {isLoading ? (
            // Loading skeleton
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : allItems.length === 0 ? (
            // Empty state
            <div className="py-8 text-center text-sm text-muted-foreground">No activity yet</div>
          ) : (
            // Timeline items grouped by date
            <>
              {Object.entries(groupedItems).map(([dateGroup, items]) => (
                <div key={dateGroup} className="space-y-3">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{dateGroup}</div>
                  {items.map((item) => {
                    const config = activityTypeConfig[item.type] || activityTypeConfig.note
                    const Icon = config.icon
                    const label = getEventLabel(item)
                    const clickable = isClickable(item)

                    return (
                      <div
                        key={item.id}
                        onClick={() => clickable && handleItemClick(item)}
                        className={cn(
                          'flex gap-3 rounded-md p-2 -mx-2',
                          clickable && 'cursor-pointer hover:bg-muted transition-colors'
                        )}
                      >
                        <div
                          className={cn(
                            'h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0',
                            config.color
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{label}</div>
                          {item.description && (
                            <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{item.description}</div>
                          )}
                          <div className="text-xs text-muted-foreground mt-1">
                            {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}

              {/* Load more button */}
              {hasNextPage && (
                <div className="pt-2 text-center">
                  <Button variant="ghost" size="sm" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                    {isFetchingNextPage ? 'Loading...' : 'Load more'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
