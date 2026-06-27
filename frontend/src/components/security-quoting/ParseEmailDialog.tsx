import { useEffect, useState } from 'react'
import { Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useParseEmail } from '@/hooks/api/useQuoteRequests'

// Used by the inbox "Parse for Quote" button. Takes the conversation's latest
// message as the seed text; the operator can edit before submitting (some
// inbound bodies have signatures, threading, etc.). On success the dialog
// navigates to the QuoteRequest detail page.

interface ParseEmailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialText: string
  conversationId?: string | null
  messageId?: string | null
}

export function ParseEmailDialog({
  open,
  onOpenChange,
  initialText,
  conversationId,
  messageId,
}: ParseEmailDialogProps) {
  const [text, setText] = useState(initialText)
  const parse = useParseEmail()
  const navigate = useNavigate()

  // Reset to fresh initialText every time the dialog opens — inbox state
  // may change between opens.
  useEffect(() => {
    if (open) setText(initialText)
  }, [open, initialText])

  const submit = () => {
    parse.mutate(
      { text, conversationId: conversationId ?? null, messageId: messageId ?? null },
      {
        onSuccess: (qr) => {
          toast.success('Parsed — opening quote request')
          onOpenChange(false)
          navigate(`/security/quote-requests/${qr.id}`)
        },
        onError: (err) => {
          const message =
            err && typeof err === 'object' && 'response' in err
              ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message ??
                'Parse failed')
              : 'Parse failed'
          toast.error(message)
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Parse email into quote request</DialogTitle>
          <DialogDescription>
            The AI will extract structured fields from this text. Review and edit on the next screen
            before generating a quote.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="parse-text">Message text</Label>
          <Textarea
            id="parse-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            className="font-mono text-xs"
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={parse.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!text.trim() || parse.isPending}>
            <Wand2 className="mr-1.5 h-4 w-4" />
            {parse.isPending ? 'Parsing…' : 'Parse for quote'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
