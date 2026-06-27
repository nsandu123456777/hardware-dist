/**
 * ConversationDetail Component
 *
 * Main container for viewing and interacting with a conversation.
 * Includes header, message thread, and composer.
 */

import { Mail } from 'lucide-react'
import { toast } from 'sonner'
import { ConversationHeader } from './ConversationHeader'
import { MessageThread } from './MessageThread'
import { MessageComposer } from './MessageComposer'
import { MessageListSkeleton } from './MessageListSkeleton'
import { Skeleton } from '@/components/ui/skeleton'
import { CreateContactFromInboxDialog } from '../CreateContactFromInboxDialog'
import { CreateTaskDialog, LinkDealDialog } from '../QuickActions'
import { RfqQuoteDialog } from '../RfqQuoteDialog'
import { ParseCandidateDrawer } from '@/components/recruitment/ParseCandidateDrawer'
import { useCandidateByConversation } from '@/hooks/api/useRecruitment'
import { useQuoteRequestByConversation } from '@/hooks/api/useQuoteRequests'
import {
  useConversation,
  useUpdateConversation,
  useSendMessage,
  useDeleteMessage,
  useInboxEmailConnections,
  useCreateScheduledMessage,
  type ConversationStatus,
  type CreateMessageData,
} from '@/hooks/api/useInbox'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useAuthStore } from '@/store/auth'
import { useState, useCallback } from 'react'

interface ConversationDetailProps {
  conversationId: string | null
  onToggleContactPanel?: () => void
  isContactPanelOpen?: boolean
  onCreateTag?: () => void
}

