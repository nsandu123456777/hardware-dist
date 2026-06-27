/**
 * Connect Telegram Dialog
 *
 * Dialog for connecting a Telegram bot channel.
 */

import { useState } from 'react'
import { Loader2, Send, AlertCircle, ExternalLink } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useConnectTelegram } from '@/hooks/api/useChannels'
import { getApiErrorMessage } from '@/lib/api-errors'

interface ConnectTelegramDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface FormErrors {
  botToken?: string
  general?: string
}

export function ConnectTelegramDialog({ open, onOpenChange }: ConnectTelegramDialogProps) {
  const [botToken, setBotToken] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})

  const connectMutation = useConnectTelegram()

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {}

    // Bot token validation
    if (!botToken) {
      newErrors.botToken = 'Bot token is required'
    } else if (!/^\d+:[A-Za-z0-9_-]{35,}$/.test(botToken)) {
      newErrors.botToken = 'Invalid Telegram bot token format'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) return

    try {
      await connectMutation.mutateAsync({ botToken })

      // Reset form and close dialog on success
      setBotToken('')
      setErrors({})
      onOpenChange(false)
    } catch (error: unknown) {
      setErrors({ general: getApiErrorMessage(error, 'Failed to connect Telegram') })
    }
  }

  const handleClose = () => {
    setBotToken('')
    setErrors({})
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/10">
              <Send className="h-5 w-5 text-sky-500" />
            </div>
            <div>
              <DialogTitle>Connect Telegram</DialogTitle>
              <DialogDescription>Connect a Telegram bot to receive messages</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.general && (
            <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              {errors.general}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="botToken">Bot Token</Label>
            <Input
              id="botToken"
              type="password"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz..."
              className={errors.botToken ? 'border-destructive' : ''}
            />
            {errors.botToken && <p className="text-sm text-destructive">{errors.botToken}</p>}
          </div>

          <div className="rounded-lg border bg-muted/50 p-3 text-sm">
            <p className="font-medium mb-2">How to get a bot token:</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground text-xs">
              <li>Open Telegram and search for @BotFather</li>
              <li>Send /newbot and follow the prompts</li>
              <li>Copy the token BotFather gives you</li>
            </ol>
            <a
              href="https://core.telegram.org/bots#how-do-i-create-a-bot"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-primary hover:underline mt-2 text-xs"
            >
              Telegram Bot Guide <ExternalLink className="h-3 w-3 ml-1" />
            </a>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={connectMutation.isPending}>
              {connectMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Connect Telegram
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
