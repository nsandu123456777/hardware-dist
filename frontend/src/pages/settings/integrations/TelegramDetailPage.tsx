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
import { useChannels, useConnectTelegram, useDisconnectChannel } from '@/hooks/api/useChannels'

const telegramSchema = z.object({
  botToken: z.string().regex(/^\d+:[A-Za-z0-9_-]{35,}$/, 'Invalid bot token format'),
})

type TelegramFormData = z.infer<typeof telegramSchema>

export default function TelegramDetailPage() {
  const [showToken, setShowToken] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: channels, refetch } = useChannels()
  const connectTelegram = useConnectTelegram()
  const disconnectChannel = useDisconnectChannel()

  const telegramChannels = channels?.filter((c) => c.type === 'telegram') ?? []

  const form = useForm<TelegramFormData>({
    resolver: zodResolver(telegramSchema),
    defaultValues: {
      botToken: '',
    },
  })

  const onSubmit = async (data: TelegramFormData) => {
    try {
      await connectTelegram.mutateAsync(data)
      toast.success('Telegram bot connected')
      form.reset()
      refetch()
    } catch {
      toast.error('Failed to connect Telegram bot')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await disconnectChannel.mutateAsync(deleteId)
      toast.success('Bot disconnected')
      refetch()
    } catch {
      toast.error('Failed to disconnect bot')
    } finally {
      setDeleteId(null)
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="telegram"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect a Telegram bot to receive messages from contacts via Telegram.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Receive Telegram messages</li>
              <li>Reply to conversations</li>
              <li>Bot username shared with contacts</li>
            </ul>
            <div className="rounded-lg border bg-muted/50 p-3 mt-4">
              <p className="font-medium text-sm mb-1">How to get a bot token:</p>
              <ol className="list-inside list-decimal text-xs space-y-1">
                <li>Open Telegram and search for @BotFather</li>
                <li>Send /newbot and follow the instructions</li>
                <li>Copy the bot token provided by BotFather</li>
              </ol>
            </div>
          </div>
        }
        connectedSection={
          telegramChannels.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-medium">Connected Bots ({telegramChannels.length})</h2>
              <div className="space-y-3">
                {telegramChannels.map((channel) => (
                  <ConnectionCard
                    key={channel.id}
                    identifier={channel.identifier || channel.name || 'Telegram Bot'}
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
              <Label htmlFor="botToken">Bot Token *</Label>
              <div className="relative">
                <Input
                  id="botToken"
                  type={showToken ? 'text' : 'password'}
                  {...form.register('botToken')}
                  placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz..."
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
              {form.formState.errors.botToken && (
                <p className="text-sm text-destructive">{form.formState.errors.botToken.message}</p>
              )}
              <p className="text-xs text-muted-foreground">Get this from @BotFather on Telegram</p>
            </div>

            <Button type="submit" disabled={connectTelegram.isPending}>
              {connectTelegram.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect Telegram Bot'
              )}
            </Button>
          </form>
        }
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Telegram Bot</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to disconnect this Telegram bot?</AlertDialogDescription>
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
