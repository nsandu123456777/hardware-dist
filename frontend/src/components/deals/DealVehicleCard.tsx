import { Link } from 'react-router-dom'
import { Car, ChevronRight, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/utils/format'
import { VehiclePicker } from './VehiclePicker'
import { useLinkVehicle, useUnlinkVehicle } from '@/hooks/api/useDeals'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'

interface DealVehicleCardProps {
  dealId: string
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    listPrice: number
    variant?: string
    colour?: string
  }
  isWon?: boolean
  isLost?: boolean
}

export function DealVehicleCard({ dealId, vehicle, isWon, isLost }: DealVehicleCardProps): React.ReactElement {
  const linkVehicle = useLinkVehicle()
  const unlinkVehicle = useUnlinkVehicle()

  const isClosed = isWon || isLost
  const isLoading = linkVehicle.isPending || unlinkVehicle.isPending

  async function handleLink(vehicleId: string | null): Promise<void> {
    if (!vehicleId) {
      try {
        await unlinkVehicle.mutateAsync(dealId)
        toast.success('Vehicle removed from deal')
      } catch (error: unknown) {
        const err = error as { response?: { data?: { message?: string } } }
        toast.error(err.response?.data?.message || 'Failed to remove vehicle')
      }
    } else {
      try {
        await linkVehicle.mutateAsync({ dealId, vehicleId })
        toast.success('Vehicle added to deal')
      } catch (error: unknown) {
        const err = error as { response?: { data?: { message?: string } } }
        toast.error(err.response?.data?.message || 'Failed to add vehicle')
      }
    }
  }

  async function handleRemove(e: React.MouseEvent): Promise<void> {
    e.preventDefault()
    e.stopPropagation()
    try {
      await unlinkVehicle.mutateAsync(dealId)
      toast.success('Vehicle removed from deal')
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to remove vehicle')
    }
  }

  if (!vehicle) {
    // Empty state - compact
    return (
      <div className="rounded-lg border p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Car className="h-3.5 w-3.5" />
            <span className="text-xs">No vehicle linked</span>
          </div>
          {!isClosed && <VehiclePicker selectedVehicleId={undefined} onSelect={handleLink} disabled={isLoading} />}
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
        <div className="flex items-center gap-1.5">
          <Car className="h-3 w-3 text-muted-foreground" />
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Vehicle</span>
        </div>
        <div className="flex items-center gap-1">
          {!isClosed && (
            <>
              <VehiclePicker
                selectedVehicleId={vehicle.id}
                onSelect={handleLink}
                disabled={isLoading}
                triggerClassName="h-6 text-[10px]"
              />
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleRemove} disabled={isLoading}>
                {unlinkVehicle.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Content - Links to vehicle detail */}
      <Link
        to={`/vehicles/${vehicle.id}`}
        className={cn('flex items-center justify-between p-3 transition-colors', 'hover:bg-muted/50')}
      >
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium">
            {vehicle.year} {vehicle.make} {vehicle.model}
            {vehicle.variant && <span className="text-muted-foreground"> {vehicle.variant}</span>}
          </p>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
            <span>Stock: {vehicle.stockNumber}</span>
            {vehicle.colour && (
              <>
                <span>·</span>
                <span>{vehicle.colour}</span>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{formatCurrency(vehicle.listPrice)}</span>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      </Link>
    </div>
  )
}
