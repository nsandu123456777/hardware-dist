/**
 * Connect Instagram Dialog
 *
 * Dialog for connecting an Instagram DM channel.
 * Instagram Business accounts are linked to Facebook Pages.
 */

import { useState } from 'react'
import { Loader2, Instagram, AlertCircle, ExternalLink } from 'lucide-react'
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
import { useConnectInstagram } from '@/hooks/api/useChannels'
import { getApiErrorMessage } from '@/lib/api-errors'

interface ConnectInstagramDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface FormErrors {
  pageId?: string
  pageAccessToken?: string
  general?: string
}

export function ConnectInstagramDialog({ open, onOpenChange }: ConnectInstagramDialogProps) {
  const [pageId, setPageId] = useState('')
  const [pageAccessToken, setPageAccessToken] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})

  const connectMutation = useConnectInstagram()

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {}

    // Page ID validation
    if (!pageId) {
      newErrors.pageId = 'Facebook Page ID is required'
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
      setErrors({ general: getApiErrorMessage(error, 'Failed to connect Instagram') })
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
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500/10 to-pink-500/10">
              <Instagram className="h-5 w-5 text-pink-500" />
            </div>
            <div>
              <DialogTitle>Connect Instagram DM</DialogTitle>
              <DialogDescription>Connect your Instagram Business account</DialogDescription>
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
            <Label htmlFor="ig-pageId">Facebook Page ID</Label>
            <Input
              id="ig-pageId"
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              placeholder="123456789012345"
              className={errors.pageId ? 'border-destructive' : ''}
            />
            {errors.pageId && <p className="text-sm text-destructive">{errors.pageId}</p>}
            <p className="text-xs text-muted-foreground">Instagram Business accounts are linked to Facebook Pages</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ig-pageAccessToken">Page Access Token</Label>
            <Input
              id="ig-pageAccessToken"
              type="password"
              value={pageAccessToken}
              onChange={(e) => setPageAccessToken(e.target.value)}
              placeholder="Your page access token"
              className={errors.pageAccessToken ? 'border-destructive' : ''}
            />
            {errors.pageAccessToken && <p className="text-sm text-destructive">{errors.pageAccessToken}</p>}
            <p className="text-xs text-muted-foreground">Token with instagram_manage_messages permission</p>
          </div>

          <div className="rounded-lg border bg-muted/50 p-3 text-sm">
            <p className="font-medium mb-2">Requirements:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground text-xs">
              <li>Instagram Business or Creator account</li>
              <li>Connected to a Facebook Page</li>
              <li>Page access token with instagram_manage_messages permission</li>
            </ul>
            <a
              href="https://developers.facebook.com/docs/instagram-api/getting-started"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-primary hover:underline mt-2 text-xs"
            >
              Instagram API Guide <ExternalLink className="h-3 w-3 ml-1" />
            </a>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={connectMutation.isPending}>
              {connectMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Connect Instagram
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
