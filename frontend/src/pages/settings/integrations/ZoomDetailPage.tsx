import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle2, AlertCircle, Loader2, ExternalLink } from 'lucide-react'
import { IntegrationDetailLayout } from '@/components/settings/integrations'
import { Button } from '@/components/ui/button'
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
import { useIntegrationsStatus, useConnectZoom, useDisconnectZoom } from '@/hooks/api/useIntegrations'

export default function ZoomDetailPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [showDisconnect, setShowDisconnect] = useState(false)

  const { data: status, refetch } = useIntegrationsStatus()
  const connectZoom = useConnectZoom()
  const disconnectZoom = useDisconnectZoom()

  const zoomStatus = status?.zoom
  const isConnected = zoomStatus?.email !== null && zoomStatus?.email !== undefined

  // Handle OAuth callback
  useEffect(() => {
    const connected = searchParams.get('connected')
    const error = searchParams.get('error')

    if (connected === 'zoom') {
      toast.success('Zoom connected successfully')
      refetch()
      setSearchParams({}, { replace: true })
    } else if (error === 'zoom_failed') {
      toast.error('Zoom connection failed')
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams, refetch])

  const handleConnect = async () => {
    try {
      await connectZoom.mutateAsync(window.location.href)
      // Redirect happens in mutation onSuccess
    } catch {
      toast.error('Failed to start Zoom connection')
    }
  }

  const handleDisconnect = async () => {
    try {
      await disconnectZoom.mutateAsync()
      toast.success('Zoom disconnected')
      setShowDisconnect(false)
    } catch {
      toast.error('Failed to disconnect Zoom')
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="zoom"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect your Zoom account to automatically create video meeting links for your bookings.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Automatic Zoom meeting creation for bookings</li>
              <li>Meeting links added to calendar invites</li>
              <li>Join URLs shared with meeting participants</li>
              <li>No manual meeting setup required</li>
            </ul>
          </div>
        }
        connectedSection={
          isConnected ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-medium">Connected Account</h2>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDisconnect(true)}
                  className="text-destructive hover:bg-destructive/10"
                >
                  Disconnect
                </Button>
              </div>

              {/* Connection Status */}
              <div className="rounded-lg border p-4">
                <div className="flex items-center gap-3">
                  {zoomStatus?.status === 'error' ? (
                    <AlertCircle className="h-5 w-5 text-red-500" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  )}
                  <div>
                    <p className="font-medium">{zoomStatus?.email || 'Connected'}</p>
                    <p className="text-sm text-muted-foreground">
                      {zoomStatus?.status === 'error' ? 'Connection error' : 'Ready to create meetings'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Info about Zoom usage */}
              <div className="rounded-lg border bg-muted/50 p-4">
                <h3 className="font-medium mb-2">How it works</h3>
                <p className="text-sm text-muted-foreground">
                  When someone books a meeting with you, a Zoom meeting will be automatically created and the join link
                  will be included in the calendar invite and confirmation emails.
                </p>
              </div>
            </div>
          ) : null
        }
        addSection={
          !isConnected ? (
            <div className="space-y-4">
              <Button onClick={handleConnect} disabled={connectZoom.isPending}>
                {connectZoom.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Connect Zoom
                  </>
                )}
              </Button>
              <p className="text-sm text-muted-foreground">
                You'll be redirected to Zoom to authorize access to create meetings.
              </p>
            </div>
          ) : null
        }
      />

      {/* Disconnect Confirmation */}
      <AlertDialog open={showDisconnect} onOpenChange={setShowDisconnect}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Zoom</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to disconnect Zoom? New bookings won't automatically create Zoom meetings.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDisconnect} className="bg-destructive text-destructive-foreground">
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
