/**
 * QuickActionsBar Component
 *
 * Single dropdown button that opens upward with quick action options
 * for sending booking links, quotes, creating tasks, and linking deals.
 */

import { useState } from 'react'
import { Calendar, FileText, CheckSquare, Briefcase, Receipt, MoreHorizontal, Car, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
// toast import available for future use
import { SendBookingLinkDialog } from './SendBookingLinkDialog'
import { SendQuoteDialog } from './SendQuoteDialog'
import { CreateTaskDialog } from './CreateTaskDialog'
import { LinkDealDialog } from './LinkDealDialog'
import { SendTestDriveLinkDialog } from './SendTestDriveLinkDialog'
import { SendClaimFormDialog } from './SendClaimFormDialog'
import type { ConversationChannel } from '@/hooks/api/useInbox'

interface QuickActionsBarProps {
  channel: ConversationChannel
  contactId: string | null
  contactName?: string
  companyId?: string | null
  onInsertText: (text: string) => void
  disabled?: boolean
}

export function QuickActionsBar({
  channel: _channel,
  contactId,
  contactName,
  companyId,
  onInsertText,
  disabled,
}: QuickActionsBarProps) {
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false)
  const [quoteDialogOpen, setQuoteDialogOpen] = useState(false)
  const [taskDialogOpen, setTaskDialogOpen] = useState(false)
  const [dealDialogOpen, setDealDialogOpen] = useState(false)
  const [testDriveDialogOpen, setTestDriveDialogOpen] = useState(false)
  const [claimFormDialogOpen, setClaimFormDialogOpen] = useState(false)
  const [_invoiceDialogOpen, setInvoiceDialogOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-9 w-9 p-0 rounded-lg bg-muted/50 hover:bg-muted"
            title="Quick actions"
            disabled={disabled}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-48">
          <DropdownMenuItem onClick={() => setBookingDialogOpen(true)}>
            <Calendar className="h-4 w-4" />
            Send meeting link
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTestDriveDialogOpen(true)}>
            <Car className="h-4 w-4" />
            Send test drive link
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setQuoteDialogOpen(true)}>
            <FileText className="h-4 w-4" />
            Send quote
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTaskDialogOpen(true)}>
            <CheckSquare className="h-4 w-4" />
            Create task
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDealDialogOpen(true)}>
            <Briefcase className="h-4 w-4" />
            Link to deal
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setClaimFormDialogOpen(true)}>
            <ShieldAlert className="h-4 w-4" />
            Send claim form
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setInvoiceDialogOpen(true)}>
            <Receipt className="h-4 w-4" />
            Send invoice
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Dialogs */}
      <SendBookingLinkDialog open={bookingDialogOpen} onOpenChange={setBookingDialogOpen} onInsert={onInsertText} />

      <SendQuoteDialog
        open={quoteDialogOpen}
        onOpenChange={setQuoteDialogOpen}
        onInsert={onInsertText}
        contactId={contactId}
      />

      <CreateTaskDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        contactId={contactId}
        contactName={contactName}
      />

      <LinkDealDialog
        open={dealDialogOpen}
        onOpenChange={setDealDialogOpen}
        contactId={contactId}
        contactName={contactName}
        companyId={companyId}
      />

      <SendTestDriveLinkDialog
        open={testDriveDialogOpen}
        onOpenChange={setTestDriveDialogOpen}
        onInsert={onInsertText}
        contactId={contactId}
        contactName={contactName}
      />

      <SendClaimFormDialog
        open={claimFormDialogOpen}
        onOpenChange={setClaimFormDialogOpen}
        onInsert={onInsertText}
        contactId={contactId}
        contactName={contactName}
      />
    </>
  )
}
