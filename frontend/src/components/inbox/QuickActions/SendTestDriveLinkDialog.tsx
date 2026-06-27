/**
 * SendTestDriveLinkDialog Component
 *
 * Allows user to select a vehicle and generate a test drive booking link
 * to insert into the message composer (Flow D from TEST-DRIVE-SCHEDULER-INTEGRATION.md).
 *
 * Features:
 * - Vehicle search with make/model/year display
 * - Option to auto-assign test drive to sending user
 * - Link expiration configuration
 * - Preview of generated message
 *
 * @module components/inbox/QuickActions/SendTestDriveLinkDialog
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Flow D: Inbox Sent
 */

import { useState, useMemo } from 'react'
import { Check, Car, Loader2, Search, Calendar } from 'lucide-react'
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
import { Switch } from '@/components/ui/switch'
import { cn } from '@/utils/cn'
import { useVehicles } from '@/hooks/api/useVehicles'
import { useGenerateBookingLink } from '@/hooks/api/useTestDriveScheduler'
import { formatCurrency } from '@/lib/currency'
import type { Vehicle } from '@/types/vehicle'

// ============================================================================
// Types
// ============================================================================

interface SendTestDriveLinkDialogProps {
  /** Whether the dialog is open */
  open: boolean
  /** Callback when dialog open state changes */
  onOpenChange: (open: boolean) => void
  /** Callback to insert generated text into the message composer */
  onInsert: (text: string) => void
  /** Contact ID for context (optional) */
  contactId?: string | null
  /** Contact name for personalized message (optional) */
  contactName?: string
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Format vehicle info for display in list
 * @example "2024 BMW X5 xDrive40i"
 */
function formatVehicleTitle(vehicle: Vehicle): string {
  const parts = [vehicle.year.toString(), vehicle.make, vehicle.model]
  if (vehicle.variant) {
    parts.push(vehicle.variant)
  }
  return parts.join(' ')
}

/**
 * Format vehicle subtitle with stock number and price
 * @example "STK-12345 | R 450,000"
 */
function formatVehicleSubtitle(vehicle: Vehicle): string {
  const parts = [vehicle.stockNumber]
  if (vehicle.salePrice || vehicle.listPrice) {
    const price = vehicle.salePrice || vehicle.listPrice
    parts.push(formatCurrency(price!, vehicle.currency || 'ZAR'))
  }
  return parts.join(' | ')
}

// ============================================================================
// Component
// ============================================================================

export function SendTestDriveLinkDialog({
  open,
  onOpenChange,
  onInsert,
  contactId: _contactId,
  contactName,
}: SendTestDriveLinkDialogProps) {
  // --------------------------------------------------------------------------
  // State
  // --------------------------------------------------------------------------

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null)
  const [assignToMe, setAssignToMe] = useState(true)
  const [expiresInDays, setExpiresInDays] = useState(7)

  // --------------------------------------------------------------------------
  // Data Fetching
  // --------------------------------------------------------------------------

  // Fetch vehicles with search filter
  // Only fetch when dialog is open and there's a search query (or show recent)
  const { data: vehiclesData, isLoading: isLoadingVehicles } = useVehicles({
    search: searchQuery || undefined,
    status: 'IN_STOCK', // Only show available vehicles
    limit: 10,
  })

  const vehicles = useMemo(() => vehiclesData?.data || [], [vehiclesData?.data])

  // Booking link generation mutation
  const generateBookingLink = useGenerateBookingLink()

  // --------------------------------------------------------------------------
  // Computed Values
  // --------------------------------------------------------------------------

  // Filter vehicles based on search (client-side for quick filtering)
  const filteredVehicles = useMemo(() => {
    if (!searchQuery.trim()) return vehicles

    const query = searchQuery.toLowerCase()
    return vehicles.filter(
      (v) =>
        v.make.toLowerCase().includes(query) ||
        v.model.toLowerCase().includes(query) ||
        v.stockNumber.toLowerCase().includes(query) ||
        v.variant?.toLowerCase().includes(query) ||
        v.year.toString().includes(query)
    )
  }, [vehicles, searchQuery])

