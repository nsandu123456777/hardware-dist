import { Wrench, Clock } from 'lucide-react'

interface ServiceHistoryTabProps {
  contactId: string
}

/**
 * ServiceHistoryTab
 *
 * Placeholder for service history (automotive).
 * This will be fully implemented when the service module is built.
 */
export function ServiceHistoryTab({ contactId: _contactId }: ServiceHistoryTabProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center px-4">
      <div className="h-16 w-16 rounded-full bg-muted/50 flex items-center justify-center mb-4">
        <Wrench className="h-8 w-8 text-muted-foreground/50" />
      </div>
      <h3 className="text-sm font-medium">Service History</h3>
      <p className="text-xs text-muted-foreground mt-2 max-w-sm">
        Track vehicle service appointments, maintenance records, and repair history for this customer.
      </p>
      <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5" />
        <span>Coming soon</span>
      </div>
    </div>
  )
}
