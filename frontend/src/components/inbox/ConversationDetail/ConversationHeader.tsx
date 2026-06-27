/**
 * ConversationHeader Component
 *
 * Displays contact information, channel, status, and quick actions
 * for the selected conversation.
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MoreHorizontal,
  User,
  UserPlus,
  ExternalLink,
  PanelRight,
  CheckSquare,
  Briefcase,
  Link as LinkIcon,
  Unlink,
  Wand2,
  FileText,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { ChannelIcon } from '../shared/ChannelIcon'
import { getChannelConfig } from '../ContactPanel/channelConfig'
import { AssigneeSelector } from './AssigneeSelector'
import { TagPicker } from '../Organization/TagPicker'
import { ContactLinkDialog } from '../ContactLinkDialog'
import { cn } from '@/utils/cn'
import { useContactChannels, useUnlinkContact } from '@/hooks/api/useInbox'
import { toast } from 'sonner'
import type { Conversation, ConversationStatus } from '@/hooks/api/useInbox'
import type { TeamMember } from '@/hooks/api/useTeamMembers'

interface ConversationHeaderProps {
  conversation: Conversation
  teamMembers: TeamMember[]
  currentUserId?: string
  onUpdateStatus: (status: ConversationStatus) => void
  onAssign: (userId: string | null) => void
  onCreateContact: () => void
  onCreateTask?: () => void
  onCreateDeal?: () => void
  onToggleContactPanel?: () => void
  isContactPanelOpen?: boolean
  isUpdating?: boolean
  onCreateTag?: () => void
  /** NSA Security extension — when present, renders a "Parse for Quote" action. */
  onParseForQuote?: () => void
  /** When this conversation already has a quote request, swap the parse CTA:
   *  - quoted (viewQuoteId set) → "View quote" link to the quote
   *  - parsed/reviewed (only quoteRequestId) → "Continue quote request" link */
  quoteRequestId?: string | null
  viewQuoteId?: string | null
  /** NSA Recruitment (R.4) — opens the parse drawer when the conversation
   *  is on the recruitment intake address. */
  onParseCandidate?: () => void
  /** When this conversation already has a candidate, swap "Parse Candidate"
   *  for a "View Candidate" link rather than re-parsing. */
  existingCandidateId?: string | null
}

