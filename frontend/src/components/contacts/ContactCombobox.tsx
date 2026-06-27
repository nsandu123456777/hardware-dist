/**
 * ContactCombobox.tsx - Searchable Combobox for Contact Selection
 *
 * A comprehensive combobox component for selecting or creating contacts.
 * This component is used throughout the application where a user needs
 * to associate an entity (deal, activity, etc.) with a contact.
 *
 * Features:
 * - Search through existing contacts by name or email
 * - Option to create a new contact inline (via modal)
 * - Optional filtering by company (show only contacts at a specific company)
 * - Clear selection option
 * - Keyboard navigation support (Enter to create, Backspace to clear)
 *
 * Built using shadcn/ui Command + Popover pattern for accessible
 * keyboard navigation and consistent styling.
 *
 * @module ContactCombobox
 */

import { useState, useEffect, useMemo } from 'react'
import { Check, ChevronsUpDown, Plus, User, X } from 'lucide-react'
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
import { Loader2 } from 'lucide-react'
import { useContacts, useCreateContact } from '@/hooks/api/useContacts'
import type { Contact } from '@/types/api'

/**
 * Props for the ContactCombobox component
 *
 * @property value - Currently selected contact ID (null if none selected)
 * @property onChange - Callback when selection changes (receives ID and optional contact object)
 * @property companyId - Filter contacts by company ID (only show contacts at this company)
 * @property placeholder - Placeholder text when no selection
 * @property disabled - Disable the combobox
 * @property allowClear - Show clear button to remove selection (default: true)
 * @property className - Additional CSS classes
 */
interface ContactComboboxProps {
  /** Currently selected contact ID */
  value?: string | null
  /** Callback when selection changes */
  onChange: (contactId: string | null, contact?: Contact) => void
  /** Filter contacts by company ID */
  companyId?: string | null
  /** Placeholder text */
  placeholder?: string
  /** Disable the combobox */
  disabled?: boolean
  /** Allow clearing the selection */
  allowClear?: boolean
  /** Additional class names */
  className?: string
}

/**
 * ContactCombobox - Searchable contact selector with inline creation
 *
 * This component handles the complete flow of contact selection:
 * 1. Open popover to show search interface
 * 2. Type to filter contacts
 * 3. Select existing contact OR create new one
 * 4. Optionally clear selection
 *
 * The create flow opens a minimal dialog for quick contact creation,
 * pre-filling from the search term if it looks like a name.
 */
