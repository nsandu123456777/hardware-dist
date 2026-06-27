import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Loader2, Eye, EyeOff } from 'lucide-react'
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
import { useChannels, useConnectInstagram, useDisconnectChannel } from '@/hooks/api/useChannels'

const instagramSchema = z.object({
  pageId: z.string().regex(/^\d+$/, 'Page ID must be numeric'),
  pageAccessToken: z.string().min(1, 'Page access token is required'),
})

type InstagramFormData = z.infer<typeof instagramSchema>

export default function InstagramDetailPage() {
  const [showToken, setShowToken] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: channels, refetch } = useChannels()
  const connectInstagram = useConnectInstagram()
  const disconnectChannel = useDisconnectChannel()

  const instagramChannels = channels?.filter((c) => c.type === 'instagram') ?? []

  const form = useForm<InstagramFormData>({
    resolver: zodResolver(instagramSchema),
    defaultValues: {
      pageId: '',
      pageAccessToken: '',
    },
  })

  const onSubmit = async (data: InstagramFormData) => {
    try {
      await connectInstagram.mutateAsync(data)
      toast.success('Instagram account connected')
      form.reset()
      refetch()
    } catch {
      toast.error('Failed to connect Instagram account')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await disconnectChannel.mutateAsync(deleteId)
      toast.success('Account disconnected')
      refetch()
    } catch {
      toast.error('Failed to disconnect account')
    } finally {
      setDeleteId(null)
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="instagram"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect your Instagram Business account to receive and respond to direct messages.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Receive Instagram Direct Messages</li>
              <li>Reply to conversations</li>
              <li>Link conversations to contacts</li>
              <li>Requires Instagram Business account linked to Facebook page</li>
            </ul>
            <div className="rounded-lg border bg-muted/50 p-3 mt-4">
              <p className="font-medium text-sm mb-1">Requirements:</p>
              <ul className="list-inside list-disc text-xs space-y-1">
                <li>Instagram Business or Creator account</li>
                <li>Linked to a Facebook Page</li>
                <li>Meta app with Instagram Messaging API enabled</li>
              </ul>
            </div>
          </div>
        }
        connectedSection={
          instagramChannels.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-medium">Connected Accounts ({instagramChannels.length})</h2>
              <div className="space-y-3">
                {instagramChannels.map((channel) => (
                  <ConnectionCard
                    key={channel.id}
                    identifier={channel.identifier || channel.name || 'Instagram Account'}
                    status={channel.status}
                    copyable
                    actions={{
                      onDelete: () => setDeleteId(channel.id),
                    }}
                    loading={{
                      deleting: disconnectChannel.isPending && deleteId === channel.id,
                    }}
                  />
                ))}
              </div>
            </div>
          ) : null
        }
        addSection={
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pageId">Instagram User ID *</Label>
              <Input id="pageId" {...form.register('pageId')} placeholder="123456789012345" />
              {form.formState.errors.pageId && (
                <p className="text-sm text-destructive">{form.formState.errors.pageId.message}</p>
              )}
              <p className="text-xs text-muted-foreground">Your Instagram Business account ID</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pageAccessToken">Page Access Token *</Label>
              <div className="relative">
                <Input
                  id="pageAccessToken"
                  type={showToken ? 'text' : 'password'}
                  {...form.register('pageAccessToken')}
                  placeholder="Your page access token"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowToken(!showToken)}
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {form.formState.errors.pageAccessToken && (
                <p className="text-sm text-destructive">{form.formState.errors.pageAccessToken.message}</p>
              )}
              <p className="text-xs text-muted-foreground">From the linked Facebook page with Instagram permissions</p>
            </div>

            <Button type="submit" disabled={connectInstagram.isPending}>
              {connectInstagram.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect Instagram'
              )}
            </Button>
          </form>
        }
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Instagram Account</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to disconnect this Instagram account?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
