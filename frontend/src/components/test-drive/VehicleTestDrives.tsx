import { useState } from 'react'
import { Calendar, Plus, Loader2 } from 'lucide-react'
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
import { cn } from '@/utils/cn'
import {
  useVehicleTestDrives,
  useCompleteTestDrive,
  useMarkNoShow,
  useCancelTestDrive,
} from '@/hooks/api/useTestDrives'
import { TestDriveCard } from './TestDriveCard'
import { TestDriveBookingDialog } from './TestDriveBookingDialog'
import type { TestDrive } from '@/types/test-drive'
import { toast } from 'sonner'

interface Vehicle {
  id: string
  stockNumber: string
  make: string
  model: string
  year: number
  variant?: string | null
  branch?: {
    id: string
    name: string
  }
}

interface VehicleTestDrivesProps {
  vehicle: Vehicle
  className?: string
}

export function VehicleTestDrives({ vehicle, className }: VehicleTestDrivesProps) {
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [selectedTestDrive, setSelectedTestDrive] = useState<TestDrive | null>(null)
  const [cancelReason, setCancelReason] = useState('')

  const { data: testDrives, isLoading } = useVehicleTestDrives(vehicle.id)
  const completeMutation = useCompleteTestDrive()
  const markNoShowMutation = useMarkNoShow()
  const cancelMutation = useCancelTestDrive()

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

  // Separate upcoming vs past test drives
  const now = new Date()
  const upcoming = testDrives?.filter((td) => td.status === 'SCHEDULED' && new Date(td.startTime) > now) || []
  const past = testDrives?.filter((td) => td.status !== 'SCHEDULED' || new Date(td.startTime) <= now) || []

  return (
    <div className={cn('rounded-lg border', className)}>
      <div className="p-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Test Drives</h3>
          </div>
          <Button size="sm" onClick={() => setBookingDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Book Test Drive
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : testDrives?.length === 0 ? (
        <div className="p-8 text-center text-sm text-muted-foreground">
          <Calendar className="h-10 w-10 mx-auto mb-3 opacity-50" />
          <p>No test drives scheduled for this vehicle</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setBookingDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Book First Test Drive
          </Button>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          {/* Upcoming */}
          {upcoming.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Upcoming</h4>
              <div className="space-y-2">
                {upcoming.map((testDrive) => (
                  <TestDriveCard
                    key={testDrive.id}
                    testDrive={testDrive}
                    showVehicle={false}
                    onComplete={handleComplete}
                    onMarkNoShow={handleMarkNoShow}
                    onCancel={handleCancelClick}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Past */}
          {past.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">History</h4>
              <div className="space-y-2">
                {past.slice(0, 5).map((testDrive) => (
                  <TestDriveCard key={testDrive.id} testDrive={testDrive} showVehicle={false} compact />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Booking Dialog */}
      <TestDriveBookingDialog vehicle={vehicle} open={bookingDialogOpen} onOpenChange={setBookingDialogOpen} />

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
    </div>
  )
}
