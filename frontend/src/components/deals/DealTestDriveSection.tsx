/**
 * DealTestDriveSection
 *
 * Displays test drives linked to a deal in a compact card format.
 * Shows completed, scheduled, and other test drives with quick status indicators.
 *
 * Part of Phase 3 (Internal UI) of the Test Drive Scheduler Integration.
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Section 6.3 (Deal Detail Page Integration)
 */

import { Link } from 'react-router-dom'
import { Calendar, Car, CheckCircle2, Clock, Loader2, XCircle, AlertTriangle, ExternalLink } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { useTestDrives } from '@/hooks/api/useTestDrives'
import type { TestDrive, TestDriveStatus } from '@/types/test-drive'
import { TEST_DRIVE_STATUS_LABELS, TEST_DRIVE_STATUS_COLORS } from '@/types/test-drive'

// ============================================================================
// Props Interface
// ============================================================================

interface DealTestDriveSectionProps {
  /** Deal ID to fetch test drives for */
  dealId: string
  /** Vehicle info for display context */
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
  } | null
  /** Optional class name */
  className?: string
}

// ============================================================================
// Status Icon Component
// ============================================================================

/**
 * Returns the appropriate icon for a test drive status
 */
function StatusIcon({ status }: { status: TestDriveStatus }) {
  switch (status) {
    case 'COMPLETED':
      return <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
    case 'SCHEDULED':
      return <Clock className="h-3.5 w-3.5 text-blue-600" />
    case 'NO_SHOW':
      return <AlertTriangle className="h-3.5 w-3.5 text-orange-600" />
    case 'CANCELLED':
      return <XCircle className="h-3.5 w-3.5 text-red-600" />
    default:
      return <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
  }
}

// ============================================================================
// Test Drive Item Component
// ============================================================================

/**
 * Compact display of a single test drive
 */
function TestDriveItem({ testDrive }: { testDrive: TestDrive }) {
  const startTime = parseISO(testDrive.startTime)

  return (
    <div className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-muted/50 transition-colors">
      <div className="flex items-center gap-2 min-w-0">
        <StatusIcon status={testDrive.status} />
        <div className="min-w-0">
          <p className="text-xs font-medium truncate">
            {format(startTime, 'MMM d, yyyy')} at {format(startTime, 'h:mm a')}
          </p>
          <p className="text-[10px] text-muted-foreground truncate">
            {testDrive.guestName}
            {testDrive.salesRep && <span> · Rep: {testDrive.salesRep.firstName}</span>}
          </p>
        </div>
      </div>
      <Badge variant="secondary" className={cn('text-[9px] shrink-0 ml-2', TEST_DRIVE_STATUS_COLORS[testDrive.status])}>
        {TEST_DRIVE_STATUS_LABELS[testDrive.status]}
      </Badge>
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * DealTestDriveSection
 *
 * Shows test drives linked to a deal with compact status display.
 */
export function DealTestDriveSection({ dealId, vehicle, className }: DealTestDriveSectionProps) {
  // Fetch test drives linked to this deal
  const { data: testDrivesData, isLoading } = useTestDrives({
    dealId,
    sortBy: 'startTime',
    sortOrder: 'desc',
    limit: 5,
  })

  const testDrives = testDrivesData?.data || []

  // Count by status
  const completed = testDrives.filter((td) => td.status === 'COMPLETED').length
  const scheduled = testDrives.filter((td) => td.status === 'SCHEDULED').length
  const total = testDrives.length

  // Loading state
  if (isLoading) {
    return (
      <div className={cn('rounded-lg border p-3', className)}>
        <div className="flex items-center justify-center py-4">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  // Empty state - no test drives linked
  if (testDrives.length === 0) {
    return (
      <div className={cn('rounded-lg border p-3', className)}>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Car className="h-3.5 w-3.5" />
            Test Drives
          </h3>
        </div>
        <div className="text-center py-3">
          <Calendar className="h-6 w-6 text-muted-foreground/50 mx-auto mb-1" />
          <p className="text-[10px] text-muted-foreground">No test drives linked to this deal</p>
          {vehicle && (
            <Link
              to={`/vehicles/${vehicle.id}?tab=test-drives`}
              className="text-[10px] text-primary hover:underline mt-1 inline-flex items-center gap-1"
            >
              Schedule on vehicle
              <ExternalLink className="h-2.5 w-2.5" />
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('rounded-lg border p-3 space-y-2', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Car className="h-3.5 w-3.5" />
          Test Drives ({total})
        </h3>
        <div className="flex items-center gap-2 text-[10px]">
          {completed > 0 && (
            <span className="flex items-center gap-1 text-green-600">
              <CheckCircle2 className="h-3 w-3" />
              {completed}
            </span>
          )}
          {scheduled > 0 && (
            <span className="flex items-center gap-1 text-blue-600">
              <Clock className="h-3 w-3" />
              {scheduled}
            </span>
          )}
        </div>
      </div>

      {/* Test Drive List */}
      <div className="space-y-0.5">
        {testDrives.slice(0, 3).map((testDrive) => (
          <TestDriveItem key={testDrive.id} testDrive={testDrive} />
        ))}
      </div>

      {/* View All Link */}
      {testDrives.length > 3 && vehicle && (
        <Link
          to={`/vehicles/${vehicle.id}?tab=test-drives`}
          className="text-[10px] text-primary hover:underline flex items-center gap-1 justify-center pt-1 border-t"
        >
          View all {total} test drives
          <ExternalLink className="h-2.5 w-2.5" />
        </Link>
      )}
    </div>
  )
}

// ============================================================================
// Exports
// ============================================================================

export default DealTestDriveSection
