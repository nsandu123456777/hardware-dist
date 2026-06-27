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
import { useChannels, useConnectFacebook, useDisconnectChannel } from '@/hooks/api/useChannels'

const facebookSchema = z.object({
  pageId: z.string().regex(/^\d+$/, 'Page ID must be numeric'),
  pageAccessToken: z.string().min(1, 'Page access token is required'),
})

type FacebookFormData = z.infer<typeof facebookSchema>

export default function FacebookDetailPage() {
  const [showToken, setShowToken] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: channels, refetch } = useChannels()
  const connectFacebook = useConnectFacebook()
  const disconnectChannel = useDisconnectChannel()

  const facebookChannels = channels?.filter((c) => c.type === 'facebook') ?? []

  const form = useForm<FacebookFormData>({
    resolver: zodResolver(facebookSchema),
    defaultValues: {
      pageId: '',
      pageAccessToken: '',
    },
  })

  const onSubmit = async (data: FacebookFormData) => {
    try {
      await connectFacebook.mutateAsync(data)
      toast.success('Facebook page connected')
      form.reset()
      refetch()
    } catch {
      toast.error('Failed to connect Facebook page')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await disconnectChannel.mutateAsync(deleteId)
      toast.success('Page disconnected')
      refetch()
    } catch {
      toast.error('Failed to disconnect page')
    } finally {
      setDeleteId(null)
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="facebook"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect your Facebook page to receive and respond to Messenger messages.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Receive Facebook Messenger messages</li>
              <li>Reply to conversations</li>
              <li>Link conversations to contacts</li>
            </ul>
            <div className="rounded-lg border bg-muted/50 p-3 mt-4">
              <p className="font-medium text-sm mb-1">How to get your credentials:</p>
              <ol className="list-inside list-decimal text-xs space-y-1">
                <li>Go to Meta for Developers and create/select an app</li>
                <li>Add the Messenger product to your app</li>
                <li>Generate a Page Access Token for your page</li>
                <li>Copy the Page ID from your Facebook page settings</li>
              </ol>
            </div>
          </div>
        }
        connectedSection={
          facebookChannels.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-medium">Connected Pages ({facebookChannels.length})</h2>
              <div className="space-y-3">
                {facebookChannels.map((channel) => (
                  <ConnectionCard
                    key={channel.id}
                    identifier={channel.identifier || channel.name || 'Facebook Page'}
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
              <Label htmlFor="pageId">Page ID *</Label>
              <Input id="pageId" {...form.register('pageId')} placeholder="123456789012345" />
              {form.formState.errors.pageId && (
                <p className="text-sm text-destructive">{form.formState.errors.pageId.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Found in your Facebook page settings under "Page transparency"
              </p>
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
            </div>

            <Button type="submit" disabled={connectFacebook.isPending}>
              {connectFacebook.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect Facebook Page'
              )}
            </Button>
          </form>
        }
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Facebook Page</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to disconnect this Facebook page?</AlertDialogDescription>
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
