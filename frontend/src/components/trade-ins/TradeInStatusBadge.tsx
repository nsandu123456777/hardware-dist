import { Badge } from '@/components/ui/badge'
import type { TradeInStatus } from '@/types/trade-in'

interface TradeInStatusBadgeProps {
  status: TradeInStatus
  /** @deprecated Status badge is now read-only. This prop is ignored. */
  editable?: boolean
  /** @deprecated No longer needed. */
  tradeInId?: string
}

const STATUS_CONFIG: Record<
  TradeInStatus,
  {
    label: string
    variant: 'default' | 'secondary' | 'outline' | 'destructive'
  }
> = {
  PENDING: { label: 'Pending', variant: 'secondary' },
  APPRAISED: { label: 'Appraised', variant: 'default' },
  PENDING_APPROVAL: { label: 'Pending Approval', variant: 'secondary' },
  APPROVED: { label: 'Approved', variant: 'default' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  COMPLETED: { label: 'Completed', variant: 'outline' },
  CANCELLED: { label: 'Cancelled', variant: 'outline' },
}

/**
 * Read-only status badge for trade-ins.
 *
 * Status transitions are now automatic:
 * - PENDING → PENDING_APPROVAL: When all appraisal requirements are met
 * - PENDING → APPROVED: When requirements met AND below approval threshold
 * - PENDING_APPROVAL → APPROVED/REJECTED: Manager action via buttons
 * - APPROVED → COMPLETED: Manual action
 */
export function TradeInStatusBadge({ status }: TradeInStatusBadgeProps) {
  const config = STATUS_CONFIG[status]
  return <Badge variant={config.variant}>{config.label}</Badge>
}
