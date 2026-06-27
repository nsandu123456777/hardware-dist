import { useState } from 'react'
import { format, parseISO, startOfWeek, endOfWeek, addWeeks, subWeeks, isToday, isSameDay } from 'date-fns'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Link2,
  Plus,
  Settings,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import { cn } from '@/utils/cn'
import {
  useTestDrives,
  useCompleteTestDrive,
  useMarkNoShow,
  useCancelTestDrive,
  useUpdateTestDrive,
} from '@/hooks/api/useTestDrives'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useAuthStore } from '@/store/auth'
import type { TestDrive, TestDriveStatus } from '@/types/test-drive'
import { toast } from 'sonner'
import { NewTestDriveDialog } from '@/components/test-drive/NewTestDriveDialog'
import { CopyTestDriveLinkDialog } from '@/components/test-drive/CopyTestDriveLinkDialog'
import { TestDriveDetailPanel } from '@/components/test-drive/TestDriveDetailPanel'
import { TestDriveSettingsDialog } from '@/components/test-drive/TestDriveSettingsDialog'

const STATUS_OPTIONS: { value: TestDriveStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'NO_SHOW', label: 'No Show' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export default function TestDrives() {
  const navigate = useNavigate()
  const currentUser = useAuthStore((state) => state.user)
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [selectedStatus, setSelectedStatus] = useState<TestDriveStatus | 'all'>('all')

  // Branch filter with smart defaults:
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const {
    branchId: selectedBranchId,
    selectValue: branchSelectValue,
    handleSelectChange: handleBranchChange,
  } = useBranchFilter()
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [newTestDriveOpen, setNewTestDriveOpen] = useState(false)
  const [copyLinkDialogOpen, setCopyLinkDialogOpen] = useState(false)
  const [selectedTestDrive, setSelectedTestDrive] = useState<TestDrive | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(false)

  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 })

  const { data: branchesData } = useBranches({ page: 1, limit: 100 })
  const { data: teamMembersData } = useTeamMembers()

  const { data, isLoading } = useTestDrives({
    branchId: selectedBranchId,
    status: selectedStatus !== 'all' ? selectedStatus : undefined,
    startDate: weekStart.toISOString(),
    endDate: weekEnd.toISOString(),
    limit: 100,
    sortBy: 'startTime',
    sortOrder: 'asc',
  })

  const completeMutation = useCompleteTestDrive()
  const markNoShowMutation = useMarkNoShow()
  const cancelMutation = useCancelTestDrive()
  const updateMutation = useUpdateTestDrive()

  const branches = branchesData?.data || []
  const testDrives = data?.data || []
  const teamMembers = teamMembersData?.members || []

  // Generate days of the week
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(weekStart)
    date.setDate(date.getDate() + i)
    return date
  })

  // Group test drives by day
  const testDrivesByDay = weekDays.map((day) => ({
    date: day,
    testDrives: testDrives.filter((td) => isSameDay(parseISO(td.startTime), day)),
  }))

  const handlePrevWeek = () => setWeekStart(subWeeks(weekStart, 1))
  const handleNextWeek = () => setWeekStart(addWeeks(weekStart, 1))
  const handleToday = () => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))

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

  const handleTestDriveClick = (testDrive: TestDrive) => {
    setSelectedTestDrive(testDrive)
    setIsDetailPanelOpen(true)
  }

  const handleCloseDetailPanel = () => {
    setIsDetailPanelOpen(false)
    // Small delay before clearing selected test drive to allow panel close animation
    setTimeout(() => setSelectedTestDrive(null), 200)
  }

  const handleCancelClick = (testDrive: TestDrive) => {
    setSelectedTestDrive(testDrive)
    setCancelReason('')
    setCancelDialogOpen(true)
  }

  const handleAssignSalesRep = async (testDrive: TestDrive, salesRepId: string | null) => {
    try {
      await updateMutation.mutateAsync({
        id: testDrive.id,
        data: { salesRepId: salesRepId || undefined },
      })
      toast.success(salesRepId ? 'Sales rep assigned' : 'Sales rep unassigned')
    } catch {
      toast.error('Failed to update sales rep')
    }
  }

  const handleMessageGuest = (testDrive: TestDrive) => {
    if (testDrive.contact) {
      // Navigate to inbox with contact filter
      navigate(`/inbox?contactId=${testDrive.contact.id}`)
    }
  }

  const handleCancelConfirm = async () => {
    if (!selectedTestDrive || !cancelReason) return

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

  return (
    <PageContainer className="space-y-4">
      <div className="flex items-center justify-between">
        <PageTitle title="Test Drives" description="Manage test drive bookings across all branches" />
        <div className="flex items-center gap-2">
          {/* Settings - use first branch if 'all' selected, or the selected branch */}
          <TestDriveSettingsDialog
            branchId={selectedBranchId || branches[0]?.id || ''}
            trigger={
              <Button variant="outline" size="sm" disabled={branches.length === 0}>
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
            }
          />
          <Button variant="outline" size="sm" onClick={() => setCopyLinkDialogOpen(true)}>
            <Link2 className="h-4 w-4 mr-2" />
            Copy Link
          </Button>
          <Button size="sm" onClick={() => setNewTestDriveOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Test Drive
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Week Navigation */}
        <div className="flex items-center gap-1 border rounded-lg p-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handlePrevWeek}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleToday}>
            Today
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleNextWeek}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <span className="text-sm font-medium">
          {format(weekStart, 'MMM d')} - {format(weekEnd, 'MMM d, yyyy')}
        </span>

        <div className="flex-1" />

        {/* Branch Filter - defaults to user's primary branch for non-corporate users */}
        {branches.length > 1 && (
          <Select value={branchSelectValue} onValueChange={handleBranchChange}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Status Filter */}
        <Select value={selectedStatus} onValueChange={(v) => setSelectedStatus(v as TestDriveStatus | 'all')}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Week View */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-2">
          {testDrivesByDay.map(({ date, testDrives: dayTestDrives }) => (
            <div
              key={date.toISOString()}
              className={cn('rounded-lg border min-h-[400px]', isToday(date) && 'border-primary/50 bg-primary/5')}
            >
              {/* Day Header */}
              <div className={cn('p-2 border-b text-center', isToday(date) && 'bg-primary/10')}>
                <p className="text-xs text-muted-foreground">{format(date, 'EEE')}</p>
                <p className={cn('text-lg font-semibold', isToday(date) && 'text-primary')}>{format(date, 'd')}</p>
              </div>

              {/* Day Content */}
              <div className="p-1.5 space-y-1.5">
                {dayTestDrives.length === 0 ? (
                  <div className="text-center py-8">
                    <Calendar className="h-6 w-6 mx-auto text-muted-foreground/30" />
                  </div>
                ) : (
                  dayTestDrives.map((testDrive) => (
                    <TestDriveSlot
                      key={testDrive.id}
                      testDrive={testDrive}
                      onClick={handleTestDriveClick}
                      onComplete={handleComplete}
                      onMarkNoShow={handleMarkNoShow}
                      onCancel={handleCancelClick}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cancel Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Test Drive</DialogTitle>
            <DialogDescription>Please provide a reason for cancellation. The guest will be notified.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedTestDrive && (
              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <p className="font-medium">{selectedTestDrive.guestName}</p>
                <p className="text-muted-foreground">{selectedTestDrive.guestEmail}</p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="cancelReason">Cancellation Reason</Label>
              <Input
                id="cancelReason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Vehicle no longer available"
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
              disabled={!cancelReason || cancelMutation.isPending}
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

      {/* New Test Drive Dialog */}
      <NewTestDriveDialog
        open={newTestDriveOpen}
        onOpenChange={setNewTestDriveOpen}
        onSuccess={() => {
          // Refresh test drives list
        }}
      />

      {/* Copy Link Dialog */}
      <CopyTestDriveLinkDialog open={copyLinkDialogOpen} onOpenChange={setCopyLinkDialogOpen} />

      {/* Test Drive Detail Panel */}
      <TestDriveDetailPanel
        testDrive={selectedTestDrive}
        open={isDetailPanelOpen}
        onClose={handleCloseDetailPanel}
        onCancel={handleCancelClick}
        onMarkComplete={handleComplete}
        onMarkNoShow={handleMarkNoShow}
        onAssignSalesRep={handleAssignSalesRep}
        onMessageGuest={handleMessageGuest}
        teamMembers={teamMembers}
        currentUserId={currentUser?.id}
        isUpdating={completeMutation.isPending || markNoShowMutation.isPending || updateMutation.isPending}
      />
    </PageContainer>
  )
}

function TestDriveSlot({
  testDrive,
  onClick,
  onComplete,
  onMarkNoShow,
  onCancel,
}: {
  testDrive: TestDrive
  onClick: (td: TestDrive) => void
  onComplete: (td: TestDrive) => void
  onMarkNoShow: (td: TestDrive) => void
  onCancel: (td: TestDrive) => void
}) {
  const startTime = parseISO(testDrive.startTime)

  const statusColor =
    testDrive.status === 'SCHEDULED'
      ? 'bg-blue-500'
      : testDrive.status === 'COMPLETED'
        ? 'bg-green-500'
        : testDrive.status === 'NO_SHOW'
          ? 'bg-orange-500'
          : testDrive.status === 'CANCELLED'
            ? 'bg-red-500'
            : 'bg-gray-500'

  return (
    <div
      className="group relative rounded-md border bg-card p-2 hover:bg-muted/50 transition-colors cursor-pointer"
      onClick={() => onClick(testDrive)}
    >
      {/* Status indicator */}
      <div className={cn('absolute left-0 top-0 bottom-0 w-1 rounded-l-md', statusColor)} />

      <div className="pl-2">
        {/* Time */}
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span>{format(startTime, 'HH:mm')}</span>
          <span>({testDrive.duration}m)</span>
        </div>

        {/* Guest */}
        <p className="text-sm font-medium truncate">{testDrive.guestName}</p>

        {/* Vehicle */}
        {testDrive.vehicle && (
          <p className="text-xs text-muted-foreground truncate">
            {testDrive.vehicle.make} {testDrive.vehicle.model}
          </p>
        )}

        {/* Actions (only for scheduled) */}
        {testDrive.status === 'SCHEDULED' && (
          <div className="flex gap-1 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation()
                onComplete(testDrive)
              }}
              title="Mark Completed"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation()
                onMarkNoShow(testDrive)
              }}
              title="Mark No-Show"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-orange-600" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation()
                onCancel(testDrive)
              }}
              title="Cancel"
            >
              <XCircle className="h-3.5 w-3.5 text-red-600" />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
