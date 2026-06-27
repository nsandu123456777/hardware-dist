import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { useLinkContact } from '@/hooks/api/useInbox'
import { toast } from 'sonner'
import { AlertTriangle, Mail, Phone } from 'lucide-react'

interface ConflictCandidate {
  contactId: string
  matchedBy: 'email' | 'phone'
  contact: {
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  }
}

interface ContactConflictDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversationId: string
  candidates: ConflictCandidate[]
}

export function ContactConflictDialog({ open, onOpenChange, conversationId, candidates }: ContactConflictDialogProps) {
  const linkMutation = useLinkContact()

  const handleSelect = async (contactId: string) => {
    try {
      await linkMutation.mutateAsync({ conversationId, contactId })
      toast.success('Contact linked')
      onOpenChange(false)
    } catch {
      toast.error('Failed to link contact')
    }
  }

  const handleSkip = () => {
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <DialogTitle>Multiple Contacts Found</DialogTitle>
          </div>
          <DialogDescription>
            This conversation matches multiple contacts. Select the correct one or skip to leave unlinked.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 mt-4">
          {candidates.map((candidate) => (
            <div
              key={candidate.contactId}
              className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
            >
              <Avatar className="h-10 w-10">
                <AvatarFallback>
                  {candidate.contact.firstName?.[0]}
                  {candidate.contact.lastName?.[0]}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <div className="font-medium">
                  {candidate.contact.firstName} {candidate.contact.lastName}
                </div>
                <div className="text-sm text-muted-foreground flex items-center gap-2">
                  {candidate.contact.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {candidate.contact.email}
                    </span>
                  )}
                  {candidate.contact.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {candidate.contact.phone}
                    </span>
                  )}
                </div>
                <Badge
                  variant="outline"
                  className={candidate.matchedBy === 'email' ? 'text-blue-600' : 'text-green-600'}
                >
                  Matched by {candidate.matchedBy}
                </Badge>
              </div>

              <Button size="sm" onClick={() => handleSelect(candidate.contactId)} disabled={linkMutation.isPending}>
                Select
              </Button>
            </div>
          ))}
        </div>

        <div className="flex justify-end mt-4">
          <Button variant="ghost" onClick={handleSkip}>
            Skip for now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
