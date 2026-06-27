/**
 * ContactTestDrivesTab
 *
 * Displays all test drives associated with a contact.
 * Part of Phase 3 (Internal UI) of the Test Drive Scheduler Integration.
 *
 * Features:
 * - Grouped by status (Upcoming, Completed, Cancelled)
 * - Expandable cards with full details
 * - Quick actions (complete, no-show, cancel)
 * - Links to vehicle and deal details
 * - Schedule new test drive button
 *
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Section 6.1 (Contact Detail Page Integration)
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  Plus,
  User,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileText,
  MapPin,
} from 'lucide-react'
import { format, parseISO, isPast, isFuture } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { useContactTestDrives } from '@/hooks/api/useTestDriveScheduler'
import { useCompleteTestDrive, useMarkNoShow, useCancelTestDrive } from '@/hooks/api/useTestDrives'
import type { TestDrive, TestDriveStatus } from '@/types/test-drive'
import { TEST_DRIVE_STATUS_LABELS, TEST_DRIVE_STATUS_COLORS } from '@/types/test-drive'

// ============================================================================
// Props Interface
// ============================================================================

interface TestDrivesTabProps {
  /** The contact ID to fetch test drives for */
  contactId: string
  /** Callback to open the test drive booking dialog (provided by parent) */
  onScheduleTestDrive?: () => void
}

// ============================================================================
// Status Badge Component
// ============================================================================

/**
 * Renders a status badge with appropriate color coding
 */
function StatusBadge({ status }: { status: TestDriveStatus }) {
  return (
    <Badge variant="secondary" className={cn('text-[10px] font-medium', TEST_DRIVE_STATUS_COLORS[status])}>
      {TEST_DRIVE_STATUS_LABELS[status]}
    </Badge>
  )
}

// ============================================================================
// Test Drive Card Component
// ============================================================================

interface TestDriveCardProps {
  testDrive: TestDrive
  onComplete: (td: TestDrive) => void
  onMarkNoShow: (td: TestDrive) => void
  onCancel: (td: TestDrive) => void
  isExpanded: boolean
  onToggle: () => void
}

/**
 * TestDriveCard
 *
 * Expandable card displaying test drive details with quick actions.
 * Shows vehicle info, timing, sales rep, and legal compliance status.
 */
