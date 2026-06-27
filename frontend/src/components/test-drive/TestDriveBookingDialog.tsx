import { useState, useEffect } from 'react'
import { format, addDays, parseISO, startOfDay } from 'date-fns'
import { Calendar, Clock, Loader2, User, Mail, Phone, Car } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/utils/cn'
import { useAvailableSlots, useCreateTestDrive } from '@/hooks/api/useTestDrives'
import { TEST_DRIVE_DURATIONS } from '@/types/test-drive'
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

interface TestDriveBookingDialogProps {
  vehicle: Vehicle
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  contactId?: string
  dealId?: string
}

export function TestDriveBookingDialog({
  vehicle,
  open,
  onOpenChange,
  onSuccess,
  contactId,
  dealId,
}: TestDriveBookingDialogProps) {
  const [step, setStep] = useState<'datetime' | 'guest'>('datetime')
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [duration, setDuration] = useState(60)
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [guestNotes, setGuestNotes] = useState('')
  const [internalNotes, setInternalNotes] = useState('')

  const { data: slots, isLoading: slotsLoading } = useAvailableSlots(
    vehicle.id,
    selectedDate ? format(selectedDate, 'yyyy-MM-dd') : undefined,
    duration
  )

  const createMutation = useCreateTestDrive()

  // Reset form when dialog opens/closes
  useEffect(() => {
    if (open) {
      setStep('datetime')
      setSelectedDate(null)
      setSelectedSlot(null)
      setDuration(60)
      setGuestName('')
      setGuestEmail('')
      setGuestPhone('')
      setGuestNotes('')
      setInternalNotes('')
    }
  }, [open])

  // Generate next 14 days for date selection
  const dateOptions = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i + 1))

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date)
    setSelectedSlot(null)
  }

  const handleContinue = () => {
    if (selectedSlot) {
      setStep('guest')
    }
  }

  const handleBack = () => {
    setStep('datetime')
  }

  const handleSubmit = async () => {
    if (!selectedSlot || !vehicle.branch) return

    try {
      await createMutation.mutateAsync({
        branchId: vehicle.branch.id,
        vehicleId: vehicle.id,
        startTime: selectedSlot,
        duration,
        contactId,
        dealId,
        guestName,
        guestEmail,
        guestPhone: guestPhone || undefined,
        guestNotes: guestNotes || undefined,
        internalNotes: internalNotes || undefined,
      })
      toast.success('Test drive booked successfully')
      onOpenChange(false)
      onSuccess?.()
    } catch {
      toast.error('Failed to book test drive')
    }
  }

  const vehicleTitle = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Book Test Drive</DialogTitle>
          <DialogDescription>
            <span className="flex items-center gap-2">
              <Car className="h-4 w-4" />
              {vehicleTitle}
              <span className="font-mono text-xs text-muted-foreground">({vehicle.stockNumber})</span>
            </span>
          </DialogDescription>
        </DialogHeader>

        {step === 'datetime' ? (
          <div className="space-y-4">
            {/* Duration Selection */}
            <div className="space-y-2">
              <Label>Duration</Label>
              <Select value={duration.toString()} onValueChange={(v) => setDuration(Number(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TEST_DRIVE_DURATIONS.map((d) => (
                    <SelectItem key={d} value={d.toString()}>
                      {d} minutes
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date Selection */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Select Date
              </Label>
              <div className="grid grid-cols-7 gap-1">
                {dateOptions.map((date) => {
                  const isSelected = selectedDate && startOfDay(date).getTime() === startOfDay(selectedDate).getTime()
                  const isWeekend = date.getDay() === 0 || date.getDay() === 6
                  return (
                    <button
                      key={date.toISOString()}
                      type="button"
                      onClick={() => handleDateSelect(date)}
                      className={cn(
                        'flex flex-col items-center p-2 rounded-md text-xs transition-colors',
                        isSelected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
                        isWeekend && !isSelected && 'text-muted-foreground'
                      )}
                    >
                      <span className="font-medium">{format(date, 'EEE')}</span>
                      <span className="text-lg font-semibold">{format(date, 'd')}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Time Slots */}
            {selectedDate && (
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Available Times
                </Label>
                {slotsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : !slots || slots.length === 0 ? (
                  <div className="text-center py-8 text-sm text-muted-foreground">No available times on this date</div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                    {slots.map((slot) => {
                      const time = parseISO(slot.start)
                      const isSelected = selectedSlot === slot.start
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          onClick={() => setSelectedSlot(slot.start)}
                          className={cn(
                            'p-2 rounded-md text-xs font-medium transition-colors',
                            isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'
                          )}
                        >
                          {format(time, 'HH:mm')}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Guest Info */}
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="guestName" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Guest Name *
                </Label>
                <Input
                  id="guestName"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="John Smith"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guestEmail" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Email Address *
                </Label>
                <Input
                  id="guestEmail"
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="john@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guestPhone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Phone (optional)
                </Label>
                <Input
                  id="guestPhone"
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="+27 12 345 6789"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guestNotes">Guest Notes (optional)</Label>
                <Textarea
                  id="guestNotes"
                  value={guestNotes}
                  onChange={(e) => setGuestNotes(e.target.value)}
                  placeholder="Any questions or requests from the guest..."
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="internalNotes">Internal Notes (optional)</Label>
                <Textarea
                  id="internalNotes"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Notes visible only to staff..."
                  rows={2}
                />
              </div>
            </div>

            {/* Selected Slot Summary */}
            {selectedSlot && (
              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <p className="font-medium">Booking Summary</p>
                <p className="text-muted-foreground">
                  {format(parseISO(selectedSlot), 'EEEE, MMMM d, yyyy')} at {format(parseISO(selectedSlot), 'HH:mm')} (
                  {duration} min)
                </p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {step === 'datetime' ? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button onClick={handleContinue} disabled={!selectedSlot}>
                Continue
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleBack}>
                Back
              </Button>
              <Button onClick={handleSubmit} disabled={!guestName || !guestEmail || createMutation.isPending}>
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Booking...
                  </>
                ) : (
                  'Book Test Drive'
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
