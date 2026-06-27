import { useState } from 'react'
import { Check, ChevronDown, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useUpdateVehicleStatus } from '@/hooks/api/useVehicles'
import { toast } from 'sonner'
import type { VehicleStatus } from '@/types/vehicle'
import { cn } from '@/utils/cn'

const STATUS_CONFIG: Record<
  VehicleStatus,
  { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
  IN_STOCK: { label: 'In Stock', variant: 'default' },
  RESERVED: { label: 'Reserved', variant: 'secondary' },
  SOLD: { label: 'Sold', variant: 'outline' },
  IN_TRANSIT: { label: 'In Transit', variant: 'secondary' },
  IN_WORKSHOP: { label: 'In Workshop', variant: 'destructive' },
}

interface VehicleStatusBadgeProps {
  vehicleId: string
  status: VehicleStatus
  editable?: boolean
  className?: string
}

export function VehicleStatusBadge({
  vehicleId,
  status,
  editable = false,
  className,
}: VehicleStatusBadgeProps): React.ReactElement {
  const [open, setOpen] = useState(false)
  const updateStatus = useUpdateVehicleStatus()
  const config = STATUS_CONFIG[status]

  async function handleStatusChange(newStatus: VehicleStatus): Promise<void> {
    if (newStatus === status) {
      setOpen(false)
      return
    }

    try {
      await updateStatus.mutateAsync({ id: vehicleId, status: newStatus })
      toast.success(`Status updated to ${STATUS_CONFIG[newStatus].label}`)
      setOpen(false)
    } catch {
      toast.error('Failed to update status')
    }
  }

  if (!editable) {
    return (
      <Badge variant={config.variant} className={className}>
        {config.label}
      </Badge>
    )
  }

  const isPending = updateStatus.isPending

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={isPending} className={cn('gap-1.5 h-6 px-2', className)}>
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                status === 'IN_STOCK' && 'bg-green-500',
                status === 'RESERVED' && 'bg-yellow-500',
                status === 'SOLD' && 'bg-gray-500',
                status === 'IN_TRANSIT' && 'bg-blue-500',
                status === 'IN_WORKSHOP' && 'bg-red-500'
              )}
            />
          )}
          <span className="text-xs">{config.label}</span>
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[140px]">
        {Object.entries(STATUS_CONFIG).map(([key, value]) => (
          <DropdownMenuItem
            key={key}
            onClick={() => handleStatusChange(key as VehicleStatus)}
            disabled={isPending}
            className="flex items-center gap-2 text-xs"
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                key === 'IN_STOCK' && 'bg-green-500',
                key === 'RESERVED' && 'bg-yellow-500',
                key === 'SOLD' && 'bg-gray-500',
                key === 'IN_TRANSIT' && 'bg-blue-500',
                key === 'IN_WORKSHOP' && 'bg-red-500'
              )}
            />
            <span className={cn(status === key && 'font-medium')}>{value.label}</span>
            {status === key && <Check className="h-3 w-3 ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
