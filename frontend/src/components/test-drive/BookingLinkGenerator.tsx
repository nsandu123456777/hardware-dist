/**
 * BookingLinkGenerator
 *
 * Generates shareable booking links for test drives.
 * Used in the Vehicle Detail page to create public booking URLs.
 *
 * Supports two booking flows:
 * - Flow B (Rep Link): Sales rep generates a link to share with customer
 * - Flow D (Inbox Sent): Link sent via inbox conversation, auto-assigns to sender
 *
 * Features:
 * - Generate unique booking URLs with expiration
 * - Copy link to clipboard
 * - Show link history (optional)
 * - Assignment preview (which rep will be assigned)
 *
 * Part of Phase 3 (Internal UI) of the Test Drive Scheduler Integration.
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Section 6.2 (Vehicle Detail Page Integration)
 */

import { useState } from 'react'
import { Copy, ExternalLink, Link2, Loader2, Share2, User, Clock, CheckCircle2, Calendar } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  useGenerateBookingLink,
  useAssignmentPreview,
  type BookingLinkResponse,
} from '@/hooks/api/useTestDriveScheduler'

// ============================================================================
// Props Interface
// ============================================================================

interface BookingLinkGeneratorProps {
  /** Vehicle ID to generate booking link for */
  vehicleId: string
  /** Branch ID for the vehicle's branch */
  branchId: string
  /** Vehicle info for display */
  vehicle: {
    stockNumber: string
    make: string
    model: string
    year: number
  }
  /** External control: whether dialog is open (controlled mode) */
  open?: boolean
  /** External control: callback when dialog open state changes */
  onOpenChange?: (open: boolean) => void
  /** Hide the trigger button (dialog only - useful when triggered externally) */
  hideTrigger?: boolean
  /** Button variant */
  variant?: 'default' | 'outline' | 'ghost' | 'secondary'
  /** Button size */
  size?: 'default' | 'sm' | 'icon'
  /** Additional class name */
  className?: string
}

// ============================================================================
// Sub-Components
// ============================================================================

/**
 * LinkDisplay - shows the generated link with copy/open buttons
 */
