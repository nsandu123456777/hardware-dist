/**
 * Connect Facebook Dialog
 *
 * Dialog for connecting a Facebook Messenger channel.
 */

import { useState } from 'react'
import { Loader2, Facebook, AlertCircle, ExternalLink } from 'lucide-react'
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
import { useConnectFacebook } from '@/hooks/api/useChannels'
import { getApiErrorMessage } from '@/lib/api-errors'

interface ConnectFacebookDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface FormErrors {
  pageId?: string
  pageAccessToken?: string
  general?: string
}

export function ConnectFacebookDialog({ open, onOpenChange }: ConnectFacebookDialogProps) {
  const [pageId, setPageId] = useState('')
  const [pageAccessToken, setPageAccessToken] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})

  const connectMutation = useConnectFacebook()

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {}

    // Page ID validation
    if (!pageId) {
      newErrors.pageId = 'Page ID is required'
    } else if (!/^\d+$/.test(pageId)) {
      newErrors.pageId = 'Page ID must be numeric'
    }

    // Page Access Token validation
    if (!pageAccessToken) {
      newErrors.pageAccessToken = 'Page access token is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) return

    try {
      await connectMutation.mutateAsync({ pageId, pageAccessToken })

      // Reset form and close dialog on success
      setPageId('')
      setPageAccessToken('')
      setErrors({})
      onOpenChange(false)
    } catch (error: unknown) {
      setErrors({ general: getApiErrorMessage(error, 'Failed to connect Facebook') })
    }
  }

  const handleClose = () => {
    setPageId('')
    setPageAccessToken('')
    setErrors({})
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600/10">
              <Facebook className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <DialogTitle>Connect Facebook Messenger</DialogTitle>
              <DialogDescription>Connect your Facebook Page to receive messages</DialogDescription>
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
            <Label htmlFor="pageId">Page ID</Label>
            <Input
              id="pageId"
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              placeholder="123456789012345"
              className={errors.pageId ? 'border-destructive' : ''}
            />
            {errors.pageId && <p className="text-sm text-destructive">{errors.pageId}</p>}
            <p className="text-xs text-muted-foreground">Your Facebook Page ID (found in Page settings)</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pageAccessToken">Page Access Token</Label>
            <Input
              id="pageAccessToken"
              type="password"
              value={pageAccessToken}
              onChange={(e) => setPageAccessToken(e.target.value)}
              placeholder="Your page access token"
              className={errors.pageAccessToken ? 'border-destructive' : ''}
            />
            {errors.pageAccessToken && <p className="text-sm text-destructive">{errors.pageAccessToken}</p>}
            <p className="text-xs text-muted-foreground">Token with pages_messaging permission</p>
          </div>

          <div className="rounded-lg border bg-muted/50 p-3 text-sm">
            <p className="font-medium mb-2">How to get your credentials:</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground text-xs">
              <li>Go to Meta Business Suite &rarr; Your Page &rarr; Settings</li>
              <li>Find your Page ID in the "Page Info" section</li>
              <li>Use Meta's Graph API Explorer to get a page access token</li>
              <li>Ensure the token has pages_messaging permission</li>
            </ol>
            <a
              href="https://developers.facebook.com/docs/messenger-platform/getting-started"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-primary hover:underline mt-2 text-xs"
            >
              Messenger Setup Guide <ExternalLink className="h-3 w-3 ml-1" />
            </a>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={connectMutation.isPending}>
              {connectMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Connect Facebook
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
