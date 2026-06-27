/**
 * ContactSourceSelector
 *
 * Component for selecting a contact when creating a trade-in.
 * Supports three scenarios:
 * 1. From Deal - Contact pre-filled from an existing deal (read-only)
 * 2. From Contact DB - Search and select an existing contact
 * 3. Cold - Create a new contact inline without leaving the form
 *
 * The component handles the "cold" scenario by creating the contact first,
 * then returning the contactId - so by submission time, all contacts exist in the DB.
 */

import { useState, useMemo } from 'react'
import { Check, ChevronsUpDown, User, Plus, LinkIcon, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useContacts, useCreateContact } from '@/hooks/api/useContacts'

/**
 * Minimal contact info for display
 */
interface ContactInfo {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
}

/**
 * Deal context when trade-in is created from a deal
 */
export interface DealContext {
  dealId: string
  dealName: string
  contact: ContactInfo
}

interface ContactSourceSelectorProps {
  /** Currently selected contact ID */
  value: string | null
  /** Callback when contact is selected */
  onChange: (contactId: string | null) => void
  /** Deal context if creating from a deal page */
  dealContext?: DealContext | null
  /** Placeholder text */
  placeholder?: string
  /** Disable the selector */
  disabled?: boolean
  /** Error message to display */
  error?: string
  /** Additional class names */
  className?: string
}

