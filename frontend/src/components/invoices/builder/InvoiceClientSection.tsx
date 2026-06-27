import type { Dispatch, SetStateAction } from 'react'
import { Search, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { Contact } from '@/types/api'

export interface InvoiceClientSectionProps {
  // Selected ID
  selectedContactId: string

  // Form fields
  billingName: string
  billingEmail: string
  billingAddress: string

  // Data arrays
  contacts: Contact[]
  filteredContacts: Contact[]

  // Popover state
  contactSearchOpen: boolean

  // Handlers
  setSelectedContactId: Dispatch<SetStateAction<string>>
  setBillingName: Dispatch<SetStateAction<string>>
  setBillingEmail: Dispatch<SetStateAction<string>>
  setBillingAddress: Dispatch<SetStateAction<string>>
  setContactSearchOpen: Dispatch<SetStateAction<boolean>>
}

/**
 * Component for selecting invoice client and entering billing details.
 * Clean inline layout without card wrapper.
 */
export function InvoiceClientSection({
  selectedContactId,
  billingName,
  billingEmail,
  billingAddress,
  contacts,
  filteredContacts,
  contactSearchOpen,
  setSelectedContactId,
  setBillingName,
  setBillingEmail,
  setBillingAddress,
  setContactSearchOpen,
}: InvoiceClientSectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-medium">
        <User className="h-4 w-4 text-muted-foreground" />
        Client
      </div>

      {/* Contact */}
      <div className="space-y-1.5">
        <Label className="text-xs">Contact</Label>
        <Popover open={contactSearchOpen} onOpenChange={setContactSearchOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" role="combobox" className="w-full justify-start">
              {selectedContactId ? (
                <>
                  <User className="mr-2 h-4 w-4" />
                  {(() => {
                    const contact = contacts.find((c) => c.id === selectedContactId)
                    return contact ? `${contact.firstName} ${contact.lastName}` : 'Select contact...'
                  })()}
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Select contact...
                </>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[300px] p-0">
            <Command>
              <CommandInput placeholder="Search contacts..." />
              <CommandList>
                <CommandEmpty>No contacts found.</CommandEmpty>
                <CommandGroup>
                  {filteredContacts.map((contact) => (
                    <CommandItem
                      key={contact.id}
                      value={`${contact.firstName} ${contact.lastName}`}
                      onSelect={() => {
                        setSelectedContactId(contact.id)
                        setContactSearchOpen(false)
                      }}
                    >
                      <User className="mr-2 h-4 w-4" />
                      {contact.firstName} {contact.lastName}
                      {contact.email && <span className="ml-2 text-muted-foreground">({contact.email})</span>}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* Billing Details */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="billingName" className="text-xs">
            Billing Name *
          </Label>
          <Input
            id="billingName"
            value={billingName}
            onChange={(e) => setBillingName(e.target.value)}
            placeholder="Client name"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="billingEmail" className="text-xs">
            Billing Email *
          </Label>
          <Input
            id="billingEmail"
            type="email"
            value={billingEmail}
            onChange={(e) => setBillingEmail(e.target.value)}
            placeholder="client@example.com"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="billingAddress" className="text-xs">
          Billing Address
        </Label>
        <Textarea
          id="billingAddress"
          value={billingAddress}
          onChange={(e) => setBillingAddress(e.target.value)}
          placeholder="Full address"
          rows={2}
        />
      </div>
    </div>
  )
}