export function ContactCombobox({
  value,
  onChange,
  companyId,
  placeholder = 'Select contact...',
  disabled = false,
  allowClear = true,
  className,
}: ContactComboboxProps) {
  // UI state
  const [open, setOpen] = useState(false) // Popover open state
  const [search, setSearch] = useState('') // Search input value
  const [createDialogOpen, setCreateDialogOpen] = useState(false) // Create contact modal

  // Create contact form state
  const [newContactFirstName, setNewContactFirstName] = useState('')
  const [newContactLastName, setNewContactLastName] = useState('')
  const [newContactEmail, setNewContactEmail] = useState('')

  // Fetch contacts for the dropdown list
  // Using limit of 100 for dropdown performance
  const { data: contactsData, isLoading } = useContacts({ limit: 100 })
  // Memoize to prevent dependency changes on every render
  const contacts = useMemo(() => contactsData?.data || [], [contactsData?.data])

  // Mutation for creating new contacts
  const createContactMutation = useCreateContact()

  // Find selected contact object for display in the trigger button
  const selectedContact = contacts.find((c) => c.id === value)

  /**
   * Filter contacts based on search term and optional company filter
   *
   * Filtering is done client-side for responsiveness.
   * The memo ensures we don't recalculate on every render.
   */
  const filteredContacts = useMemo(() => {
    let filtered = contacts

    // Filter by company if a companyId is provided
    // Useful when creating activities/deals for a specific company
    if (companyId) {
      filtered = filtered.filter((c) => c.company?.id === companyId)
    }

    // Filter by search term (matches first name, last name, or email)
    if (search) {
      const query = search.toLowerCase()
      filtered = filtered.filter(
        (c) =>
          c.firstName.toLowerCase().includes(query) ||
          c.lastName.toLowerCase().includes(query) ||
          c.email?.toLowerCase().includes(query)
      )
    }

    return filtered
  }, [contacts, companyId, search])

  /**
   * Reset search when popover closes
   * This ensures a fresh start when reopening the dropdown
   */
  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  /**
   * Handle selecting a contact from the list
   */
  const handleSelect = (contactId: string) => {
    const contact = contacts.find((c) => c.id === contactId)
    onChange(contactId, contact)
    setOpen(false)
  }

  /**
   * Handle clearing the selection
   */
  const handleClear = () => {
    onChange(null)
    setOpen(false)
  }

  /**
   * Handle creating a new contact via the dialog
   * Creates the contact, selects it, and closes both dialog and popover
   */
  const handleCreateContact = async () => {
    // Validation
    if (!newContactFirstName.trim() || !newContactLastName.trim()) {
      toast.error('First name and last name are required')
      return
    }

    try {
      const contact = await createContactMutation.mutateAsync({
        firstName: newContactFirstName.trim(),
        lastName: newContactLastName.trim(),
        email: newContactEmail.trim() || undefined,
        // Auto-link to company if one is selected in the parent form
        companyId: companyId || undefined,
      })
      toast.success(`Contact "${contact.firstName} ${contact.lastName}" created`)

      // Select the newly created contact
      onChange(contact.id, contact)

      // Reset form state and close dialogs
      setCreateDialogOpen(false)
      setNewContactFirstName('')
      setNewContactLastName('')
      setNewContactEmail('')
      setOpen(false)
    } catch {
      toast.error('Failed to create contact')
    }
  }

  /**
   * Open the create contact dialog
   * Pre-fills the name fields if the search term looks like a name
   */
  const openCreateDialog = () => {
    // Pre-fill with search term if it looks like a name
    if (
      search &&
      !filteredContacts.some((c) => `${c.firstName} ${c.lastName}`.toLowerCase() === search.toLowerCase())
    ) {
      const parts = search.trim().split(/\s+/)
      if (parts.length >= 2) {
        // Multiple words: first word is first name, rest is last name
        setNewContactFirstName(parts[0])
        setNewContactLastName(parts.slice(1).join(' '))
      } else {
        // Single word: just set as first name
        setNewContactFirstName(parts[0])
        setNewContactLastName('')
      }
    }
    setCreateDialogOpen(true)
    setOpen(false)
  }

  /**
   * Format contact name for display
   */
  const getDisplayName = (contact: Contact) => {
    return `${contact.firstName} ${contact.lastName}`
  }

  return (
    <>
      {/* Main Combobox Popover */}
      <Popover open={open} onOpenChange={setOpen}>
        {/* Trigger Button */}
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label="Select contact"
            disabled={disabled}
            className={cn(
              'h-10 w-full justify-between px-3 font-normal hover:bg-background',
              !selectedContact && 'text-muted-foreground',
              className
            )}
          >
            {/* Display selected contact or placeholder */}
            <span className="flex items-center gap-2 truncate">
              {selectedContact ? (
                <>
                  <User className="h-4 w-4 shrink-0" />
                  <span className="truncate">{getDisplayName(selectedContact)}</span>
                </>
              ) : (
                placeholder
              )}
            </span>

            {/* Clear button or chevron icon */}
            {allowClear && selectedContact ? (
              <X
                className="ml-2 h-4 w-4 shrink-0 opacity-50 hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation() // Don't open popover
                  handleClear()
                }}
              />
            ) : (
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            )}
          </Button>
        </PopoverTrigger>

        {/* Popover Content - Command-based search interface */}
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          {/* shouldFilter=false: we handle filtering ourselves */}
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search contacts..." value={search} onValueChange={setSearch} />
            <CommandList>
              {isLoading ? (
                // Loading state
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  {/* Empty state - different message if filtering by company */}
                  <CommandEmpty>
                    <div className="text-center py-2">
                      <p className="text-sm text-muted-foreground">
                        {companyId && contacts.length > 0 && filteredContacts.length === 0
                          ? 'No contacts at this company.'
                          : 'No contacts found.'}
                      </p>
                    </div>
                  </CommandEmpty>

                  {/* Contact list */}
                  <CommandGroup>
                    {filteredContacts.map((contact) => (
                      <CommandItem key={contact.id} value={contact.id} onSelect={() => handleSelect(contact.id)}>
                        {/* Check icon shows for selected item */}
                        <Check className={cn('mr-2 h-4 w-4', value === contact.id ? 'opacity-100' : 'opacity-0')} />
                        <User className="mr-2 h-4 w-4 text-muted-foreground" />
                        <div className="flex flex-col min-w-0">
                          <span className="truncate">{getDisplayName(contact)}</span>
                          {/* Show company name if not filtering by company */}
                          {contact.company && !companyId && (
                            <span className="text-xs text-muted-foreground truncate">{contact.company.name}</span>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>

                  <CommandSeparator />

                  {/* Actions: Create new and Clear selection */}
                  <CommandGroup>
                    <CommandItem onSelect={openCreateDialog} className="text-primary">
                      <Plus className="mr-2 h-4 w-4" />
                      Create new contact
                      {/* Show search term hint when creating */}
                      {search &&
                        !filteredContacts.some((c) => getDisplayName(c).toLowerCase() === search.toLowerCase()) && (
                          <span className="ml-1 text-muted-foreground">"{search}"</span>
                        )}
                    </CommandItem>
                    {/* Clear option only shown when there's a selection */}
                    {allowClear && value && (
                      <CommandItem onSelect={handleClear} className="text-muted-foreground">
                        <X className="mr-2 h-4 w-4" />
                        Clear selection
                      </CommandItem>
                    )}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Create Contact Dialog */}
      {/* A minimal form for quick contact creation */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Create Contact
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Name fields */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contact-first-name">First Name *</Label>
                <Input
                  id="contact-first-name"
                  value={newContactFirstName}
                  onChange={(e) => setNewContactFirstName(e.target.value)}
                  placeholder="John"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact-last-name">Last Name *</Label>
                <Input
                  id="contact-last-name"
                  value={newContactLastName}
                  onChange={(e) => setNewContactLastName(e.target.value)}
                  placeholder="Doe"
                />
              </div>
            </div>

            {/* Email field with Enter key support */}
            <div className="space-y-2">
              <Label htmlFor="contact-email">Email</Label>
              <Input
                id="contact-email"
                type="email"
                value={newContactEmail}
                onChange={(e) => setNewContactEmail(e.target.value)}
                placeholder="john.doe@example.com"
                onKeyDown={(e) => {
                  // Allow pressing Enter to submit
                  if (e.key === 'Enter' && !createContactMutation.isPending) {
                    e.preventDefault()
                    handleCreateContact()
                  }
                }}
              />
            </div>

            {/* Info message when company is pre-selected */}
            {companyId && (
              <p className="text-sm text-muted-foreground">This contact will be linked to the selected company.</p>
            )}
          </div>

          {/* Dialog actions */}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setCreateDialogOpen(false)
                setNewContactFirstName('')
                setNewContactLastName('')
                setNewContactEmail('')
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateContact}
              disabled={createContactMutation.isPending || !newContactFirstName.trim() || !newContactLastName.trim()}
            >
              {createContactMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Contact
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