export function ConversationHeader({
  conversation,
  teamMembers,
  currentUserId,
  onUpdateStatus,
  onAssign,
  onCreateContact,
  onCreateTask,
  onCreateDeal,
  onToggleContactPanel,
  isContactPanelOpen,
  isUpdating,
  onCreateTag,
  onParseForQuote,
  quoteRequestId,
  viewQuoteId,
  onParseCandidate,
  existingCandidateId,
}: ConversationHeaderProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)
  const unlinkMutation = useUnlinkContact()

  // Get contact channels for cross-channel indicator
  const { data: channelsData } = useContactChannels(conversation?.contactId)
  const otherChannels = channelsData?.channels.filter((c) => c !== conversation?.channel) || []

  const handleUnlink = async () => {
    if (!conversation) return
    try {
      await unlinkMutation.mutateAsync(conversation.id)
      toast.success('Contact unlinked')
    } catch {
      toast.error('Failed to unlink contact')
    }
  }

  const getContactName = () => {
    if (conversation.contact) {
      return `${conversation.contact.firstName} ${conversation.contact.lastName}`
    }
    if (conversation.senderName) {
      return conversation.senderName
    }
    if (conversation.senderEmail) {
      return conversation.senderEmail.split('@')[0]
    }
    return 'Unknown Sender'
  }

  const getContactEmail = () => {
    return conversation.contact?.email || conversation.senderEmail || ''
  }

  const getContactCompany = () => {
    return conversation.contact?.company?.name || ''
  }

  const getContactInitials = () => {
    const name = getContactName()
    return (
      name
        .split(' ')
        .map((n) => n?.[0] || '')
        .join('')
        .slice(0, 2) || '?'
    )
  }

  return (
    <TooltipProvider>
      <div className="flex items-center justify-between border-b p-4">
        {/* Contact Info */}
        <div className="flex items-center gap-4 min-w-0">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarFallback className="bg-primary/10 text-primary text-xs">{getContactInitials()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold truncate">{getContactName()}</p>
              <ChannelIcon channel={conversation.channel} />
              {/* Cross-channel indicator - shows when contact has conversations on other channels */}
              {otherChannels.length > 0 && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <span>Also on:</span>
                  {otherChannels.map((channel) => {
                    const config = getChannelConfig(channel)
                    const Icon = config.icon
                    return (
                      <Tooltip key={channel}>
                        <TooltipTrigger>
                          <Icon className={cn('h-4 w-4', config.color)} />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{config.label}</p>
                        </TooltipContent>
                      </Tooltip>
                    )
                  })}
                </div>
              )}
            </div>
            <p className="text-sm text-muted-foreground truncate">
              {getContactEmail()}
              {getContactCompany() && ` \u2022 ${getContactCompany()}`}
            </p>
            {conversation.channel === 'email' && conversation.emailConnection && (
              <p className="text-xs text-muted-foreground mt-1">via {conversation.emailConnection.emailAddress}</p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Contact Panel Toggle */}
          {onToggleContactPanel && (
            <Button
              variant={isContactPanelOpen ? 'secondary' : 'ghost'}
              size="icon"
              onClick={onToggleContactPanel}
              title={isContactPanelOpen ? 'Hide contact panel' : 'Show contact panel'}
            >
              <PanelRight className="h-5 w-5" />
            </Button>
          )}

          {/* Link/Unlink contact button */}
          {conversation?.contactId ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={handleUnlink}
                  disabled={unlinkMutation.isPending}
                >
                  <Unlink className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Unlink contact</TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setLinkDialogOpen(true)}>
                  <LinkIcon className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Link contact</TooltipContent>
            </Tooltip>
          )}

          {/* Assignee selector */}
          <AssigneeSelector
            conversationId={conversation.id}
            currentAssigneeId={conversation.assignedTo}
            currentAssignee={conversation.assignee ?? null}
            teamMembers={teamMembers}
            currentUserId={currentUserId}
            onAssign={onAssign}
            isUpdating={isUpdating}
          />

          {/* Tag picker */}
          <TagPicker
            conversationId={conversation.id}
            currentTagIds={conversation.tags?.map((t) => t.id) || []}
            onCreateTag={onCreateTag}
          />

          {/* Status selector */}
          <Select
            value={conversation.status}
            onValueChange={(status) => onUpdateStatus(status as ConversationStatus)}
            disabled={isUpdating}
          >
            <SelectTrigger className="w-28 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  Pending
                </div>
              </SelectItem>
              <SelectItem value="open">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                  Open
                </div>
              </SelectItem>
              <SelectItem value="closed">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-gray-500" />
                  Closed
                </div>
              </SelectItem>
              <SelectItem value="archived">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-500" />
                  Archived
                </div>
              </SelectItem>
            </SelectContent>
          </Select>

          {/* NSA: quote workflow — one of three states:
              quoted → View quote · parsed/reviewed → Continue quote request · none → Parse for Quote */}
          {viewQuoteId ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/billing/quotes/${viewQuoteId}`}>
                    <FileText className="mr-1.5 h-3.5 w-3.5" />
                    View quote
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent>This enquiry has been quoted — open the generated quote.</TooltipContent>
            </Tooltip>
          ) : quoteRequestId ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/security/quote-requests/${quoteRequestId}`}>
                    <FileText className="mr-1.5 h-3.5 w-3.5" />
                    Continue quote request
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Review the parsed enquiry and generate the quote.</TooltipContent>
            </Tooltip>
          ) : (
            onParseForQuote && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="sm" onClick={onParseForQuote}>
                    <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                    Draft Quote
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Match this enquiry against the catalogue and draft a quote.
                </TooltipContent>
              </Tooltip>
            )
          )}

          {/* NSA Recruitment (Phase R.4) — only one of two states is rendered:
              the parse CTA when no candidate exists yet, OR a "View Candidate"
              link once parsing has happened. */}
          {onParseCandidate && !existingCandidateId && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" onClick={onParseCandidate}>
                  <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                  Parse Candidate
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                AI-extract the candidate profile from attached recruitment documents.
              </TooltipContent>
            </Tooltip>
          )}
          {existingCandidateId && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/recruitment/candidates/${existingCandidateId}`}>
                    <User className="mr-1.5 h-3.5 w-3.5" />
                    View Candidate
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent>This conversation has already been parsed.</TooltipContent>
            </Tooltip>
          )}

          {/* More actions dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {/* Contact-related actions */}
              {conversation.contactId ? (
                <>
                  <DropdownMenuItem asChild>
                    <Link to={`/contacts/${conversation.contactId}`}>
                      <User className="mr-2 h-4 w-4" />
                      View Contact
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to={`/contacts/${conversation.contactId}`} target="_blank">
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Open in New Tab
                    </Link>
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onClick={onCreateContact}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Create Contact
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onCreateTask}>
                <CheckSquare className="mr-2 h-4 w-4" />
                Create Task
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onCreateDeal}>
                <Briefcase className="mr-2 h-4 w-4" />
                Create Deal
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Contact Link Dialog */}
        {conversation && (
          <ContactLinkDialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen} conversationId={conversation.id} />
        )}
      </div>
    </TooltipProvider>
  )
}
