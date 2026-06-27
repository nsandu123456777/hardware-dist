import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useCreateContact } from '@/hooks/api/useContacts'
import { useUpdateConversation } from '@/hooks/api/useInbox'

interface FormData {
  firstName: string
  lastName: string
  email: string
  phone: string
}

interface CreateContactFromInboxDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversationId: string
  defaultValues: {
    email: string
    firstName: string
    lastName: string
  }
  onSuccess?: (contactId: string) => void
}

export function CreateContactFromInboxDialog({
  open,
  onOpenChange,
  conversationId,
  defaultValues,
  onSuccess,
}: CreateContactFromInboxDialogProps) {
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  })

  const createContactMutation = useCreateContact()
  const updateConversationMutation = useUpdateConversation()

  const isSubmitting = createContactMutation.isPending || updateConversationMutation.isPending

  // Reset form when dialog opens with new default values
  useEffect(() => {
    if (open) {
      setFormData({
        firstName: defaultValues.firstName || '',
        lastName: defaultValues.lastName || '',
        email: defaultValues.email || '',
        phone: '',
      })
    }
  }, [open, defaultValues.firstName, defaultValues.lastName, defaultValues.email])

  const handleSubmit = async () => {
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      toast.error('First name and last name are required')
      return
    }

    try {
      // Step 1: Create the contact
      const contact = await createContactMutation.mutateAsync({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim() || undefined,
        phone: formData.phone.trim() || undefined,
        source: 'inbox',
      })

      // Step 2: Link contact to conversation
      await updateConversationMutation.mutateAsync({
        id: conversationId,
        data: { contactId: contact.id },
      })

      toast.success('Contact created and linked to conversation')
      onOpenChange(false)
      onSuccess?.(contact.id)
    } catch {
      toast.error('Failed to create contact')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Contact</DialogTitle>
          <DialogDescription>Create a contact from this conversation</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name *</Label>
              <Input
                id="firstName"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                placeholder="John"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name *</Label>
              <Input
                id="lastName"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                placeholder="Doe"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="john@example.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+1 (555) 123-4567"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!formData.firstName.trim() || !formData.lastName.trim() || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create Contact'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
