/**
 * VehicleCombobox
 *
 * A searchable combobox for selecting vehicles.
 * Features:
 * - Search through available vehicles (IN_STOCK, IN_TRANSIT, RESERVED)
 * - Shows vehicle info (year, make, model, stock #, price)
 * - Clear selection option
 * - Keyboard navigation support
 *
 * Uses shadcn/ui Command + Popover pattern.
 */

import { useState, useEffect } from 'react'
import { Check, ChevronsUpDown, Car, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { Loader2 } from 'lucide-react'
import { useVehicles } from '@/hooks/api/useVehicles'
import type { Vehicle } from '@/types/vehicle'
import { formatCurrency } from '@/utils/format'

interface VehicleComboboxProps {
  /** Currently selected vehicle ID */
  value?: string | null
  /** Callback when selection changes */
  onChange: (vehicleId: string | null, vehicle?: Vehicle) => void
  /** Placeholder text */
  placeholder?: string
  /** Disable the combobox */
  disabled?: boolean
  /** Allow clearing the selection */
  allowClear?: boolean
  /** Additional class names */
  className?: string
}

export function VehicleCombobox({
  value,
  onChange,
  placeholder = 'Search vehicle...',
  disabled = false,
  allowClear = true,
  className,
}: VehicleComboboxProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Fetch vehicles - available statuses only
  const { data: vehiclesData, isLoading } = useVehicles({
    search: search || undefined,
    status: ['IN_STOCK', 'IN_TRANSIT', 'RESERVED'],
    limit: 20,
  })
  const vehicles = vehiclesData?.data || []

  // Find selected vehicle for display
  const selectedVehicle = vehicles.find((v) => v.id === value)

  // Use selected vehicle from search results
  const displayVehicle = selectedVehicle

  // Reset search when popover closes
  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  const handleSelect = (vehicleId: string) => {
    const vehicle = vehicles.find((v) => v.id === vehicleId)
    onChange(vehicleId, vehicle)
    setOpen(false)
  }

  const handleClear = () => {
    onChange(null)
    setOpen(false)
  }

  const getVehicleDisplayName = (vehicle: Vehicle) => `${vehicle.year} ${vehicle.make} ${vehicle.model}`

  const getStatusVariant = (status: string): 'default' | 'secondary' | 'outline' => {
    switch (status) {
      case 'IN_STOCK':
        return 'default'
      case 'RESERVED':
        return 'secondary'
      default:
        return 'outline'
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Select vehicle"
          disabled={disabled}
          className={cn(
            'h-10 w-full justify-between px-3 font-normal hover:bg-background',
            !displayVehicle && 'text-muted-foreground',
            className
          )}
        >
          <span className="flex items-center gap-2 truncate">
            {displayVehicle ? (
              <>
                <Car className="h-4 w-4 shrink-0" />
                <span className="truncate">{getVehicleDisplayName(displayVehicle)}</span>
              </>
            ) : (
              <>
                <Car className="h-4 w-4 shrink-0 opacity-50" />
                {placeholder}
              </>
            )}
          </span>
          {allowClear && displayVehicle ? (
            <X
              className="ml-2 h-4 w-4 shrink-0 opacity-50 hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation()
                handleClear()
              }}
            />
          ) : (
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search by stock #, make, model..." value={search} onValueChange={setSearch} />
          <CommandList>
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <CommandEmpty>
                  <div className="text-center py-2">
                    <p className="text-sm text-muted-foreground">No available vehicles found.</p>
                    <p className="text-xs text-muted-foreground mt-1">Try a different search term</p>
                  </div>
                </CommandEmpty>
                <CommandGroup>
                  {vehicles.map((vehicle) => (
                    <CommandItem key={vehicle.id} value={vehicle.id} onSelect={() => handleSelect(vehicle.id)}>
                      <Check className={cn('mr-2 h-4 w-4', value === vehicle.id ? 'opacity-100' : 'opacity-0')} />
                      <Car className="mr-2 h-4 w-4 text-muted-foreground" />
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="truncate">{getVehicleDisplayName(vehicle)}</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-2">
                          <span>Stock: {vehicle.stockNumber}</span>
                          <Badge variant={getStatusVariant(vehicle.status)} className="text-[10px] h-4 px-1">
                            {vehicle.status.replace('_', ' ')}
                          </Badge>
                        </span>
                      </div>
                      <span className="text-sm font-medium ml-2">{formatCurrency(vehicle.listPrice || 0)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                {allowClear && value && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <CommandItem onSelect={handleClear} className="text-muted-foreground">
                        <X className="mr-2 h-4 w-4" />
                        Clear selection
                      </CommandItem>
                    </CommandGroup>
                  </>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
