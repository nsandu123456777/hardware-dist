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
import { useChannels, useConnectSms, useDisconnectChannel } from '@/hooks/api/useChannels'

const smsSchema = z.object({
  phoneNumber: z.string().regex(/^\+[1-9]\d{1,14}$/, 'Phone number must be in E.164 format (e.g., +12025551234)'),
  accountSid: z.string().regex(/^AC[a-f0-9]{32}$/i, 'Invalid Twilio Account SID format'),
  authToken: z.string().min(32, 'Auth token must be at least 32 characters'),
})

type SmsFormData = z.infer<typeof smsSchema>

export default function SmsDetailPage() {
  const [showAuthToken, setShowAuthToken] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: channels, refetch } = useChannels()
  const connectSms = useConnectSms()
  const disconnectChannel = useDisconnectChannel()

  // Filter to SMS channels only
  const smsChannels = channels?.filter((c) => c.type === 'sms') ?? []

  const form = useForm<SmsFormData>({
    resolver: zodResolver(smsSchema),
    defaultValues: {
      phoneNumber: '',
      accountSid: '',
      authToken: '',
    },
  })

  const onSubmit = async (data: SmsFormData) => {
    try {
      await connectSms.mutateAsync(data)
      toast.success('SMS channel connected')
      form.reset()
      refetch()
    } catch {
      toast.error('Failed to connect SMS channel')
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
        integrationId="sms"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect SMS messaging via Twilio to send and receive text messages with your contacts.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Send SMS messages to contacts</li>
              <li>Receive incoming messages</li>
              <li>Automated SMS sequences</li>
              <li>Message templates and scheduling</li>
            </ul>
          </div>
        }
        connectedSection={
          smsChannels.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-medium">Connected Numbers ({smsChannels.length})</h2>
              <div className="space-y-3">
                {smsChannels.map((channel) => (
                  <ConnectionCard
                    key={channel.id}
                    identifier={channel.identifier || channel.name || 'SMS Channel'}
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
            {/* Phone Number */}
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number *</Label>
              <Input id="phoneNumber" {...form.register('phoneNumber')} placeholder="+12025551234" />
              {form.formState.errors.phoneNumber && (
                <p className="text-sm text-destructive">{form.formState.errors.phoneNumber.message}</p>
              )}
              <p className="text-xs text-muted-foreground">Your Twilio phone number in E.164 format</p>
            </div>

            {/* Account SID */}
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

            {/* Auth Token */}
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

            <Button type="submit" disabled={connectSms.isPending}>
              {connectSms.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect SMS'
              )}
            </Button>
          </form>
        }
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect SMS Channel</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to disconnect this SMS channel? You won't be able to send or receive messages
              through this number.
            </AlertDialogDescription>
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