function TestDriveCard({ testDrive, onComplete, onMarkNoShow, onCancel, isExpanded, onToggle }: TestDriveCardProps) {
  const startTime = parseISO(testDrive.startTime)
  const isScheduled = testDrive.status === 'SCHEDULED'
  const isPastDue = isPast(startTime) && isScheduled

  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      {/* Clickable Header */}
      <button type="button" onClick={onToggle} className="w-full p-3 text-left hover:bg-muted/30 transition-colors">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {/* Vehicle Info */}
            <div className="flex items-center gap-2">
              <Car className="h-4 w-4 text-muted-foreground shrink-0" />
              {testDrive.vehicle ? (
                <p className="text-sm font-medium truncate">
                  {testDrive.vehicle.year} {testDrive.vehicle.make} {testDrive.vehicle.model}
                </p>
              ) : (
                <p className="text-sm font-medium text-muted-foreground">Vehicle removed</p>
              )}
            </div>

            {/* Date/Time & Status */}
            <div className="flex items-center gap-2 mt-1.5">
              <StatusBadge status={testDrive.status} />
              <span className="text-xs text-muted-foreground">
                {format(startTime, 'MMM d, yyyy')} at {format(startTime, 'h:mm a')}
              </span>
              {isPastDue && (
                <Badge variant="outline" className="text-[9px] border-orange-300 text-orange-600">
                  Past Due
                </Badge>
              )}
            </div>
          </div>

          {/* Right side: Duration & Chevron */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">{testDrive.duration} min</p>
              {testDrive.branch && (
                <p className="text-[10px] text-muted-foreground truncate max-w-[100px]">{testDrive.branch.name}</p>
              )}
            </div>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </div>
      </button>

      {/* Expandable Details */}
      {isExpanded && (
        <div className="px-3 pb-3 border-t bg-muted/20">
          <div className="pt-3 space-y-3">
            {/* Vehicle Details with Link */}
            {testDrive.vehicle && (
              <div className="flex items-start gap-2">
                <Car className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-xs font-medium">Vehicle</p>
                  <Link to={`/vehicles/${testDrive.vehicleId}`} className="text-xs text-primary hover:underline">
                    {testDrive.vehicle.year} {testDrive.vehicle.make} {testDrive.vehicle.model}
                    {testDrive.vehicle.variant && ` ${testDrive.vehicle.variant}`}
                    {testDrive.vehicle.stockNumber && (
                      <span className="text-muted-foreground ml-1">({testDrive.vehicle.stockNumber})</span>
                    )}
                  </Link>
                </div>
              </div>
            )}

            {/* Branch */}
            {testDrive.branch && (
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium">Branch</p>
                  <p className="text-xs text-muted-foreground">{testDrive.branch.name}</p>
                </div>
              </div>
            )}

            {/* Sales Rep */}
            {testDrive.salesRep && (
              <div className="flex items-start gap-2">
                <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium">Sales Rep</p>
                  <p className="text-xs text-muted-foreground">
                    {testDrive.salesRep.firstName} {testDrive.salesRep.lastName}
                  </p>
                </div>
              </div>
            )}

            {/* Timing Details */}
            <div className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-medium">Timing</p>
                <p className="text-xs text-muted-foreground">
                  {format(startTime, 'EEEE, MMMM d, yyyy')}
                  <br />
                  {format(startTime, 'h:mm a')} - {format(parseISO(testDrive.endTime), 'h:mm a')} ({testDrive.duration}{' '}
                  min)
                </p>
              </div>
            </div>

            {/* Legal Compliance Status */}
            <div className="flex items-start gap-2">
              <FileText className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-medium">Legal Compliance</p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {/* License Status */}
                  {testDrive.licenseNumber ? (
                    <Badge variant="outline" className="text-[9px] border-green-300 text-green-600">
                      License: {testDrive.licenseCode || 'N/A'}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[9px] border-orange-300 text-orange-600">
                      No License
                    </Badge>
                  )}
                  {/* Indemnity Status */}
                  {testDrive.indemnityAccepted ? (
                    <Badge variant="outline" className="text-[9px] border-green-300 text-green-600">
                      Indemnity Signed
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[9px] border-orange-300 text-orange-600">
                      No Indemnity
                    </Badge>
                  )}
                  {/* Learner's License Warning */}
                  {testDrive.isLearnerLicense && (
                    <Badge variant="outline" className="text-[9px] border-yellow-300 text-yellow-600">
                      Learner's License
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Linked Deal */}
            {testDrive.deal && (
              <div className="flex items-start gap-2">
                <FileText className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium">Linked Deal</p>
                  <Link to={`/deals/${testDrive.dealId}`} className="text-xs text-primary hover:underline">
                    {testDrive.deal.name}
                  </Link>
                </div>
              </div>
            )}

            {/* Guest Notes */}
            {testDrive.guestNotes && (
              <div className="text-xs text-muted-foreground bg-muted/50 rounded p-2">
                <p className="font-medium text-foreground mb-1">Customer Notes</p>
                {testDrive.guestNotes}
              </div>
            )}

            {/* Internal Notes */}
            {testDrive.internalNotes && (
              <div className="text-xs text-muted-foreground bg-muted/50 rounded p-2">
                <p className="font-medium text-foreground mb-1">Internal Notes</p>
                {testDrive.internalNotes}
              </div>
            )}

            {/* Outcome (for completed) */}
            {testDrive.outcome && (
              <div className="text-xs text-muted-foreground bg-green-50 dark:bg-green-900/20 rounded p-2 border border-green-200 dark:border-green-800">
                <p className="font-medium text-green-700 dark:text-green-400 mb-1">Outcome</p>
                {testDrive.outcome}
              </div>
            )}

            {/* Cancellation Reason */}
            {testDrive.status === 'CANCELLED' && testDrive.cancellationReason && (
              <div className="text-xs text-muted-foreground bg-red-50 dark:bg-red-900/20 rounded p-2 border border-red-200 dark:border-red-800">
                <p className="font-medium text-red-700 dark:text-red-400 mb-1">Cancellation Reason</p>
                {testDrive.cancellationReason}
              </div>
            )}

            {/* Actions for Scheduled Test Drives */}
            {isScheduled && (
              <div className="flex items-center gap-2 pt-2 border-t">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={(e) => {
                    e.stopPropagation()
                    onComplete(testDrive)
                  }}
                >
                  <CheckCircle2 className="h-3 w-3 mr-1 text-green-600" />
                  Complete
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={(e) => {
                    e.stopPropagation()
                    onMarkNoShow(testDrive)
                  }}
                >
                  <AlertTriangle className="h-3 w-3 mr-1 text-orange-600" />
                  No-Show
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs text-destructive hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation()
                    onCancel(testDrive)
                  }}
                >
                  <XCircle className="h-3 w-3 mr-1" />
                  Cancel
                </Button>
              </div>
            )}

            {/* View Full Details Link */}
            <Link
              to={`/vehicles/${testDrive.vehicleId}?tab=test-drives`}
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              View on vehicle
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * TestDrivesTab
 *
 * Main tab component for displaying contact's test drives.
 * Groups by status and provides quick actions.
 */
export function TestDrivesTab({ contactId, onScheduleTestDrive }: TestDrivesTabProps) {
  // Fetch test drives for this contact
  const { data, isLoading, error } = useContactTestDrives(contactId)

  // Mutations for test drive actions
  const completeMutation = useCompleteTestDrive()
  const markNoShowMutation = useMarkNoShow()
  const cancelMutation = useCancelTestDrive()

  // Cancel dialog state
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [selectedTestDrive, setSelectedTestDrive] = useState<TestDrive | null>(null)
  const [cancelReason, setCancelReason] = useState('')

  // Track expanded cards
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set())

  const toggleCard = (id: string) => {
    setExpandedCards((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  // Group test drives by status
  const testDrives = data?.data || []

  // Upcoming: scheduled and in the future
  const upcomingDrives = testDrives.filter((td) => td.status === 'SCHEDULED' && isFuture(parseISO(td.startTime)))

  // Past Due: scheduled but in the past (needs action)
  const pastDueDrives = testDrives.filter((td) => td.status === 'SCHEDULED' && isPast(parseISO(td.startTime)))

  // Completed
  const completedDrives = testDrives.filter((td) => td.status === 'COMPLETED')

  // Cancelled / No-Show
  const otherDrives = testDrives.filter(
    (td) => td.status === 'CANCELLED' || td.status === 'NO_SHOW' || td.status === 'RESCHEDULED'
  )

  // Action handlers
  const handleComplete = async (testDrive: TestDrive) => {
    try {
      await completeMutation.mutateAsync({ id: testDrive.id })
      toast.success('Test drive marked as completed')
    } catch {
      toast.error('Failed to complete test drive')
    }
  }

  const handleMarkNoShow = async (testDrive: TestDrive) => {
    try {
      await markNoShowMutation.mutateAsync(testDrive.id)
      toast.success('Test drive marked as no-show')
    } catch {
      toast.error('Failed to mark no-show')
    }
  }

  const handleCancelClick = (testDrive: TestDrive) => {
    setSelectedTestDrive(testDrive)
    setCancelReason('')
    setCancelDialogOpen(true)
  }

  const handleCancelConfirm = async () => {
    if (!selectedTestDrive || !cancelReason.trim()) return

    try {
      await cancelMutation.mutateAsync({
        id: selectedTestDrive.id,
        data: { reason: cancelReason },
      })
      toast.success('Test drive cancelled')
      setCancelDialogOpen(false)
      setSelectedTestDrive(null)
    } catch {
      toast.error('Failed to cancel test drive')
    }
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <AlertTriangle className="h-10 w-10 text-destructive/50 mb-3" />
        <h3 className="text-sm font-medium">Failed to load test drives</h3>
        <p className="text-xs text-muted-foreground mt-1">Please try refreshing the page</p>
      </div>
    )
  }

  // Empty state
  if (testDrives.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Calendar className="h-10 w-10 text-muted-foreground/50 mb-3" />
        <h3 className="text-sm font-medium">No test drives yet</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">Schedule a test drive to get started</p>
        {onScheduleTestDrive && (
          <Button size="sm" onClick={onScheduleTestDrive}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Schedule Test Drive
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="p-4 space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-3">
        <div className="rounded-lg border p-3 text-center">
          <p className="text-xs text-muted-foreground">Upcoming</p>
          <p className="text-lg font-semibold text-blue-600">{upcomingDrives.length}</p>
        </div>
        <div
          className={cn(
            'rounded-lg border p-3 text-center',
            pastDueDrives.length > 0 && 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800'
          )}
        >
          <p className="text-xs text-muted-foreground">Past Due</p>
          <p className={cn('text-lg font-semibold', pastDueDrives.length > 0 ? 'text-orange-600' : '')}>
            {pastDueDrives.length}
          </p>
        </div>
        <div className="rounded-lg border p-3 text-center bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
          <p className="text-xs text-green-600 dark:text-green-400">Completed</p>
          <p className="text-lg font-semibold text-green-700 dark:text-green-300">{completedDrives.length}</p>
        </div>
        <div className="rounded-lg border p-3 text-center">
          <p className="text-xs text-muted-foreground">Other</p>
          <p className="text-lg font-semibold">{otherDrives.length}</p>
        </div>
      </div>

      {/* Schedule Button */}
      {onScheduleTestDrive && (
        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={onScheduleTestDrive}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Schedule Test Drive
          </Button>
        </div>
      )}

      {/* Past Due Test Drives (Priority) */}
      {pastDueDrives.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-orange-600 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            Needs Action ({pastDueDrives.length})
          </h3>
          <div className="space-y-2">
            {pastDueDrives.map((testDrive) => (
              <TestDriveCard
                key={testDrive.id}
                testDrive={testDrive}
                onComplete={handleComplete}
                onMarkNoShow={handleMarkNoShow}
                onCancel={handleCancelClick}
                isExpanded={expandedCards.has(testDrive.id)}
                onToggle={() => toggleCard(testDrive.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Test Drives */}
      {upcomingDrives.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Upcoming ({upcomingDrives.length})
          </h3>
          <div className="space-y-2">
            {upcomingDrives.map((testDrive) => (
              <TestDriveCard
                key={testDrive.id}
                testDrive={testDrive}
                onComplete={handleComplete}
                onMarkNoShow={handleMarkNoShow}
                onCancel={handleCancelClick}
                isExpanded={expandedCards.has(testDrive.id)}
                onToggle={() => toggleCard(testDrive.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Completed Test Drives */}
      {completedDrives.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Completed ({completedDrives.length})
          </h3>
          <div className="space-y-2">
            {completedDrives.map((testDrive) => (
              <TestDriveCard
                key={testDrive.id}
                testDrive={testDrive}
                onComplete={handleComplete}
                onMarkNoShow={handleMarkNoShow}
                onCancel={handleCancelClick}
                isExpanded={expandedCards.has(testDrive.id)}
                onToggle={() => toggleCard(testDrive.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Other (Cancelled, No-Show, Rescheduled) */}
      {otherDrives.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Other ({otherDrives.length})
          </h3>
          <div className="space-y-2">
            {otherDrives.map((testDrive) => (
              <TestDriveCard
                key={testDrive.id}
                testDrive={testDrive}
                onComplete={handleComplete}
                onMarkNoShow={handleMarkNoShow}
                onCancel={handleCancelClick}
                isExpanded={expandedCards.has(testDrive.id)}
                onToggle={() => toggleCard(testDrive.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Cancel Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Test Drive</DialogTitle>
            <DialogDescription>Please provide a reason for cancellation.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedTestDrive && selectedTestDrive.vehicle && (
              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <p className="font-medium">
                  {selectedTestDrive.vehicle.year} {selectedTestDrive.vehicle.make} {selectedTestDrive.vehicle.model}
                </p>
                <p className="text-muted-foreground">
                  {format(parseISO(selectedTestDrive.startTime), 'MMM d, yyyy at h:mm a')}
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="cancelReason">Cancellation Reason</Label>
              <Input
                id="cancelReason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Customer requested reschedule"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
              Keep Booking
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelConfirm}
              disabled={!cancelReason.trim() || cancelMutation.isPending}
            >
              {cancelMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Cancelling...
                </>
              ) : (
                'Cancel Test Drive'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
