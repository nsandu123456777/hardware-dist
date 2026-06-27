import { useState } from 'react'
import { Search, Car, Check } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { useVehicles } from '@/hooks/api/useVehicles'
import { cn } from '@/utils/cn'

interface VehiclePickerProps {
  selectedVehicleId?: string | null
  onSelect: (vehicleId: string | null) => void
  disabled?: boolean
  triggerClassName?: string
  /** Control open state externally */
  open?: boolean
  /** Callback when open state changes (for external control) */
  onOpenChange?: (open: boolean) => void
  /** Hide trigger button when using external control */
  hideTrigger?: boolean
}

export function VehiclePicker({
  selectedVehicleId,
  onSelect,
  disabled,
  triggerClassName,
  open: controlledOpen,
  onOpenChange,
  hideTrigger,
}: VehiclePickerProps): React.ReactElement {
  const [internalOpen, setInternalOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Support both controlled and uncontrolled modes
  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : internalOpen
  const setOpen = (value: boolean) => {
    if (onOpenChange) onOpenChange(value)
    if (!isControlled) setInternalOpen(value)
  }

  const { data: vehiclesData, isLoading } = useVehicles({
    search: search || undefined,
    status: ['IN_STOCK', 'IN_TRANSIT', 'RESERVED'],
    limit: 20,
  })

  const vehicles = vehiclesData?.data || []

  function handleSelect(vehicleId: string): void {
    onSelect(vehicleId)
    setOpen(false)
    setSearch('')
  }

  function handleClear(): void {
    onSelect(null)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className={cn('h-7 text-xs', triggerClassName)} disabled={disabled}>
            <Car className="mr-1.5 h-3 w-3" />
            {selectedVehicleId ? 'Change' : 'Select'}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-sm">Select Vehicle</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search by stock #, make, model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>

          <ScrollArea className="h-[300px]">
            {isLoading ? (
              <div className="text-center py-4 text-xs text-muted-foreground">Loading vehicles...</div>
            ) : vehicles.length === 0 ? (
              <div className="text-center py-4 text-xs text-muted-foreground">No available vehicles found</div>
            ) : (
              <div className="space-y-1.5">
                {vehicles.map((vehicle) => (
                  <button
                    key={vehicle.id}
                    onClick={() => handleSelect(vehicle.id)}
                    className={cn(
                      'w-full p-2.5 rounded-lg border text-left transition-colors relative',
                      'hover:bg-accent hover:border-accent-foreground/20',
                      selectedVehicleId === vehicle.id && 'border-primary bg-primary/5'
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-xs font-medium">
                          {vehicle.year} {vehicle.make} {vehicle.model}
                        </div>
                        <div className="text-[10px] text-muted-foreground">Stock: {vehicle.stockNumber}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-semibold">{formatCurrency(vehicle.listPrice || 0)}</div>
                        <Badge
                          variant={vehicle.status === 'IN_STOCK' ? 'default' : 'secondary'}
                          className="text-[10px] px-1.5 py-0"
                        >
                          {vehicle.status.replace('_', ' ')}
                        </Badge>
                      </div>
                    </div>
                    {selectedVehicleId === vehicle.id && (
                      <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>

          {selectedVehicleId && (
            <Button variant="outline" size="sm" onClick={handleClear} className="w-full h-7 text-xs">
              Clear Selection
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
