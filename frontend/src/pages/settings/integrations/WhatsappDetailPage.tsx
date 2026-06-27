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
import { useChannels, useConnectWhatsapp, useDisconnectChannel } from '@/hooks/api/useChannels'

const whatsappSchema = z.object({
  phoneNumber: z.string().regex(/^\+[1-9]\d{1,14}$/, 'Phone number must be in E.164 format (e.g., +12025551234)'),
  accountSid: z.string().regex(/^AC[a-f0-9]{32}$/i, 'Invalid Twilio Account SID format'),
  authToken: z.string().min(32, 'Auth token must be at least 32 characters'),
})

type WhatsappFormData = z.infer<typeof whatsappSchema>

export default function WhatsappDetailPage() {
  const [showAuthToken, setShowAuthToken] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: channels, refetch } = useChannels()
  const connectWhatsapp = useConnectWhatsapp()
  const disconnectChannel = useDisconnectChannel()

  const whatsappChannels = channels?.filter((c) => c.type === 'whatsapp') ?? []

  const form = useForm<WhatsappFormData>({
    resolver: zodResolver(whatsappSchema),
    defaultValues: {
      phoneNumber: '',
      accountSid: '',
      authToken: '',
    },
  })

  const onSubmit = async (data: WhatsappFormData) => {
    try {
      await connectWhatsapp.mutateAsync(data)
      toast.success('WhatsApp channel connected')
      form.reset()
      refetch()
    } catch {
      toast.error('Failed to connect WhatsApp channel')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await disconnectChannel.mutateAsync(deleteId)
      toast.success('Channel disconnected')
      refetch()
    } catch {
      toast.error('Failed to disconnect channel')
    } finally {
      setDeleteId(null)
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="whatsapp"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect WhatsApp Business via Twilio to message contacts on WhatsApp.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Send WhatsApp messages to contacts</li>
              <li>Receive incoming WhatsApp messages</li>
              <li>Rich media support (images, documents)</li>
              <li>Message templates for business messaging</li>
            </ul>
          </div>
        }
        connectedSection={
          whatsappChannels.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-medium">Connected Numbers ({whatsappChannels.length})</h2>
              <div className="space-y-3">
                {whatsappChannels.map((channel) => (
                  <ConnectionCard
                    key={channel.id}
                    identifier={channel.identifier || channel.name || 'WhatsApp Channel'}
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
              <Label htmlFor="phoneNumber">WhatsApp Phone Number *</Label>
              <Input id="phoneNumber" {...form.register('phoneNumber')} placeholder="+12025551234" />
              {form.formState.errors.phoneNumber && (
                <p className="text-sm text-destructive">{form.formState.errors.phoneNumber.message}</p>
              )}
              <p className="text-xs text-muted-foreground">Your Twilio WhatsApp-enabled phone number</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="accountSid">Twilio Account SID *</Label>
              <Input
                id="accountSid"
                {...form.register('accountSid')}
                placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              />
              {form.formState.errors.accountSid && (
                <p className="text-sm text-destructive">{form.formState.errors.accountSid.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="authToken">Auth Token *</Label>
              <div className="relative">
                <Input
                  id="authToken"
                  type={showAuthToken ? 'text' : 'password'}
                  {...form.register('authToken')}
                  placeholder="Your Twilio auth token"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowAuthToken(!showAuthToken)}
                >
                  {showAuthToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {form.formState.errors.authToken && (
                <p className="text-sm text-destructive">{form.formState.errors.authToken.message}</p>
              )}
            </div>

            <Button type="submit" disabled={connectWhatsapp.isPending}>
              {connectWhatsapp.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect WhatsApp'
              )}
            </Button>
          </form>
        }
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect WhatsApp Channel</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to disconnect this WhatsApp channel?</AlertDialogDescription>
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
