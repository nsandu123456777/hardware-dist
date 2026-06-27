/**
 * Connect Web Chat Dialog
 *
 * Dialog for connecting a Web Chat widget to embed on websites.
 */

import { useState } from 'react'
import { Loader2, MessageCircle, AlertCircle, Copy, Check, Code } from 'lucide-react'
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
import { useConnectWebChat } from '@/hooks/api/useChannels'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { WebChatResult } from '@/types/channels'

interface ConnectWebChatDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface FormErrors {
  websiteUrl?: string
  general?: string
}

type DialogStep = 'form' | 'success'

export function ConnectWebChatDialog({ open, onOpenChange }: ConnectWebChatDialogProps) {
  const [step, setStep] = useState<DialogStep>('form')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [welcomeTitle, setWelcomeTitle] = useState('Hi there!')
  const [welcomeTagline, setWelcomeTagline] = useState('How can we help you today?')
  const [primaryColor, setPrimaryColor] = useState('#1F93FF')
  const [errors, setErrors] = useState<FormErrors>({})
  const [result, setResult] = useState<WebChatResult | null>(null)
  const [copied, setCopied] = useState(false)

  const connectMutation = useConnectWebChat()

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {}

    // Website URL validation
    if (!websiteUrl) {
      newErrors.websiteUrl = 'Website URL is required'
    } else {
      try {
        new URL(websiteUrl)
      } catch {
        newErrors.websiteUrl = 'Please enter a valid URL (e.g., https://example.com)'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) return

    try {
      const chatResult = await connectMutation.mutateAsync({
        websiteUrl,
        welcomeTitle: welcomeTitle || undefined,
        welcomeTagline: welcomeTagline || undefined,
        primaryColor: primaryColor || undefined,
      })

      setResult(chatResult)
      setStep('success')
    } catch (error: unknown) {
      setErrors({ general: getApiErrorMessage(error, 'Failed to create Web Chat') })
    }
  }

  const handleCopyScript = () => {
    if (result?.widgetScript) {
      navigator.clipboard.writeText(result.widgetScript)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleClose = () => {
    setStep('form')
    setWebsiteUrl('')
    setWelcomeTitle('Hi there!')
    setWelcomeTagline('How can we help you today?')
    setPrimaryColor('#1F93FF')
    setErrors({})
    setResult(null)
    setCopied(false)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10">
              <MessageCircle className="h-5 w-5 text-purple-500" />
            </div>
            <div>
              <DialogTitle>{step === 'form' ? 'Add Web Chat' : 'Web Chat Ready!'}</DialogTitle>
              <DialogDescription>
                {step === 'form'
                  ? 'Add a live chat widget to your website'
                  : 'Copy the code below to add chat to your website'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {step === 'form' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errors.general && (
              <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {errors.general}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="websiteUrl">Website URL</Label>
              <Input
                id="websiteUrl"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                className={errors.websiteUrl ? 'border-destructive' : ''}
              />
              {errors.websiteUrl && <p className="text-sm text-destructive">{errors.websiteUrl}</p>}
              <p className="text-xs text-muted-foreground">The website where you'll add the chat widget</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="welcomeTitle">Welcome Title</Label>
              <Input
                id="welcomeTitle"
                value={welcomeTitle}
                onChange={(e) => setWelcomeTitle(e.target.value)}
                placeholder="Hi there!"
              />
              <p className="text-xs text-muted-foreground">The greeting shown in the chat widget</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="welcomeTagline">Welcome Tagline</Label>
              <Input
                id="welcomeTagline"
                value={welcomeTagline}
                onChange={(e) => setWelcomeTagline(e.target.value)}
                placeholder="How can we help you today?"
              />
              <p className="text-xs text-muted-foreground">Subtitle shown below the welcome title</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="primaryColor">Widget Color</Label>
              <div className="flex gap-2">
                <Input
                  id="primaryColor"
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-14 cursor-pointer p-1"
                />
                <Input
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="#1F93FF"
                  className="flex-1"
                />
              </div>
              <p className="text-xs text-muted-foreground">Primary color for the chat widget</p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={connectMutation.isPending}>
                {connectMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Widget
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Embed Code</Label>
                <Button variant="ghost" size="sm" onClick={handleCopyScript} className="h-8">
                  {copied ? (
                    <>
                      <Check className="mr-2 h-4 w-4 text-green-500" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="mr-2 h-4 w-4" />
                      Copy Code
                    </>
                  )}
                </Button>
              </div>
              <div className="relative">
                <pre className="max-h-48 overflow-auto rounded-lg bg-muted p-4 text-xs">
                  <code>{result?.widgetScript}</code>
                </pre>
              </div>
              <p className="text-xs text-muted-foreground">
                Paste this code before the closing <code>&lt;/body&gt;</code> tag on your website
              </p>
            </div>

            <div className="rounded-lg border bg-muted/50 p-4">
              <div className="flex items-start gap-3">
                <Code className="mt-0.5 h-5 w-5 text-muted-foreground" />
                <div className="text-sm">
                  <p className="font-medium">Installation Instructions</p>
                  <ol className="mt-2 list-inside list-decimal space-y-1 text-muted-foreground">
                    <li>Copy the embed code above</li>
                    <li>Open your website's HTML file or template</li>
                    <li>
                      Paste the code just before the closing{' '}
                      <code className="rounded bg-muted px-1">&lt;/body&gt;</code> tag
                    </li>
                    <li>Save and deploy your changes</li>
                  </ol>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button onClick={handleClose}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