  // Generate preview message
  const previewMessage = useMemo(() => {
    if (!selectedVehicle) return null

    const vehicleTitle = formatVehicleTitle(selectedVehicle)
    const greeting = contactName ? `Hi ${contactName.split(' ')[0]},\n\n` : ''

    return `${greeting}I'd like to invite you to book a test drive of the ${vehicleTitle}. You can select a convenient time using this link:\n\n[Test Drive Booking Link]`
  }, [selectedVehicle, contactName])

  // --------------------------------------------------------------------------
  // Handlers
  // --------------------------------------------------------------------------

  const handleInsert = async () => {
    if (!selectedVehicle) return

    try {
      // Generate the booking link via API
      const result = await generateBookingLink.mutateAsync({
        vehicleId: selectedVehicle.id,
        branchId: selectedVehicle.branchId,
        assignToSender: assignToMe,
        expiresInDays,
      })

      // Build the full URL
      const fullUrl = `${window.location.origin}${result.url}`

      // Build the message with the actual link
      const vehicleTitle = formatVehicleTitle(selectedVehicle)
      const greeting = contactName ? `Hi ${contactName.split(' ')[0]},\n\n` : ''
      const message = `${greeting}I'd like to invite you to book a test drive of the ${vehicleTitle}. You can select a convenient time using this link:\n\n${fullUrl}`

      onInsert(message)
      onOpenChange(false)

      // Reset state
      setSelectedVehicle(null)
      setSearchQuery('')
      setAssignToMe(true)
      setExpiresInDays(7)
    } catch (error) {
      // Error is handled by react-query
      console.error('Failed to generate booking link:', error)
    }
  }

  const handleClose = () => {
    onOpenChange(false)
    // Reset state on close
    setSelectedVehicle(null)
    setSearchQuery('')
  }

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Car className="h-5 w-5" />
            Send Test Drive Link
          </DialogTitle>
          <DialogDescription>Select a vehicle to send a booking link to this contact</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by make, model, or stock number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Vehicle List */}
          <div className="max-h-48 overflow-y-auto space-y-1 rounded-md border p-1">
            {isLoadingVehicles ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredVehicles.length === 0 ? (
              <div className="text-center py-8">
                <Car className="h-10 w-10 mx-auto text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">
                  {searchQuery ? 'No vehicles match your search.' : 'No available vehicles found.'}
                </p>
              </div>
            ) : (
              filteredVehicles.map((vehicle) => (
                <div
                  key={vehicle.id}
                  onClick={() => setSelectedVehicle(vehicle)}
                  className={cn(
                    'flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors',
                    selectedVehicle?.id === vehicle.id ? 'bg-primary/10 border border-primary' : 'hover:bg-muted'
                  )}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedVehicle(vehicle)
                    }
                  }}
                >
                  {/* Vehicle Image or Placeholder */}
                  <div className="w-12 h-12 rounded bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                    {vehicle.primaryImage?.url ? (
                      <img
                        src={vehicle.primaryImage.url}
                        alt={formatVehicleTitle(vehicle)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Car className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>

                  {/* Vehicle Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{formatVehicleTitle(vehicle)}</p>
                    <p className="text-xs text-muted-foreground truncate">{formatVehicleSubtitle(vehicle)}</p>
                  </div>

                  {/* Selection Indicator */}
                  {selectedVehicle?.id === vehicle.id && <Check className="h-4 w-4 text-primary shrink-0" />}
                </div>
              ))
            )}
          </div>

          {/* Options (shown when vehicle selected) */}
          {selectedVehicle && (
            <div className="space-y-4 pt-2 border-t">
              {/* Assign to Me Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="assign-to-me" className="text-sm font-medium">
                    Assign bookings to me
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Test drives booked via this link will be assigned to you
                  </p>
                </div>
                <Switch id="assign-to-me" checked={assignToMe} onCheckedChange={setAssignToMe} />
              </div>

              {/* Link Expiration */}
              <div className="space-y-2">
                <Label htmlFor="expires-in" className="text-sm font-medium">
                  Link expires in
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="expires-in"
                    type="number"
                    min={1}
                    max={30}
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(Number(e.target.value) || 7)}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">days</span>
                </div>
              </div>

              {/* Preview */}
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Preview:
                </p>
                <p className="text-sm whitespace-pre-line">{previewMessage}</p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleInsert} disabled={!selectedVehicle || generateBookingLink.isPending}>
            {generateBookingLink.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              'Insert Link'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
