/**
 * ContactLinkDialog Component
 *
 * Dialog for searching and linking contacts to conversations.
 * Provides contact search with debounced input and displays results
 * with avatar, name, and contact information.
 */

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useContacts } from '@/hooks/api/useContacts'
import { useLinkContact } from '@/hooks/api/useInbox'
import { toast } from 'sonner'
import { Search, Loader2 } from 'lucide-react'

interface ContactLinkDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversationId: string
}

export function ContactLinkDialog({ open, onOpenChange, conversationId }: ContactLinkDialogProps) {
  const [search, setSearch] = useState('')
  const { data: contactsData, isLoading } = useContacts({ search, limit: 10 })
  const linkMutation = useLinkContact()

  const handleLink = async (contactId: string) => {
    try {
      await linkMutation.mutateAsync({ conversationId, contactId })
      toast.success('Contact linked')
      onOpenChange(false)
    } catch (_error) {
      toast.error('Failed to link contact')
    }
  }

  const contacts = contactsData?.data || []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Link Contact</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search contacts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="max-h-64 overflow-y-auto space-y-2">
            {isLoading && (
              <div className="flex justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}

            {!isLoading && contacts.length === 0 && (
              <div className="text-center py-4 text-muted-foreground text-sm">
                {search ? 'No contacts found' : 'Type to search contacts'}
              </div>
            )}

            {contacts.map((contact) => (
              <button
                key={contact.id}
                onClick={() => handleLink(contact.id)}
                disabled={linkMutation.isPending}
                className="w-full flex items-center gap-3 p-2 rounded-md hover:bg-muted transition-colors text-left"
              >
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="text-xs">
                    {contact.firstName?.[0]}
                    {contact.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">
                    {contact.firstName} {contact.lastName}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {contact.email || contact.phone || 'No contact info'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
