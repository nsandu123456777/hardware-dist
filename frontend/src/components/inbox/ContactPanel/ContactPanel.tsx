/**
 * ContactPanel Component
 *
 * Right-side panel showing contact info, deals, and conversation actions.
 * Displays when a conversation is selected and contact is linked.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import { CollapsibleSection } from './CollapsibleSection'
import { CopilotPanel } from './CopilotPanel'
import { CompactContactHeader } from './CompactContactHeader'
import { ActivityTimeline } from './ActivityTimeline'
import { PreviousConversations } from './PreviousConversations'
import { RelatedTasks } from './RelatedTasks'
import { ContactFormDialog } from '@/components/contacts/ContactFormDialog'
import { useUpdateContact } from '@/hooks/api/useContacts'
import type { Conversation } from '@/hooks/api/useInbox'
import type { CreateContactData } from '@/types/api'

interface ContactPanelProps {
  conversation: Conversation
  onClose: () => void
}

export function ContactPanel({ conversation, onClose }: ContactPanelProps) {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'contact' | 'copilot'>('contact')
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)

  const contact = conversation.contact
  const contactId = conversation.contactId

  const updateContactMutation = useUpdateContact()

  const handleConversationClick = (conversationId: string) => {
    // Navigate using search params pattern (consistent with inbox navigation)
    const params = new URLSearchParams(window.location.search)
    params.set('conversationId', conversationId)
    navigate(`/inbox?${params.toString()}`)
  }

  const handleEditContact = async (data: CreateContactData) => {
    if (!contact) return
    await updateContactMutation.mutateAsync({
      id: contact.id,
      data,
    })
  }

  return (
    <div className="flex h-full w-80 flex-col border-l bg-background">
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b px-2 py-1">
        <div className="flex">
          <button
            type="button"
            onClick={() => setActiveTab('contact')}
            className={cn(
              'px-3 py-1.5 text-sm font-medium border-b-2 -mb-[5px] transition-colors',
              activeTab === 'contact'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            Contact
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('copilot')}
            className={cn(
              'px-3 py-1.5 text-sm font-medium border-b-2 -mb-[5px] transition-colors',
              activeTab === 'copilot'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            Copilot
          </button>
        </div>
        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Content */}
      <div className="flex flex-col h-full overflow-hidden">
        {activeTab === 'contact' ? (
          <>
            {/* Fixed header - no scroll */}
            <div className="flex-shrink-0 border-b p-4">
              {contact && (
                <CompactContactHeader
                  contact={{
                    id: contact.id,
                    firstName: contact.firstName,
                    lastName: contact.lastName,
                    email: contact.email,
                    phone: contact.phone ?? null,
                    jobTitle: null,
                    company: contact.company,
                    city: null,
                    country: null,
                    avatar: null,
                    lifecycleStage: null,
                    leadScore: null,
                  }}
                  onEdit={() => setIsEditDialogOpen(true)}
                />
              )}
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto">
              {/* Related Tasks */}
              <CollapsibleSection title="Related Tasks" defaultOpen>
                <RelatedTasks conversationId={conversation.id} />
              </CollapsibleSection>

              {/* Activity Timeline */}
              {contactId && (
                <CollapsibleSection title="Activity" defaultOpen>
                  <ActivityTimeline contactId={contactId} maxHeight="300px" />
                </CollapsibleSection>
              )}

              {/* Previous Conversations */}
              {contactId && (
                <CollapsibleSection title="Previous Conversations" defaultOpen>
                  <PreviousConversations
                    contactId={contactId}
                    currentConversationId={conversation.id}
                    onConversationClick={handleConversationClick}
                    maxHeight="250px"
                  />
                </CollapsibleSection>
              )}
            </div>
          </>
        ) : (
          /* Copilot Tab - AI Chat Interface */
          <CopilotPanel conversation={conversation} />
        )}
      </div>

      {/* Edit Contact Dialog */}
      {contact && (
        <ContactFormDialog
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
          mode="edit"
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Simplified Contact from conversation, dialog will fetch full details
          contact={contact as any}
          onSubmit={handleEditContact}
          isSubmitting={updateContactMutation.isPending}
        />
      )}
    </div>
  )
}
