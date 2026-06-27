/**
 * SendBookingLinkDialog Component
 *
 * Allows user to select a meeting type and insert a booking link
 * into the message composer.
 */

import { useState } from 'react'
import { Check, Calendar, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/utils/cn'
import { useMeetingTypes, useBookingUrl, type MeetingType } from '@/hooks/api/useScheduler'

interface SendBookingLinkDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInsert: (text: string) => void
}

export function SendBookingLinkDialog({ open, onOpenChange, onInsert }: SendBookingLinkDialogProps) {
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null)
  const { data: meetingTypesData, isLoading } = useMeetingTypes({ isActive: true })
  const { getMeetingUrl, isReady: isBookingUrlReady } = useBookingUrl()

  const meetingTypes = meetingTypesData?.meetingTypes || []

  const generateBookingLink = (meetingType: MeetingType): string | null => {
    return getMeetingUrl(meetingType.slug)
  }

  const generateMessage = (meetingType: MeetingType): string | null => {
    const link = generateBookingLink(meetingType)
    if (!link) return null
    return `You can book a ${meetingType.name} with me here: ${link}`
  }

  const handleInsert = () => {
    const selectedType = meetingTypes.find((mt) => mt.id === selectedTypeId)
    if (!selectedType) return

    const message = generateMessage(selectedType)
    if (!message) return

    onInsert(message)
    onOpenChange(false)
    setSelectedTypeId(null)
  }

  const selectedType = meetingTypes.find((mt) => mt.id === selectedTypeId)
  const previewMessage = selectedType ? generateMessage(selectedType) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Send Booking Link
          </DialogTitle>
          <DialogDescription>Select a meeting type to share with this contact</DialogDescription>
        </DialogHeader>

        <div className="py-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : meetingTypes.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="h-10 w-10 mx-auto text-muted-foreground/50" />
              <p className="mt-2 text-sm text-muted-foreground">No meeting types configured.</p>
              <p className="text-xs text-muted-foreground mt-1">Create meeting types in Scheduler settings.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {meetingTypes.map((type) => (
                <div
                  key={type.id}
                  onClick={() => setSelectedTypeId(type.id)}
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
                    selectedTypeId === type.id ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                  )}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedTypeId(type.id)
                    }
                  }}
                >
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: type.color }} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{type.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {type.duration} min &bull; {type.locationType.replace('_', ' ')}
                    </p>
                  </div>
                  {selectedTypeId === type.id && <Check className="h-4 w-4 text-primary shrink-0" />}
                </div>
              ))}
            </div>
          )}

          {/* Preview */}
          {previewMessage && (
            <div className="mt-4 p-3 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground mb-1">Preview:</p>
              <p className="text-sm break-all">{previewMessage}</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleInsert} disabled={!selectedTypeId || !isBookingUrlReady}>
            Insert Link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
