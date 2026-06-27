import { FileText, Receipt, Briefcase, Calendar, CheckSquare, StickyNote, Phone, Mail } from 'lucide-react'

export const activityTypeConfig: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>
    color: string
    label: string
  }
> = {
  // Quote events
  quote_event: { icon: FileText, color: 'text-blue-600 bg-blue-100', label: 'Quote' },

  // Invoice events
  invoice_event: { icon: Receipt, color: 'text-green-600 bg-green-100', label: 'Invoice' },

  // Deal events
  deal_event: { icon: Briefcase, color: 'text-purple-600 bg-purple-100', label: 'Deal' },

  // Booking events (future)
  booking_event: { icon: Calendar, color: 'text-orange-600 bg-orange-100', label: 'Booking' },

  // Manual activities
  task: { icon: CheckSquare, color: 'text-gray-600 bg-gray-100', label: 'Task' },
  note: { icon: StickyNote, color: 'text-yellow-600 bg-yellow-100', label: 'Note' },
  call: { icon: Phone, color: 'text-green-600 bg-green-100', label: 'Call' },
  meeting: { icon: Calendar, color: 'text-purple-600 bg-purple-100', label: 'Meeting' },
  email: { icon: Mail, color: 'text-blue-600 bg-blue-100', label: 'Email' },
}

// Event subtype labels for display
export const eventSubtypeLabels: Record<string, Record<string, string>> = {
  quote_event: {
    sent: 'Quote sent',
    viewed: 'Quote viewed',
    accepted: 'Quote accepted',
    rejected: 'Quote rejected',
  },
  invoice_event: {
    created: 'Invoice created',
    sent: 'Invoice sent',
    viewed: 'Invoice viewed',
    paid: 'Invoice paid',
    partially_paid: 'Partial payment',
    overdue: 'Invoice overdue',
  },
  deal_event: {
    created: 'Deal created',
    stage_changed: 'Stage changed',
    won: 'Deal won',
    lost: 'Deal lost',
  },
  booking_event: {
    scheduled: 'Booking scheduled',
    completed: 'Booking completed',
    cancelled: 'Booking cancelled',
    no_show: 'No show',
  },
}
