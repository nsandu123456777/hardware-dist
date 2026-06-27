import { useState, useEffect } from 'react'
import { Copy, Check, Car, Search, Building2, Link2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useVehicles } from '@/hooks/api/useVehicles'
import { useBranches } from '@/hooks/api/useBranches'
import { useAuthStore } from '@/store/auth'
import { toast } from 'sonner'
import type { Vehicle } from '@/types/vehicle'

interface CopyTestDriveLinkDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CopyTestDriveLinkDialog({ open, onOpenChange }: CopyTestDriveLinkDialogProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>('all')
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null)
  const [copied, setCopied] = useState(false)

  const currentTenant = useAuthStore((state) => state.currentTenant)

  const { data: branchesData } = useBranches({ page: 1, limit: 100 })
  const branches = branchesData?.data || []

  const { data: vehiclesData, isLoading: vehiclesLoading } = useVehicles({
    search: searchTerm || undefined,
    branchId: selectedBranchFilter !== 'all' ? selectedBranchFilter : undefined,
    status: 'IN_STOCK',
    limit: 20,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })

  const vehicles = vehiclesData?.data || []

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (open) {
      setSearchTerm('')
      setSelectedBranchFilter('all')
      setSelectedVehicle(null)
      setCopied(false)
    }
  }, [open])

  // Generate the public test drive URL
  const generateUrl = (vehicle: Vehicle): string | null => {
    if (!currentTenant?.slug || !vehicle.branch?.code || !vehicle.stockNumber) {
      return null
    }
    const origin = window.location.origin
    const branchSlug = vehicle.branch.code.toLowerCase()
    return `${origin}/test-drive/${currentTenant.slug}/${branchSlug}/${vehicle.stockNumber}`
  }

  const handleVehicleSelect = (vehicle: Vehicle) => {
    setSelectedVehicle(vehicle)
    setCopied(false)
  }

  const handleCopyLink = async () => {
    if (!selectedVehicle) return

    const url = generateUrl(selectedVehicle)
    if (!url) {
      toast.error('Could not generate link - missing tenant or branch info')
      return
    }

    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('Link copied to clipboard')
      // Reset copied state after 2 seconds
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Failed to copy link')
    }
  }

  const selectedUrl = selectedVehicle ? generateUrl(selectedVehicle) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            Copy Test Drive Link
          </DialogTitle>
          <DialogDescription>Select a vehicle to generate a shareable booking link</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search and Filter */}
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by make, model, stock number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
            {branches.length > 1 && (
              <Select value={selectedBranchFilter} onValueChange={setSelectedBranchFilter}>
                <SelectTrigger className="w-36">
                  <Building2 className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Branch" />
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
          </div>

          {/* Vehicle List */}
          <div className="max-h-64 overflow-y-auto space-y-2 border rounded-lg p-2">
            {vehiclesLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : vehicles.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">No available vehicles found</div>
            ) : (
              vehicles.map((vehicle) => {
                const isSelected = selectedVehicle?.id === vehicle.id
                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    onClick={() => handleVehicleSelect(vehicle)}
                    className={`w-full p-3 rounded-lg border transition-colors text-left ${
                      isSelected ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {vehicle.primaryImage ? (
                        <img
                          src={vehicle.primaryImage.thumbnailUrl || vehicle.primaryImage.url}
                          alt={`${vehicle.make} ${vehicle.model}`}
                          className="w-16 h-12 object-cover rounded"
                        />
                      ) : (
                        <div className="w-16 h-12 bg-muted rounded flex items-center justify-center">
                          <Car className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {vehicle.year} {vehicle.make} {vehicle.model}
                          {vehicle.variant && <span className="text-muted-foreground"> {vehicle.variant}</span>}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono">{vehicle.stockNumber}</span>
                          {vehicle.branch && (
                            <>
                              <span>•</span>
                              <span>{vehicle.branch.name}</span>
                            </>
                          )}
                        </div>
                        {vehicle.exteriorColor && (
                          <p className="text-xs text-muted-foreground mt-0.5">{vehicle.exteriorColor}</p>
                        )}
                      </div>
                      {isSelected && <Check className="h-5 w-5 text-primary shrink-0" />}
                    </div>
                  </button>
                )
              })
            )}
          </div>

          {/* Generated Link Display */}
          {selectedVehicle && selectedUrl && (
            <div className="p-3 rounded-lg bg-muted/50 space-y-2">
              <p className="text-xs text-muted-foreground font-medium">Generated Link</p>
              <code className="block text-xs bg-background px-2 py-1.5 rounded border truncate font-mono">
                {selectedUrl}
              </code>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCopyLink} disabled={!selectedVehicle || !selectedUrl}>
            {copied ? (
              <>
                <Check className="h-4 w-4 mr-2" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 mr-2" />
                Copy Link
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
