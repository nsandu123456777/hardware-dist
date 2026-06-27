import { format, parseISO, isPast, isToday, isTomorrow } from 'date-fns'
import { Calendar, Clock, User, Car, MoreHorizontal, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/utils/cn'
import type { TestDrive } from '@/types/test-drive'
import { TEST_DRIVE_STATUS_COLORS, TEST_DRIVE_STATUS_LABELS, getTestDriveStatusDotColor } from '@/types/test-drive'

interface TestDriveCardProps {
  testDrive: TestDrive
  onComplete?: (testDrive: TestDrive) => void
  onMarkNoShow?: (testDrive: TestDrive) => void
  onCancel?: (testDrive: TestDrive) => void
  onEdit?: (testDrive: TestDrive) => void
  showVehicle?: boolean
  compact?: boolean
}

function getDateLabel(dateStr: string): string {
  const date = parseISO(dateStr)
  if (isToday(date)) return 'Today'
  if (isTomorrow(date)) return 'Tomorrow'
  return format(date, 'EEE, MMM d')
}

export function TestDriveCard({
  testDrive,
  onComplete,
  onMarkNoShow,
  onCancel,
  onEdit,
  showVehicle = true,
  compact = false,
}: TestDriveCardProps) {
  const startTime = parseISO(testDrive.startTime)
  const isPastDue = testDrive.status === 'SCHEDULED' && isPast(startTime)

  if (compact) {
    return (
      <div className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex-shrink-0">
            <div className={cn('w-2 h-2 rounded-full', getTestDriveStatusDotColor(testDrive.status))} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium truncate">{testDrive.guestName}</span>
              <span className="text-muted-foreground text-xs">{format(startTime, 'HH:mm')}</span>
            </div>
            {showVehicle && testDrive.vehicle && (
              <p className="text-xs text-muted-foreground truncate">
                {testDrive.vehicle.year} {testDrive.vehicle.make} {testDrive.vehicle.model}
              </p>
            )}
          </div>
        </div>
        {testDrive.status === 'SCHEDULED' && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onComplete && (
                <DropdownMenuItem onClick={() => onComplete(testDrive)}>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Mark Completed
                </DropdownMenuItem>
              )}
              {onMarkNoShow && (
                <DropdownMenuItem onClick={() => onMarkNoShow(testDrive)}>
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  Mark No-Show
                </DropdownMenuItem>
              )}
              {onCancel && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onCancel(testDrive)} className="text-destructive">
                    <XCircle className="h-4 w-4 mr-2" />
                    Cancel
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium text-sm">{testDrive.guestName}</span>
          </div>
          {testDrive.guestEmail && <p className="text-xs text-muted-foreground pl-6">{testDrive.guestEmail}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Badge className={TEST_DRIVE_STATUS_COLORS[testDrive.status]}>
            {TEST_DRIVE_STATUS_LABELS[testDrive.status]}
          </Badge>
          {testDrive.status === 'SCHEDULED' && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {onEdit && <DropdownMenuItem onClick={() => onEdit(testDrive)}>Edit Booking</DropdownMenuItem>}
                {onComplete && (
                  <DropdownMenuItem onClick={() => onComplete(testDrive)}>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Mark Completed
                  </DropdownMenuItem>
                )}
                {onMarkNoShow && (
                  <DropdownMenuItem onClick={() => onMarkNoShow(testDrive)}>
                    <AlertTriangle className="h-4 w-4 mr-2" />
                    Mark No-Show
                  </DropdownMenuItem>
                )}
                {onCancel && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onCancel(testDrive)} className="text-destructive">
                      <XCircle className="h-4 w-4 mr-2" />
                      Cancel
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Time */}
      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span className={cn(isPastDue && 'text-destructive')}>{getDateLabel(testDrive.startTime)}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-4 w-4" />
          <span>
            {format(startTime, 'HH:mm')} - {format(parseISO(testDrive.endTime), 'HH:mm')}
          </span>
          <span className="text-xs">({testDrive.duration} min)</span>
        </div>
      </div>

      {/* Vehicle */}
      {showVehicle && testDrive.vehicle && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Car className="h-4 w-4" />
          <span>
            {testDrive.vehicle.year} {testDrive.vehicle.make} {testDrive.vehicle.model}
            {testDrive.vehicle.variant && ` ${testDrive.vehicle.variant}`}
          </span>
          <span className="font-mono text-xs">({testDrive.vehicle.stockNumber})</span>
        </div>
      )}

      {/* Sales Rep */}
      {testDrive.salesRep && (
        <p className="text-xs text-muted-foreground">
          Assigned to: {testDrive.salesRep.firstName} {testDrive.salesRep.lastName}
        </p>
      )}

      {/* Notes */}
      {testDrive.guestNotes && (
        <p className="text-xs text-muted-foreground italic bg-muted/50 p-2 rounded">"{testDrive.guestNotes}"</p>
      )}

      {/* Outcome */}
      {testDrive.outcome && (
        <div className="text-xs">
          <span className="font-medium">Outcome:</span>{' '}
          <span className="text-muted-foreground">{testDrive.outcome}</span>
        </div>
      )}
    </div>
  )
}
