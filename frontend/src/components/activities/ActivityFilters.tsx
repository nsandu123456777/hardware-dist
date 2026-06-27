import { Search, Filter, ChevronDown, List, CalendarDays, Users } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import type { ActivityTypeFilter, ActivityStatusFilter, ActivityViewMode, ActivityOwnerFilter } from './types'

interface ActivityFiltersProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  typeFilter: ActivityTypeFilter
  onTypeFilterChange: (type: ActivityTypeFilter) => void
  statusFilter: ActivityStatusFilter
  onStatusFilterChange: (status: ActivityStatusFilter) => void
  viewMode: ActivityViewMode
  onViewModeChange: (mode: ActivityViewMode) => void
  ownerFilter: ActivityOwnerFilter
  onOwnerFilterChange: (filter: ActivityOwnerFilter) => void
}

export function ActivityFilters({
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  ownerFilter,
  onOwnerFilterChange,
}: ActivityFiltersProps) {
  const formatTypeLabel = (type: ActivityTypeFilter) => {
    if (type === 'all') return 'All'
    return type.charAt(0).toUpperCase() + type.slice(1)
  }

  const formatStatusLabel = (status: ActivityStatusFilter) => {
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  const formatOwnerLabel = (filter: ActivityOwnerFilter) => {
    switch (filter) {
      case 'my_tasks':
        return 'My Tasks'
      case 'delegated':
        return 'Delegated'
      case 'all':
        return 'Everyone'
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search activities..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="h-8 pl-8 text-sm"
        />
      </div>
      <div className="flex gap-2">
        {/* View Mode Toggle */}
        <div className="flex rounded-md border bg-muted/30 p-0.5">
          <button
            onClick={() => onViewModeChange('list')}
            className={cn(
              'flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors',
              viewMode === 'list'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
          <button
            onClick={() => onViewModeChange('calendar')}
            className={cn(
              'flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors',
              viewMode === 'calendar'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Calendar
          </button>
        </div>

        {/* Owner Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Users className="h-3.5 w-3.5" />
              {formatOwnerLabel(ownerFilter)}
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => onOwnerFilterChange('my_tasks')}>My Tasks</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOwnerFilterChange('delegated')}>Delegated by Me</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onOwnerFilterChange('all')}>Everyone</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Type Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Filter className="h-3.5 w-3.5" />
              Type: {formatTypeLabel(typeFilter)}
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => onTypeFilterChange('all')}>All Types</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onTypeFilterChange('task')}>Tasks</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onTypeFilterChange('note')}>Notes</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onTypeFilterChange('call')}>Calls</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onTypeFilterChange('meeting')}>Meetings</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onTypeFilterChange('email')}>Emails</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Status Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              Status: {formatStatusLabel(statusFilter)}
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => onStatusFilterChange('all')}>All</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onStatusFilterChange('pending')}>Pending</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onStatusFilterChange('completed')}>Completed</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onStatusFilterChange('overdue')}>Overdue</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
