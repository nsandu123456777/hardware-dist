import { useState } from 'react'
import { Check, ChevronDown, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useUpdatePartStatus } from '@/hooks/api/useParts'
import { PART_STATUS_LABELS, type PartStatus } from '@/types/part'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'

const STATUS_COLORS: Record<PartStatus, string> = {
  ACTIVE: 'bg-green-500',
  DISCONTINUED: 'bg-red-500',
  PENDING_DISCONTINUATION: 'bg-amber-500',
  SUPERSEDED: 'bg-purple-500',
  OUT_OF_STOCK: 'bg-gray-500',
}

const STATUS_BADGE_VARIANTS: Record<PartStatus, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  ACTIVE: 'default',
  DISCONTINUED: 'destructive',
  PENDING_DISCONTINUATION: 'secondary',
  SUPERSEDED: 'secondary',
  OUT_OF_STOCK: 'outline',
}

interface PartStatusBadgeProps {
  partId: string
  status: PartStatus
  editable?: boolean
  className?: string
}

export function PartStatusBadge({
  partId,
  status,
  editable = false,
  className,
}: PartStatusBadgeProps): React.ReactElement {
  const [open, setOpen] = useState(false)
  const updateStatus = useUpdatePartStatus()
  const isPending = updateStatus.isPending

  async function handleStatusChange(newStatus: PartStatus): Promise<void> {
    if (newStatus === status) {
      setOpen(false)
      return
    }

    try {
      await updateStatus.mutateAsync({ id: partId, status: newStatus })
      toast.success(`Status updated to ${PART_STATUS_LABELS[newStatus]}`)
      setOpen(false)
    } catch {
      toast.error('Failed to update status')
    }
  }

  if (!editable) {
    return (
      <Badge variant={STATUS_BADGE_VARIANTS[status]} className={className}>
        {PART_STATUS_LABELS[status]}
      </Badge>
    )
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={isPending} className={cn('gap-1.5 h-6 px-2', className)}>
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <span className={cn('h-2 w-2 rounded-full', STATUS_COLORS[status])} />
          )}
          <span className="text-xs">{PART_STATUS_LABELS[status]}</span>
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[180px]">
        {(Object.keys(PART_STATUS_LABELS) as PartStatus[]).map((key) => (
          <DropdownMenuItem
            key={key}
            onClick={() => handleStatusChange(key)}
            disabled={isPending}
            className="flex items-center gap-2 text-xs"
          >
            <span className={cn('h-2 w-2 rounded-full', STATUS_COLORS[key])} />
            <span className={cn(status === key && 'font-medium')}>{PART_STATUS_LABELS[key]}</span>
            {status === key && <Check className="h-3 w-3 ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
