/**
 * ConversationListHeader Component
 *
 * Header with title, compose button, search, filters, and assignment tabs.
 */

import { Search, Filter, SquarePen, SortAsc, CheckSquare, RotateCcw, Check, Archive, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/utils/cn'
import { ChannelIcon } from '../shared/ChannelIcon'
import type {
  ConversationStatus,
  ConversationChannel,
  AssignmentFilter,
  SortOption,
  ConversationWorkflow,
} from '@/hooks/api/useInbox'

export type FilterValue = ConversationStatus | ConversationChannel | 'all'
// Phase R.4 — workflow chip filter (separate from the existing
// channel/status filter dropdown). 'all' shows every conversation.
export type WorkflowFilterValue = ConversationWorkflow | 'all'
// Phase R.9 — secondary chip row inside the QUOTING workflow. Distinguishes
// inbound inquiries (client quote requests) from outbound correspondence
// (quotes sent on the same threads). Recruitment moved to RecruitmentStageValue
// in R.10.
export type WorkflowTypeValue = 'all' | 'inquiry' | 'correspondence'
// Phase R.10 — secondary chip row inside the RECRUITMENT workflow. Replaces
// Applications/Correspondence with operationally meaningful candidate
// lifecycle buckets, plus a 'range_bookings' chip for the per-(group, range)
// threads (which don't have a candidate stage).
export type RecruitmentStageValue =
  | 'all'
  | 'pending_review'
  | 'called_in'
  | 'awaiting_assessment'
  | 'booked'
  | 'manpower'
  | 'rejected'
  | 'range_bookings'

// R.15 — read-state sub-filter. 'Unread' is the default landing view so the
// operator sees fresh activity first; the others let them go back to seen
// threads without losing order.
export type ReadStateValue = 'unread' | 'all' | 'read'

interface ConversationListHeaderProps {
  openCount?: number
  mineCount?: number
  unassignedCount?: number
  allCount?: number
  searchQuery: string
  onSearchChange: (query: string) => void
  filter: FilterValue
  onFilterChange: (filter: FilterValue) => void
  assignmentFilter: AssignmentFilter
  onAssignmentFilterChange: (filter: AssignmentFilter) => void
  sortOption: SortOption
  onSortChange: (sort: SortOption) => void
  onCompose: () => void
  bulkMode?: boolean
  selectedCount?: number
  onToggleBulkMode?: () => void
  onBulkStatusChange?: (status: 'open' | 'closed' | 'archived') => void
  onClearSelection?: () => void
  // Phase R.4 — workflow chip filter
  workflowFilter?: WorkflowFilterValue
  onWorkflowFilterChange?: (workflow: WorkflowFilterValue) => void
  // Phase R.9 — secondary chip row (inside the quoting workflow)
  workflowType?: WorkflowTypeValue
  onWorkflowTypeChange?: (type: WorkflowTypeValue) => void
  // Phase R.10 — secondary chip row (inside the recruitment workflow)
  recruitmentStage?: RecruitmentStageValue
  onRecruitmentStageChange?: (stage: RecruitmentStageValue) => void
  // R.15 — read-state sub-filter (Unread / All / Read)
  readState?: ReadStateValue
  onReadStateChange?: (state: ReadStateValue) => void
}

const filterLabels: Record<FilterValue, string> = {
  all: 'All',
  pending: 'Pending',
  open: 'Open',
  closed: 'Closed',
  archived: 'Archived',
  email: 'Email',
  sms: 'SMS',
  whatsapp: 'WhatsApp',
  chat: 'Chat',
  facebook: 'Facebook',
  instagram: 'Instagram',
  telegram: 'Telegram',
}

const sortLabels: Record<SortOption, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  unread: 'Unread first',
}

