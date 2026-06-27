import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { CalendarViewMode } from '@/hooks/useCalendarFilters'

interface DateRangeNavProps {
  fromIso: string
  toIso: string
  viewMode: CalendarViewMode
  onJump: (signedDays: number) => void
  onToday: () => void
  onViewModeChange: (m: CalendarViewMode) => void
}

function fmtRange(fromIso: string, toIso: string): string {
  const from = new Date(fromIso)
  const to = new Date(toIso)
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  return `${fmt(from)} → ${fmt(to)}`
}

export function DateRangeNav({
  fromIso,
  toIso,
  viewMode,
  onJump,
  onToday,
  onViewModeChange,
}: DateRangeNavProps) {
  const step = viewMode === 'week' ? 7 : 30
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => onJump(-step)} aria-label="Previous">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="sm" onClick={onToday}>
        Today
      </Button>
      <Button variant="outline" size="sm" onClick={() => onJump(step)} aria-label="Next">
        <ChevronRight className="h-4 w-4" />
      </Button>
      <span className="ml-2 text-sm tabular-nums text-muted-foreground">
        {fmtRange(fromIso, toIso)}
      </span>
      <div className="ml-auto">
        <Select value={viewMode} onValueChange={(v) => onViewModeChange(v as CalendarViewMode)}>
          <SelectTrigger className="h-8 w-32 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Week</SelectItem>
            <SelectItem value="30d">30 days</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