export function ConversationDetail({
  conversationId,
  onToggleContactPanel,
  isContactPanelOpen,
  onCreateTag,
}: ConversationDetailProps) {
  const [isCreateContactOpen, setIsCreateContactOpen] = useState(false)
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false)
  const [isLinkDealOpen, setIsLinkDealOpen] = useState(false)
  const [isParseQuoteOpen, setIsParseQuoteOpen] = useState(false)
  const [isParseCandidateOpen, setIsParseCandidateOpen] = useState(false)

  const user = useAuthStore((state) => state.user)
  const tenants = useAuthStore((state) => state.tenants)
  const { data: conversation, isLoading } = useConversation(conversationId || '')
  // R.4: surface an existing candidate (if any) so the header can swap
  // "Parse Candidate" → "View Candidate". Only fires for conversations on
  // the recruitment workflow.
  const recruitmentEnabled = conversation?.workflow === 'recruitment'
  const { data: existingCandidate } = useCandidateByConversation(
    recruitmentEnabled ? (conversationId ?? null) : null
  )
  // Surface an existing quote request so the header can swap "Parse for Quote"
  // → "Continue quote request" (parsed/reviewed) or "View quote" (quoted).
  const { data: existingQuoteRequest } = useQuoteRequestByConversation(
    conversation && conversation.workflow !== 'recruitment' ? (conversationId ?? null) : null
  )
  const { data: teamMembersData } = useTeamMembers()
  const { data: emailConnections } = useInboxEmailConnections()
  const updateMutation = useUpdateConversation()
  const sendMessageMutation = useSendMessage()
  const deleteMessage = useDeleteMessage()
  const scheduleMessageMutation = useCreateScheduledMessage()

  const teamMembers = teamMembersData?.members || []

  // Check if user is admin (for message deletion permissions)
  const isAdmin = tenants.some((tm) => tm.role?.name === 'Owner' || tm.role?.name === 'Admin')

  // Parse sender info for create contact dialog
  const parseSenderInfo = () => {
    if (!conversation) return { email: '', firstName: '', lastName: '' }

    const senderName = conversation.senderName || ''
    const parts = senderName.split(' ')
    return {
      email: conversation.senderEmail || '',
      firstName: parts[0] || conversation.senderEmail?.split('@')[0] || '',
      lastName: parts.slice(1).join(' ') || '',
    }
  }

  // Get contact name for dialogs
  const getContactName = () => {
    if (conversation?.contact) {
      return `${conversation.contact.firstName} ${conversation.contact.lastName}`
    }
    return conversation?.senderName || undefined
  }

  const handleUpdateStatus = async (status: ConversationStatus) => {
    if (!conversationId) return

    try {
      await updateMutation.mutateAsync({
        id: conversationId,
        data: { status },
      })
      toast.success(
        status === 'closed'
          ? 'Conversation closed'
          : status === 'archived'
            ? 'Conversation archived'
            : 'Conversation reopened'
      )
    } catch {
      toast.error('Failed to update conversation')
    }
  }

  const handleAssign = async (userId: string | null) => {
    if (!conversationId) return

    try {
      await updateMutation.mutateAsync({
        id: conversationId,
        data: { assignedTo: userId },
      })
      toast.success(userId ? 'Conversation assigned' : 'Conversation unassigned')
    } catch {
      toast.error('Failed to update assignment')
    }
  }

  const handleSendMessage = async (
    content: string,
    attachments?: CreateMessageData['attachments'],
    htmlContent?: string,
    isPrivate?: boolean,
    mentions?: string[],
    emailConnectionId?: string
  ) => {
    if (!conversationId) return

    try {
      await sendMessageMutation.mutateAsync({
        conversationId,
        data: {
          content,
          attachments,
          htmlContent,
          isPrivate,
          mentions,
          emailConnectionId,
        },
        // Pass sender info for optimistic message display
        sender: user
          ? {
              id: user.id,
              firstName: user.firstName,
              lastName: user.lastName,
            }
          : undefined,
        channel: conversation?.channel,
      })
      toast.success('Message sent')
    } catch {
      toast.error('Failed to send message')
    }
  }

  const handleScheduleMessage = async (
    content: string,
    scheduledFor: Date,
    attachments?: CreateMessageData['attachments'],
    htmlContent?: string,
    emailConnectionId?: string
  ) => {
    if (!conversationId) return

    try {
      await scheduleMessageMutation.mutateAsync({
        conversationId,
        content,
        scheduledFor: scheduledFor.toISOString(),
        attachments,
        htmlContent,
        emailConnectionId,
      })
      // Toast is shown by the mutation hook
    } catch {
      // Error toast is shown by the mutation hook
    }
  }

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      if (!conversationId) return
      deleteMessage.mutate({ conversationId, messageId })
    },
    [conversationId, deleteMessage]
  )

  // Loading state
  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col bg-background/50">
        {/* Skeleton header */}
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-8 w-8 rounded" />
        </div>
        {/* Skeleton messages */}
        <div className="flex-1 overflow-hidden">
          <MessageListSkeleton count={6} />
        </div>
      </div>
    )
  }

  // No conversation selected
  if (!conversationId || !conversation) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center">
          <Mail className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <p className="mt-4 text-lg font-medium">Select a conversation</p>
          <p className="text-sm text-muted-foreground">Choose a conversation from the list to view messages</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col min-w-0 min-h-0">
      <ConversationHeader
        conversation={conversation}
        teamMembers={teamMembers}
        currentUserId={user?.id}
        onUpdateStatus={handleUpdateStatus}
        onAssign={handleAssign}
        onCreateContact={() => setIsCreateContactOpen(true)}
        onCreateTask={() => setIsCreateTaskOpen(true)}
        onCreateDeal={() => setIsLinkDealOpen(true)}
        onToggleContactPanel={onToggleContactPanel}
        isContactPanelOpen={isContactPanelOpen}
        isUpdating={updateMutation.isPending}
        onCreateTag={onCreateTag}
        // Quoting parse stays available unless this conversation explicitly
        // landed on the recruitment intake — preserving existing behavior for
        // tenants without a workflow configured (workflow === null).
        onParseForQuote={
          conversation.workflow === 'recruitment' ? undefined : () => setIsParseQuoteOpen(true)
        }
        quoteRequestId={existingQuoteRequest?.id ?? null}
        viewQuoteId={existingQuoteRequest?.status === 'quoted' ? (existingQuoteRequest.quoteId ?? null) : null}
        onParseCandidate={recruitmentEnabled ? () => setIsParseCandidateOpen(true) : undefined}
        existingCandidateId={existingCandidate?.id ?? null}
      />

      <MessageThread
        conversation={conversation}
        messages={conversation.messages || []}
        activities={conversation.activities || []}
        currentUserId={user?.id}
        isAdmin={isAdmin}
        onDeleteMessage={handleDeleteMessage}
      />

      {conversation.status !== 'archived' && (
        <MessageComposer
          channel={conversation.channel}
          contactId={conversation.contactId}
          contactName={
            conversation.contact
              ? `${conversation.contact.firstName} ${conversation.contact.lastName}`
              : conversation.senderName || undefined
          }
          companyId={conversation.contact?.company?.id || null}
          onSend={handleSendMessage}
          onSchedule={handleScheduleMessage}
          disabled={sendMessageMutation.isPending || scheduleMessageMutation.isPending}
          conversationEmailConnectionId={conversation.emailConnectionId}
          availableEmailConnections={conversation.channel === 'email' ? emailConnections : undefined}
        />
      )}

      {/* Create Contact Dialog */}
      <CreateContactFromInboxDialog
        open={isCreateContactOpen}
        onOpenChange={setIsCreateContactOpen}
        conversationId={conversationId}
        defaultValues={parseSenderInfo()}
      />

      {/* Create Task Dialog */}
      <CreateTaskDialog
        open={isCreateTaskOpen}
        onOpenChange={setIsCreateTaskOpen}
        contactId={conversation.contactId}
        contactName={getContactName()}
        conversationId={conversation.id}
        conversationSubject={conversation.subject}
      />

      {/* Link Deal Dialog */}
      <LinkDealDialog
        open={isLinkDealOpen}
        onOpenChange={setIsLinkDealOpen}
        contactId={conversation.contactId}
        contactName={getContactName()}
        companyId={conversation.contact?.company?.id || null}
      />

      {/* Hardware Distribution: match the latest inbound RFQ against the
          catalogue and draft a quote (deterministic — no LLM). */}
      <RfqQuoteDialog
        open={isParseQuoteOpen}
        onOpenChange={setIsParseQuoteOpen}
        rfqText={
          (conversation.messages ?? [])
            .filter((m) => m.direction === 'inbound' && !m.isDeleted && m.content)
            .slice(-1)[0]?.content ??
          (conversation.messages ?? [])
            .filter((m) => !m.isDeleted && m.content)
            .map((m) => m.content)
            .join('\n\n') ??
          ''
        }
        contactId={conversation.contactId}
        accountName={conversation.senderName ?? undefined}
      />

      {/* Phase R.4 — recruitment parse drawer. Only rendered when the
          conversation is on the recruitment workflow. */}
      {recruitmentEnabled && (
        <ParseCandidateDrawer
          open={isParseCandidateOpen}
          onOpenChange={setIsParseCandidateOpen}
          conversation={conversation}
        />
      )}
    </div>
  )
}