export function ConversationListHeader({
  openCount = 0,
  mineCount = 0,
  unassignedCount = 0,
  allCount = 0,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  assignmentFilter,
  onAssignmentFilterChange,
  sortOption,
  onSortChange,
  onCompose,
  bulkMode = false,
  selectedCount = 0,
  onToggleBulkMode,
  onBulkStatusChange,
  onClearSelection,
  workflowFilter = 'all',
  onWorkflowFilterChange,
  workflowType = 'all',
  onWorkflowTypeChange,
  recruitmentStage = 'all',
  onRecruitmentStageChange,
  readState = 'all',
  onReadStateChange,
}: ConversationListHeaderProps) {
  return (
    <div className="border-b">
      {/* Top row: Title, open badge, sort, filter, compose */}
      <div className="flex items-center justify-between p-3 pb-2">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold">Conversations</h1>
          {openCount > 0 && (
            <Badge variant="secondary" className="h-5 px-1.5 text-xs font-medium">
              {openCount} Open
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant={bulkMode ? 'secondary' : 'ghost'}
            size="sm"
            className="h-8 px-2"
            onClick={onToggleBulkMode}
            title="Bulk selection mode"
          >
            <CheckSquare className="h-4 w-4" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={cn('h-8 px-2', sortOption !== 'newest' && 'text-primary')}
                aria-label="Sort conversations"
                title={sortLabels[sortOption]}
              >
                <SortAsc className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => onSortChange('newest')}
                className={sortOption === 'newest' ? 'bg-muted' : ''}
              >
                Newest first
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onSortChange('oldest')}
                className={sortOption === 'oldest' ? 'bg-muted' : ''}
              >
                Oldest first
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onSortChange('unread')}
                className={sortOption === 'unread' ? 'bg-muted' : ''}
              >
                Unread first
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={cn('h-8 px-2', filter !== 'all' && 'text-primary')}
                aria-label="Filter conversations"
              >
                <Filter className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onFilterChange('all')} className={filter === 'all' ? 'bg-muted' : ''}>
                All Conversations
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onFilterChange('pending')}
                className={filter === 'pending' ? 'bg-muted' : ''}
              >
                Pending
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onFilterChange('open')} className={filter === 'open' ? 'bg-muted' : ''}>
                Open
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onFilterChange('closed')}
                className={filter === 'closed' ? 'bg-muted' : ''}
              >
                Closed
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onFilterChange('email')}
                className={filter === 'email' ? 'bg-muted' : ''}
              >
                <ChannelIcon channel="email" className="mr-2 h-4 w-4" />
                Emails
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onFilterChange('sms')} className={filter === 'sms' ? 'bg-muted' : ''}>
                <ChannelIcon channel="sms" className="mr-2 h-4 w-4" />
                SMS
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onFilterChange('whatsapp')}
                className={filter === 'whatsapp' ? 'bg-muted' : ''}
              >
                <ChannelIcon channel="whatsapp" className="mr-2 h-4 w-4" />
                WhatsApp
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onFilterChange('facebook')}
                className={filter === 'facebook' ? 'bg-muted' : ''}
              >
                <ChannelIcon channel="facebook" className="mr-2 h-4 w-4" />
                Facebook
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onFilterChange('instagram')}
                className={filter === 'instagram' ? 'bg-muted' : ''}
              >
                <ChannelIcon channel="instagram" className="mr-2 h-4 w-4" />
                Instagram
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onFilterChange('telegram')}
                className={filter === 'telegram' ? 'bg-muted' : ''}
              >
                <ChannelIcon channel="telegram" className="mr-2 h-4 w-4" />
                Telegram
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            size="sm"
            className="h-8 w-8 p-0"
            onClick={onCompose}
            aria-label="Compose new message"
            title="Compose"
          >
            <SquarePen className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Assignment Filter Tabs */}
      <div className="flex border-b px-3">
        <button
          onClick={() => onAssignmentFilterChange('mine')}
          className={cn(
            'flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
            assignmentFilter === 'mine'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Mine
          {mineCount > 0 && (
            <span
              className={cn(
                'text-xs px-1.5 py-0.5 rounded-full',
                assignmentFilter === 'mine' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
              )}
            >
              {mineCount}
            </span>
          )}
        </button>
        <button
          onClick={() => onAssignmentFilterChange('unassigned')}
          className={cn(
            'flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
            assignmentFilter === 'unassigned'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Unassigned
          {unassignedCount > 0 && (
            <span
              className={cn(
                'text-xs px-1.5 py-0.5 rounded-full',
                assignmentFilter === 'unassigned' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
              )}
            >
              {unassignedCount}
            </span>
          )}
        </button>
        <button
          onClick={() => onAssignmentFilterChange('all')}
          className={cn(
            'flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
            assignmentFilter === 'all'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          All
          {allCount > 0 && (
            <span
              className={cn(
                'text-xs px-1.5 py-0.5 rounded-full',
                assignmentFilter === 'all' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
              )}
            >
              {allCount}
            </span>
          )}
        </button>
      </div>

      {/* Hardware Distribution demo: NSA Recruitment/Quoting workflow split
          removed — Enquiries is a single flat inbox. */}

      {/* R.15 — read-state chip row. Defaults to 'Unread' so the operator
          lands on fresh activity; clicking a thread marks it read which
          drops it out of this view. 'All' and 'Read' let them go back. */}
      {onReadStateChange && (
        <div className="flex items-center gap-1.5 border-b bg-muted/20 px-3 py-1.5">
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">View</span>
          {(['unread', 'all', 'read'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onReadStateChange(value)}
              className={cn(
                'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                readState === value
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {value === 'unread' ? 'Unread' : value === 'read' ? 'Read' : 'All'}
            </button>
          ))}
        </div>
      )}

      {/* Hardware Distribution demo: NSA quoting/recruitment secondary chip
          rows removed — Enquiries is a single flat inbox. */}

      {/* Bulk Actions Bar */}
      {bulkMode && selectedCount > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 bg-accent/50 border-b">
          <span className="text-sm text-muted-foreground">{selectedCount} selected</span>
          <div className="flex-1" />
          <Button variant="ghost" size="sm" onClick={() => onBulkStatusChange?.('open')}>
            <RotateCcw className="h-3.5 w-3.5 mr-1" />
            Open
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onBulkStatusChange?.('closed')}>
            <Check className="h-3.5 w-3.5 mr-1" />
            Close
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onBulkStatusChange?.('archived')}>
            <Archive className="h-3.5 w-3.5 mr-1" />
            Archive
          </Button>
          <Button variant="ghost" size="sm" onClick={onClearSelection}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Search */}
      <div className="p-3 pt-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9"
            aria-label="Search conversations"
          />
        </div>
      </div>

      {/* Active filter indicator */}
      {filter !== 'all' && (
        <div className="px-3 pb-2 flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Filtered by:</span>
          <Button variant="secondary" size="sm" className="h-6 text-xs" onClick={() => onFilterChange('all')}>
            {filterLabels[filter]} &times;
          </Button>
        </div>
      )}
    </div>
  )
}
