import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Loader2, Copy, Code } from 'lucide-react'
import { IntegrationDetailLayout, ConnectionCard } from '@/components/settings/integrations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useChannels, useConnectWebChat, useDisconnectChannel, useChannelWidget } from '@/hooks/api/useChannels'

const webchatSchema = z.object({
  websiteUrl: z.string().url('Please enter a valid URL'),
  welcomeTitle: z.string().optional(),
  welcomeTagline: z.string().optional(),
  primaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color')
    .optional()
    .or(z.literal('')),
})

type WebchatFormData = z.infer<typeof webchatSchema>

export default function WebchatDetailPage() {
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [embedCodeChannelId, setEmbedCodeChannelId] = useState<string | null>(null)

  const { data: channels, refetch } = useChannels()
  const connectWebChat = useConnectWebChat()
  const disconnectChannel = useDisconnectChannel()

  // Fetch widget script when dialog opens
  const { data: widgetData } = useChannelWidget(embedCodeChannelId || '')

  const webchatChannels = channels?.filter((c) => c.type === 'chat') ?? []

  const form = useForm<WebchatFormData>({
    resolver: zodResolver(webchatSchema),
    defaultValues: {
      websiteUrl: '',
      welcomeTitle: '',
      welcomeTagline: '',
      primaryColor: '',
    },
  })

  const onSubmit = async (data: WebchatFormData) => {
    try {
      const result = await connectWebChat.mutateAsync(data)
      toast.success('Web Chat widget created')
      form.reset()
      refetch()
      // Show embed code dialog with the newly created channel
      if (result.id) {
        setEmbedCodeChannelId(result.id)
      }
    } catch {
      toast.error('Failed to create Web Chat widget')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await disconnectChannel.mutateAsync(deleteId)
      toast.success('Widget removed')
      refetch()
    } catch {
      toast.error('Failed to remove widget')
    } finally {
      setDeleteId(null)
    }
  }

  const handleCopyEmbedCode = () => {
    if (widgetData?.widgetScript) {
      navigator.clipboard.writeText(widgetData.widgetScript)
      toast.success('Embed code copied to clipboard')
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="webchat"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Add a chat widget to your website to let visitors start conversations directly.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Customizable chat widget appearance</li>
              <li>Welcome messages and taglines</li>
              <li>Real-time conversations</li>
              <li>Easy embed code for any website</li>
            </ul>
          </div>
        }
        connectedSection={
          webchatChannels.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Active Widgets ({webchatChannels.length})</h2>
              <div className="space-y-3">
                {webchatChannels.map((channel) => (
                  <ConnectionCard
                    key={channel.id}
                    identifier={channel.identifier || channel.name || 'Web Chat Widget'}
                    status={channel.status}
                    copyable
                    actions={{
                      onDelete: () => setDeleteId(channel.id),
                    }}
                    loading={{
                      deleting: disconnectChannel.isPending && deleteId === channel.id,
                    }}
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => setEmbedCodeChannelId(channel.id)}
                    >
                      <Code className="mr-2 h-4 w-4" />
                      View Embed Code
                    </Button>
                  </ConnectionCard>
                ))}
              </div>
            </div>
          ) : null
        }
        addSection={
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="websiteUrl">Website URL *</Label>
              <Input id="websiteUrl" {...form.register('websiteUrl')} placeholder="https://yourwebsite.com" />
              {form.formState.errors.websiteUrl && (
                <p className="text-sm text-destructive">{form.formState.errors.websiteUrl.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="welcomeTitle">Welcome Title (Optional)</Label>
              <Input id="welcomeTitle" {...form.register('welcomeTitle')} placeholder="Hi there!" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="welcomeTagline">Welcome Tagline (Optional)</Label>
              <Input
                id="welcomeTagline"
                {...form.register('welcomeTagline')}
                placeholder="We usually reply within a few hours"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="primaryColor">Primary Color (Optional)</Label>
              <div className="flex gap-2">
                <Input id="primaryColor" {...form.register('primaryColor')} placeholder="#6366f1" className="flex-1" />
                <input
                  type="color"
                  value={form.watch('primaryColor') || '#6366f1'}
                  onChange={(e) => form.setValue('primaryColor', e.target.value)}
                  className="h-10 w-10 cursor-pointer rounded border"
                />
              </div>
              {form.formState.errors.primaryColor && (
                <p className="text-sm text-destructive">{form.formState.errors.primaryColor.message}</p>
              )}
            </div>

            <Button type="submit" disabled={connectWebChat.isPending}>
              {connectWebChat.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Web Chat Widget'
              )}
            </Button>
          </form>
        }
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Web Chat Widget</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this widget? The embed code will stop working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Embed Code Dialog */}
      <Dialog open={!!embedCodeChannelId} onOpenChange={() => setEmbedCodeChannelId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Embed Code</DialogTitle>
            <DialogDescription>
              Add this code to your website, just before the closing &lt;/body&gt; tag.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <pre className="overflow-auto rounded-lg bg-muted p-4 text-sm">
              <code>{widgetData?.widgetScript || 'Loading...'}</code>
            </pre>
            <Button onClick={handleCopyEmbedCode} className="w-full" disabled={!widgetData?.widgetScript}>
              <Copy className="mr-2 h-4 w-4" />
              Copy Embed Code
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