function LinkDisplay({ link, onCopy }: { link: BookingLinkResponse; onCopy: () => void }) {
  return (
    <div className="rounded-lg border p-4 space-y-3">
      {/* Link URL */}
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Booking Link</Label>
        <div className="flex items-center gap-2">
          <code className="flex-1 text-xs bg-muted px-2 py-1.5 rounded truncate font-mono">{link.url}</code>
          <Button size="icon" variant="outline" className="h-8 w-8 shrink-0" onClick={onCopy}>
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="outline" className="h-8 w-8 shrink-0" asChild>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      </div>

      {/* Vehicle Info */}
      <div className="flex items-center gap-2 text-sm">
        <Calendar className="h-4 w-4 text-muted-foreground" />
        <span>
          {link.vehicle.year} {link.vehicle.make} {link.vehicle.model}
        </span>
        <span className="text-muted-foreground">({link.vehicle.stockNumber})</span>
      </div>

      {/* Expiration */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5" />
        <span>Expires: {format(parseISO(link.expiresAt), 'MMM d, yyyy h:mm a')}</span>
      </div>

      {/* Assigned Rep (if any) */}
      {link.assignedRepId && (
        <div className="flex items-center gap-2 text-xs">
          <User className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Bookings will be assigned to you</span>
        </div>
      )}
    </div>
  )
}

/**
 * AssignmentPreviewBadge - shows which rep will be assigned
 */
function AssignmentPreviewBadge({ branchId }: { branchId: string }) {
  const { data, isLoading } = useAssignmentPreview(branchId)

  if (isLoading) {
    return (
      <Badge variant="outline" className="text-xs">
        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
        Loading...
      </Badge>
    )
  }

  if (!data) {
    return null
  }

  if (data.rep) {
    return (
      <Badge variant="secondary" className="text-xs">
        <User className="h-3 w-3 mr-1" />
        Will assign to: {data.rep.firstName} {data.rep.lastName}
        <span className="text-muted-foreground ml-1">({data.strategy})</span>
      </Badge>
    )
  }

  return (
    <Badge variant="outline" className="text-xs text-muted-foreground">
      {data.strategy === 'manual' ? 'Manual assignment' : 'No reps available'}
    </Badge>
  )
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * BookingLinkGenerator
 *
 * Button + Dialog for generating shareable test drive booking links.
 * Supports both rep-generated links and inbox-sent links.
 */
export function BookingLinkGenerator({
  vehicleId,
  branchId,
  vehicle,
  open,
  onOpenChange,
  hideTrigger = false,
  variant = 'outline',
  size = 'sm',
  className,
}: BookingLinkGeneratorProps) {
  // Internal state for uncontrolled mode
  const [internalOpen, setInternalOpen] = useState(false)

  // Determine if we're in controlled or uncontrolled mode
  const isControlled = open !== undefined
  const dialogOpen = isControlled ? open : internalOpen
  const setDialogOpen = isControlled ? onOpenChange || (() => {}) : setInternalOpen

  const [assignToSender, setAssignToSender] = useState(false)
  const [expiresInDays, setExpiresInDays] = useState('7')
  const [generatedLink, setGeneratedLink] = useState<BookingLinkResponse | null>(null)

  const generateLinkMutation = useGenerateBookingLink()

  // Handle link generation
  const handleGenerate = async () => {
    try {
      const result = await generateLinkMutation.mutateAsync({
        vehicleId,
        branchId,
        assignToSender,
        expiresInDays: parseInt(expiresInDays, 10),
      })
      setGeneratedLink(result)
      toast.success('Booking link generated')
    } catch {
      toast.error('Failed to generate booking link')
    }
  }

  // Handle copy to clipboard
  const handleCopy = () => {
    if (generatedLink) {
      navigator.clipboard.writeText(generatedLink.url)
      toast.success('Link copied to clipboard')
    }
  }

  // Reset state when dialog closes
  const handleDialogChange = (open: boolean) => {
    setDialogOpen(open)
    if (!open) {
      setGeneratedLink(null)
      setAssignToSender(false)
      setExpiresInDays('7')
    }
  }

  // Button to trigger the dialog
  const triggerButton = (
    <Button variant={variant} size={size} className={cn('gap-1.5', className)} onClick={() => setDialogOpen(true)}>
      <Link2 className="h-3.5 w-3.5" />
      {size !== 'icon' && 'Generate Booking Link'}
    </Button>
  )

  return (
    <>
      {!hideTrigger && triggerButton}

      <Dialog open={dialogOpen} onOpenChange={handleDialogChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="h-4 w-4" />
              Generate Booking Link
            </DialogTitle>
            <DialogDescription>
              Create a shareable link for customers to book a test drive for this vehicle.
            </DialogDescription>
          </DialogHeader>

          {!generatedLink ? (
            <>
              {/* Vehicle Info */}
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-sm font-medium">
                  {vehicle.year} {vehicle.make} {vehicle.model}
                </p>
                <p className="text-xs text-muted-foreground font-mono">{vehicle.stockNumber}</p>
              </div>

              {/* Options */}
              <div className="space-y-4">
                {/* Assign to sender toggle */}
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="assignToSender" className="text-sm font-medium">
                      Assign bookings to me
                    </Label>
                    <p className="text-xs text-muted-foreground">All bookings from this link will be assigned to you</p>
                  </div>
                  <Switch id="assignToSender" checked={assignToSender} onCheckedChange={setAssignToSender} />
                </div>

                {/* Link expiration */}
                <div className="space-y-2">
                  <Label htmlFor="expiresIn" className="text-sm font-medium">
                    Link expires in
                  </Label>
                  <Select value={expiresInDays} onValueChange={setExpiresInDays}>
                    <SelectTrigger id="expiresIn">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 day</SelectItem>
                      <SelectItem value="3">3 days</SelectItem>
                      <SelectItem value="7">7 days</SelectItem>
                      <SelectItem value="14">14 days</SelectItem>
                      <SelectItem value="30">30 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Assignment preview (when not assigning to sender) */}
                {!assignToSender && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Auto-assignment</Label>
                    <AssignmentPreviewBadge branchId={branchId} />
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleGenerate} disabled={generateLinkMutation.isPending}>
                  {generateLinkMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4 mr-2" />
                      Generate Link
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              {/* Success state - show generated link */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-medium">Link Generated</span>
                </div>

                <LinkDisplay link={generatedLink} onCopy={handleCopy} />
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Close
                </Button>
                <Button onClick={handleCopy}>
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Link
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

// ============================================================================
// Exports
// ============================================================================

export default BookingLinkGenerator
