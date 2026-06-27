import { User } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { ContactCombobox } from '@/components/contacts/ContactCombobox'
import { DealCombobox } from '@/components/deals/DealCombobox'
import type { Contact, Deal } from '@/types/api'

export interface QuoteClientSectionProps {
  // Selected IDs
  selectedContact: string
  selectedDeal: string

  // Selected data for display
  selectedContactData: Contact | null

  // Handlers
  handleContactChange: (contactId: string | null, contact?: Contact) => void
  handleDealChange: (dealId: string | null, deal?: Deal) => void

  // Loading state
  isLoading?: boolean
}

/**
 * Component for selecting quote client (contact, deal).
 * Clean inline layout without card wrapper.
 */
export function QuoteClientSection({
  selectedContact,
  selectedDeal,
  selectedContactData,
  handleContactChange,
  handleDealChange,
  isLoading = false,
}: QuoteClientSectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-medium">
        <User className="h-4 w-4 text-muted-foreground" />
        Client
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Contact</Label>
          <ContactCombobox
            value={selectedContact || null}
            onChange={handleContactChange}
            placeholder="Select contact..."
            disabled={isLoading}
            allowClear
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Related Deal (Optional)</Label>
          <DealCombobox
            value={selectedDeal || null}
            onChange={handleDealChange}
            contactId={selectedContact || null}
            placeholder="Link to deal..."
            disabled={isLoading}
            allowClear
          />
        </div>
      </div>

      {selectedContactData && (
        <div className="rounded-lg border bg-muted/30 p-3">
          <div className="flex items-start gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">
                {selectedContactData.firstName} {selectedContactData.lastName}
              </p>
              {selectedContactData?.email && (
                <p className="text-xs text-muted-foreground">{selectedContactData.email}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
