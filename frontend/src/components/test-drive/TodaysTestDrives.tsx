import { format, parseISO } from 'date-fns'
import { Calendar, Car, Loader2, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import { useTodaysTestDrives } from '@/hooks/api/useTestDrives'
import type { TestDrive } from '@/types/test-drive'

interface TodaysTestDrivesProps {
  branchId?: string
  className?: string
  maxItems?: number
}

export function TodaysTestDrives({ branchId, className, maxItems = 5 }: TodaysTestDrivesProps) {
  const { data: testDrives, isLoading } = useTodaysTestDrives(branchId)

  if (isLoading) {
    return (
      <div className={cn('rounded-lg border p-4', className)}>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  const displayDrives = testDrives?.slice(0, maxItems) || []
  const hasMore = (testDrives?.length || 0) > maxItems

  return (
    <div className={cn('rounded-lg border', className)}>
      <div className="p-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Today's Test Drives</h3>
          </div>
          {(testDrives?.length || 0) > 0 && (
            <span className="text-xs text-muted-foreground">{testDrives?.length} scheduled</span>
          )}
        </div>
      </div>

      <div className="divide-y">
        {displayDrives.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
            No test drives scheduled for today
          </div>
        ) : (
          displayDrives.map((testDrive) => <TestDriveListItem key={testDrive.id} testDrive={testDrive} />)
        )}
      </div>

      {hasMore && (
        <div className="p-3 border-t">
          <Button variant="ghost" size="sm" className="w-full" asChild>
            <Link to="/test-drives">
              View All Test Drives
              <ChevronRight className="h-4 w-4 ml-1" />
            </Link>
          </Button>
        </div>
      )}
    </div>
  )
}

function TestDriveListItem({ testDrive }: { testDrive: TestDrive }) {
  const startTime = parseISO(testDrive.startTime)

  return (
    <Link
      to={`/vehicles/${testDrive.vehicleId}`}
      className="flex items-center justify-between p-3 hover:bg-muted/50 transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex-shrink-0 w-12 text-center">
          <span className="text-sm font-medium">{format(startTime, 'HH:mm')}</span>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{testDrive.guestName}</p>
          {testDrive.vehicle && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Car className="h-3 w-3" />
              <span className="truncate">
                {testDrive.vehicle.year} {testDrive.vehicle.make} {testDrive.vehicle.model}
              </span>
            </div>
          )}
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
    </Link>
  )
}
