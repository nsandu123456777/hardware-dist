/**
 * MultiContactSelector
 *
 * Multi-select component for assigning multiple contacts to a deal.
 * Features:
 * - Search through existing contacts
 * - Inline contact creation
 * - Filter by company (all contacts must be from same company)
 * - Assign roles to each contact
 * - Mark one contact as primary
 * - Badge display for selected contacts
 */

import { useState, useMemo } from 'react'
import { Check, ChevronsUpDown, Star, User, X, Plus } from 'lucide-react'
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
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2 } from 'lucide-react'
import { useContacts, useCreateContact } from '@/hooks/api/useContacts'
import type { DealContactInput } from '@/types/api'

interface ContactItem {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  company?: { id: string; name: string } | null
}

interface MultiContactSelectorProps {
  /** Currently selected contacts */
  value: DealContactInput[]
  /** Callback when selection changes */
  onChange: (contacts: DealContactInput[]) => void
  /** Filter contacts by company ID (all contacts must be from this company) */
  companyId?: string | null
  /** Placeholder text */
  placeholder?: string
  /** Disable the selector */
  disabled?: boolean
  /** Additional class names */
  className?: string
}

export function MultiContactSelector({
  value,
  onChange,
  companyId,
  placeholder = 'Add contacts...',
  disabled = false,
  className,
}: MultiContactSelectorProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null)
  const [roleInput, setRoleInput] = useState('')

  // Create contact dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [newContactFirstName, setNewContactFirstName] = useState('')
  const [newContactLastName, setNewContactLastName] = useState('')
  const [newContactEmail, setNewContactEmail] = useState('')

  // Fetch contacts - using limit of 100 for dropdown
  const { data: contactsData, isLoading } = useContacts({ limit: 100 })
  // Memoize to prevent dependency changes on every render
  const contacts = useMemo<ContactItem[]>(() => contactsData?.data || [], [contactsData?.data])

  const createContactMutation = useCreateContact()

  // Filter contacts based on search and company
  const filteredContacts = useMemo(() => {
    let filtered = contacts

    // Filter by company if specified
    if (companyId) {
      filtered = filtered.filter((c) => c.company?.id === companyId)
    }

    // Filter by search term
    if (search) {
      const query = search.toLowerCase()
      filtered = filtered.filter(
        (c) =>
          c.firstName.toLowerCase().includes(query) ||
          c.lastName.toLowerCase().includes(query) ||
          c.email?.toLowerCase().includes(query)
      )
    }

    // Exclude already selected contacts
    const selectedIds = new Set(value.map((v) => v.contactId))
    filtered = filtered.filter((c) => !selectedIds.has(c.id))

    return filtered
  }, [contacts, companyId, search, value])

  // Get selected contact details
  const selectedContacts = useMemo(() => {
    return value
      .map((v) => {
        const contact = contacts.find((c) => c.id === v.contactId)
        return contact ? { ...v, contact } : null
      })
      .filter((c): c is DealContactInput & { contact: ContactItem } => c !== null)
  }, [value, contacts])

  const handleSelect = (contactId: string) => {
    // If no contacts selected yet, make this one primary
    const isPrimary = value.length === 0
    onChange([...value, { contactId, isPrimary }])
    setSearch('')
  }

  const handleRemove = (contactId: string) => {
    const newValue = value.filter((v) => v.contactId !== contactId)
    // If we removed the primary and there are still contacts, make the first one primary
    if (newValue.length > 0 && !newValue.some((v) => v.isPrimary)) {
      newValue[0] = { ...newValue[0], isPrimary: true }
    }
    onChange(newValue)
  }

  const handleSetPrimary = (contactId: string) => {
    onChange(
      value.map((v) => ({
        ...v,
        isPrimary: v.contactId === contactId,
      }))
    )
  }

  const handleRoleEdit = (contactId: string) => {
    const contact = value.find((v) => v.contactId === contactId)
    setRoleInput(contact?.role || '')
    setEditingRoleId(contactId)
  }

  const handleRoleSave = () => {
    if (editingRoleId) {
      onChange(value.map((v) => (v.contactId === editingRoleId ? { ...v, role: roleInput.trim() || undefined } : v)))
      setEditingRoleId(null)
      setRoleInput('')
    }
  }

  const getDisplayName = (contact: ContactItem) => {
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
        companyId: companyId || undefined,
      })
      toast.success(`Contact "${contact.firstName} ${contact.lastName}" created`)
      // Add the new contact as primary if it's the first one
      const isPrimary = value.length === 0
      onChange([...value, { contactId: contact.id, isPrimary }])
      setCreateDialogOpen(false)
      setNewContactFirstName('')
      setNewContactLastName('')
      setNewContactEmail('')
    } catch {
      toast.error('Failed to create contact')
    }
  }

  const openCreateDialog = () => {
    // Pre-fill with search term if it looks like a name
    if (
      search &&
      !filteredContacts.some((c) => `${c.firstName} ${c.lastName}`.toLowerCase() === search.toLowerCase())
    ) {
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

  return (
    <div className={cn('space-y-2', className)}>
      {/* Selected contacts as badges */}
      {selectedContacts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedContacts.map(({ contactId, isPrimary, role, contact }) => (
            <Badge
              key={contactId}
              variant={isPrimary ? 'default' : 'secondary'}
              className="flex items-center gap-1 py-1 px-2"
            >
              {isPrimary && <Star className="h-3 w-3 fill-current" />}
              <User className="h-3 w-3" />
              <span className="max-w-[150px] truncate">{getDisplayName(contact)}</span>
              {editingRoleId === contactId ? (
                <Input
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  onBlur={handleRoleSave}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleRoleSave()
                    } else if (e.key === 'Escape') {
                      setEditingRoleId(null)
                      setRoleInput('')
                    }
                  }}
                  placeholder="Role..."
                  className="h-5 w-20 text-xs px-1"
                  autoFocus
                />
              ) : role ? (
                <button
                  onClick={() => handleRoleEdit(contactId)}
                  className="text-xs opacity-70 hover:opacity-100 px-1 rounded hover:bg-black/10"
                >
                  ({role})
                </button>
              ) : (
                <button
                  onClick={() => handleRoleEdit(contactId)}
                  className="text-xs opacity-50 hover:opacity-100 px-1 rounded hover:bg-black/10"
                >
                  +role
                </button>
              )}
              {!isPrimary && (
                <button
                  onClick={() => handleSetPrimary(contactId)}
                  className="opacity-50 hover:opacity-100"
                  title="Set as primary contact"
                >
                  <Star className="h-3 w-3" />
                </button>
              )}
              <button
                onClick={() => handleRemove(contactId)}
                className="opacity-50 hover:opacity-100"
                title="Remove contact"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Add contacts popover */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label="Add contacts"
            disabled={disabled}
            className={cn('h-10 w-full justify-between px-3 font-normal hover:bg-background', 'text-muted-foreground')}
          >
            <span className="flex items-center gap-2">
              <User className="h-4 w-4" />
              {placeholder}
            </span>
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
                      <p className="text-sm text-muted-foreground">
                        {companyId && contacts.length > 0 && filteredContacts.length === 0
                          ? value.length > 0
                            ? 'All contacts from this company are already added.'
                            : 'No contacts at this company.'
                          : 'No contacts found.'}
                      </p>
                    </div>
                  </CommandEmpty>
                  <CommandGroup>
                    {filteredContacts.map((contact) => (
                      <CommandItem key={contact.id} value={contact.id} onSelect={() => handleSelect(contact.id)}>
                        <Check className="mr-2 h-4 w-4 opacity-0" />
                        <User className="mr-2 h-4 w-4 text-muted-foreground" />
                        <div className="flex flex-col min-w-0">
                          <span className="truncate">{getDisplayName(contact)}</span>
                          {contact.email && (
                            <span className="text-xs text-muted-foreground truncate">{contact.email}</span>
                          )}
                          {contact.company && !companyId && (
                            <span className="text-xs text-muted-foreground truncate">{contact.company.name}</span>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  <CommandSeparator />
                  <CommandGroup>
                    <CommandItem onSelect={openCreateDialog} className="text-primary">
                      <Plus className="mr-2 h-4 w-4" />
                      Create new contact
                      {search &&
                        !filteredContacts.some((c) => getDisplayName(c).toLowerCase() === search.toLowerCase()) && (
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
                <Label htmlFor="mc-contact-first-name">First Name *</Label>
                <Input
                  id="mc-contact-first-name"
                  value={newContactFirstName}
                  onChange={(e) => setNewContactFirstName(e.target.value)}
                  placeholder="John"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mc-contact-last-name">Last Name *</Label>
                <Input
                  id="mc-contact-last-name"
                  value={newContactLastName}
                  onChange={(e) => setNewContactLastName(e.target.value)}
                  placeholder="Doe"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="mc-contact-email">Email</Label>
              <Input
                id="mc-contact-email"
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
            {companyId && (
              <p className="text-sm text-muted-foreground">This contact will be linked to the selected company.</p>
            )}
          </div>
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

      {/* Helper text */}
      {value.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {value.length} contact{value.length !== 1 ? 's' : ''} selected.
          {value.find((v) => v.isPrimary) && ' Primary marked with star.'}
        </p>
      )}
    </div>
  )
}