export function ContactSourceSelector({
  value,
  onChange,
  dealContext,
  placeholder = 'Select customer...',
  disabled = false,
  error,
  className,
}: ContactSourceSelectorProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Create contact dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [newContactFirstName, setNewContactFirstName] = useState('')
  const [newContactLastName, setNewContactLastName] = useState('')
  const [newContactEmail, setNewContactEmail] = useState('')
  const [newContactPhone, setNewContactPhone] = useState('')

  // Fetch contacts for search
  const { data: contactsData, isLoading } = useContacts({ limit: 50, search: search || undefined })
  const contacts: ContactInfo[] = useMemo(() => {
    return (
      contactsData?.data?.map((c) => ({
        id: c.id,
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.email,
        phone: c.phone,
      })) || []
    )
  }, [contactsData])

  const createContactMutation = useCreateContact()

  // Find selected contact details
  const selectedContact = useMemo(() => {
    if (dealContext && value === dealContext.contact.id) {
      return dealContext.contact
    }
    return contacts.find((c) => c.id === value) || null
  }, [value, contacts, dealContext])

  // Filter contacts based on search (already filtered by API, but exclude selected)
  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => c.id !== value)
  }, [contacts, value])

  const handleSelect = (contactId: string) => {
    onChange(contactId)
    setOpen(false)
    setSearch('')
  }

  const handleClear = () => {
    // Don't allow clearing if from deal context
    if (dealContext) return
    onChange(null)
  }

  const getDisplayName = (contact: ContactInfo) => {
    return `${contact.firstName} ${contact.lastName}`
  }

  // Handle inline contact creation
  const handleCreateContact = async () => {
    if (!newContactFirstName.trim() || !newContactLastName.trim()) {
      toast.error('First name and last name are required')
      return
    }

    try {
      const contact = await createContactMutation.mutateAsync({
        firstName: newContactFirstName.trim(),
        lastName: newContactLastName.trim(),
        email: newContactEmail.trim() || undefined,
        phone: newContactPhone.trim() || undefined,
      })
      toast.success(`Contact "${contact.firstName} ${contact.lastName}" created`)
      onChange(contact.id)
      setCreateDialogOpen(false)
      resetCreateForm()
    } catch {
      toast.error('Failed to create contact')
    }
  }

  const resetCreateForm = () => {
    setNewContactFirstName('')
    setNewContactLastName('')
    setNewContactEmail('')
    setNewContactPhone('')
  }

  const openCreateDialog = () => {
    // Pre-fill with search term if it looks like a name
    if (search && !contacts.some((c) => getDisplayName(c).toLowerCase() === search.toLowerCase())) {
      const parts = search.trim().split(/\s+/)
      if (parts.length >= 2) {
        setNewContactFirstName(parts[0])
        setNewContactLastName(parts.slice(1).join(' '))
      } else {
        setNewContactFirstName(parts[0])
        setNewContactLastName('')
      }
    }
    setCreateDialogOpen(true)
    setOpen(false)
  }

  // If from deal context, show read-only display
  if (dealContext) {
    return (
      <div className={cn('space-y-2', className)}>
        <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-muted/50">
          <LinkIcon className="h-4 w-4 text-muted-foreground" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium">{getDisplayName(dealContext.contact)}</div>
            <div className="text-xs text-muted-foreground truncate">
              From deal: {dealContext.dealName}
              {dealContext.contact.email && ` • ${dealContext.contact.email}`}
            </div>
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    )
  }

  return (
    <div className={cn('space-y-2', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label="Select customer"
            disabled={disabled}
            className={cn(
              'h-10 w-full justify-between px-3 font-normal',
              !value && 'text-muted-foreground',
              error && 'border-destructive'
            )}
          >
            {selectedContact ? (
              <span className="flex items-center gap-2 truncate">
                <User className="h-4 w-4 shrink-0" />
                <span className="truncate">{getDisplayName(selectedContact)}</span>
                {selectedContact.email && (
                  <span className="text-muted-foreground truncate hidden sm:inline">({selectedContact.email})</span>
                )}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <User className="h-4 w-4" />
                {placeholder}
              </span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search contacts..." value={search} onValueChange={setSearch} />
            <CommandList>
              {isLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  <CommandEmpty>
                    <div className="text-center py-2">
                      <p className="text-sm text-muted-foreground">No contacts found.</p>
                    </div>
                  </CommandEmpty>
                  <CommandGroup>
                    {filteredContacts.map((contact) => (
                      <CommandItem
                        key={contact.id}
                        value={contact.id}
                        onSelect={() => handleSelect(contact.id)}
                        className="cursor-pointer"
                      >
                        <Check className={cn('mr-2 h-4 w-4', value === contact.id ? 'opacity-100' : 'opacity-0')} />
                        <User className="mr-2 h-4 w-4 text-muted-foreground" />
                        <div className="flex flex-col min-w-0">
                          <span className="truncate">{getDisplayName(contact)}</span>
                          {(contact.email || contact.phone) && (
                            <span className="text-xs text-muted-foreground truncate">
                              {contact.email || contact.phone}
                            </span>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  <CommandSeparator />
                  <CommandGroup>
                    <CommandItem onSelect={openCreateDialog} className="text-primary cursor-pointer">
                      <Plus className="mr-2 h-4 w-4" />
                      Create new contact
                      {search && !contacts.some((c) => getDisplayName(c).toLowerCase() === search.toLowerCase()) && (
                        <span className="ml-1 text-muted-foreground">"{search}"</span>
                      )}
                    </CommandItem>
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Selected contact indicator with clear option */}
      {selectedContact && !dealContext && (
        <p className="text-xs text-muted-foreground">
          Selected: {getDisplayName(selectedContact)}
          {selectedContact.email && ` (${selectedContact.email})`}
          <button type="button" onClick={handleClear} className="ml-2 text-primary hover:underline">
            Change
          </button>
        </p>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Create Contact Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Create Contact
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="csc-contact-first-name">First Name *</Label>
                <Input
                  id="csc-contact-first-name"
                  value={newContactFirstName}
                  onChange={(e) => setNewContactFirstName(e.target.value)}
                  placeholder="John"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="csc-contact-last-name">Last Name *</Label>
                <Input
                  id="csc-contact-last-name"
                  value={newContactLastName}
                  onChange={(e) => setNewContactLastName(e.target.value)}
                  placeholder="Doe"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="csc-contact-phone">Phone</Label>
              <Input
                id="csc-contact-phone"
                type="tel"
                value={newContactPhone}
                onChange={(e) => setNewContactPhone(e.target.value)}
                placeholder="+27 82 123 4567"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="csc-contact-email">Email</Label>
              <Input
                id="csc-contact-email"
                type="email"
                value={newContactEmail}
                onChange={(e) => setNewContactEmail(e.target.value)}
                placeholder="john.doe@example.com"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !createContactMutation.isPending) {
                    e.preventDefault()
                    handleCreateContact()
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCreateDialogOpen(false)
                resetCreateForm()
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleCreateContact}
              disabled={createContactMutation.isPending || !newContactFirstName.trim() || !newContactLastName.trim()}
            >
              {createContactMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Contact
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
