import { TradeInTimeline } from '@/components/trade-in/TradeInTimeline'
import type { TradeIn } from '@/types/trade-in'

interface ActivityTabProps {
  tradeIn: TradeIn
}

/**
 * ActivityTab
 *
 * Displays the activity timeline for the trade-in including:
 * - Status changes
 * - Appraisal events
 * - Approval workflow
 * - Comments and notes
 * - Document uploads
 * - Finance/settlement updates
 */
export function ActivityTab({ tradeIn }: ActivityTabProps) {
  return (
    <div className="p-6">
      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Activity Timeline</h3>
      <TradeInTimeline tradeIn={tradeIn} />
    </div>
  )
}
