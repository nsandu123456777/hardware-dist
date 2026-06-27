import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle2, AlertCircle, Loader2, ExternalLink } from 'lucide-react'
import { IntegrationDetailLayout } from '@/components/settings/integrations'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import {
  useIntegrationsStatus,
  useGoogleCalendars,
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useUpdateGoogleCalendarSettings,
} from '@/hooks/api/useIntegrations'

export default function GoogleCalendarDetailPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [showDisconnect, setShowDisconnect] = useState(false)
  const [settings, setSettings] = useState({
    calendarId: 'primary',
    checkConflicts: true,
    createEvents: true,
  })

  const { data: status, refetch } = useIntegrationsStatus()
  const connectCalendar = useConnectGoogleCalendar()
  const disconnectCalendar = useDisconnectGoogleCalendar()
  const updateSettings = useUpdateGoogleCalendarSettings()

  const calendarStatus = status?.calendar?.google
  const isConnected = calendarStatus?.email !== null && calendarStatus?.email !== undefined

  // Fetch calendars only when connected
  const { data: calendars, isLoading: calendarsLoading } = useGoogleCalendars({
    enabled: isConnected,
  })

  // Handle OAuth callback
  useEffect(() => {
    const connected = searchParams.get('connected')
    const error = searchParams.get('error')

    if (connected === 'google_calendar') {
      toast.success('Google Calendar connected successfully')
      refetch()
      setSearchParams({}, { replace: true })
    } else if (error === 'google_calendar_denied') {
      toast.error('Google Calendar connection was denied')
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams, refetch])

  // Initialize settings from status
  useEffect(() => {
    if (calendarStatus) {
      setSettings({
        calendarId: calendarStatus.calendarId || 'primary',
        checkConflicts: calendarStatus.checkConflicts ?? true,
        createEvents: calendarStatus.createEvents ?? true,
      })
    }
  }, [calendarStatus])

  const handleConnect = async () => {
    try {
      await connectCalendar.mutateAsync(window.location.href)
      // Redirect happens in mutation onSuccess
    } catch {
      toast.error('Failed to start Google Calendar connection')
    }
  }

  const handleDisconnect = async () => {
    try {
      await disconnectCalendar.mutateAsync()
      toast.success('Google Calendar disconnected')
      setShowDisconnect(false)
    } catch {
      toast.error('Failed to disconnect Google Calendar')
    }
  }

  const handleSettingsChange = async (newSettings: typeof settings) => {
    setSettings(newSettings)
    try {
      await updateSettings.mutateAsync(newSettings)
      toast.success('Settings saved')
    } catch {
      toast.error('Failed to save settings')
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="google-calendar"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect your Google Calendar to sync availability and automatically create events for bookings.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Check availability when scheduling meetings</li>
              <li>Automatically create calendar events for bookings</li>
              <li>Sync with your primary or any other calendar</li>
              <li>Block conflicting time slots</li>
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
                  {calendarStatus?.status === 'error' ? (
                    <AlertCircle className="h-5 w-5 text-red-500" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  )}
                  <div>
                    <p className="font-medium">{calendarStatus?.email || 'Connected'}</p>
                    <p className="text-sm text-muted-foreground">
                      {calendarStatus?.status === 'error' ? 'Connection error' : 'Connected'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Calendar Settings (inline, not dialog) */}
              <div className="space-y-4 rounded-lg border p-4">
                <h3 className="font-medium">Calendar Settings</h3>

                {/* Calendar Selection */}
                <div className="space-y-2">
                  <Label>Calendar</Label>
                  <Select
                    value={settings.calendarId}
                    onValueChange={(value) => handleSettingsChange({ ...settings, calendarId: value })}
                    disabled={calendarsLoading}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a calendar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="primary">Primary Calendar</SelectItem>
                      {calendars?.map((cal) => (
                        <SelectItem key={cal.id} value={cal.id}>
                          {cal.summary}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Events will be created in this calendar</p>
                </div>

                {/* Check Conflicts */}
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Check for conflicts</Label>
                    <p className="text-xs text-muted-foreground">Block time slots that conflict with existing events</p>
                  </div>
                  <Switch
                    checked={settings.checkConflicts}
                    onCheckedChange={(checked) => handleSettingsChange({ ...settings, checkConflicts: checked })}
                  />
                </div>

                {/* Create Events */}
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Create calendar events</Label>
                    <p className="text-xs text-muted-foreground">Automatically add bookings to your calendar</p>
                  </div>
                  <Switch
                    checked={settings.createEvents}
                    onCheckedChange={(checked) => handleSettingsChange({ ...settings, createEvents: checked })}
                  />
                </div>
              </div>
            </div>
          ) : null
        }
        addSection={
          !isConnected ? (
            <div className="space-y-4">
              <Button onClick={handleConnect} disabled={connectCalendar.isPending}>
                {connectCalendar.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Connect Google Calendar
                  </>
                )}
              </Button>
              <p className="text-sm text-muted-foreground">
                You'll be redirected to Google to authorize access to your calendar.
              </p>
            </div>
          ) : null
        }
      />

      {/* Disconnect Confirmation */}
      <AlertDialog open={showDisconnect} onOpenChange={setShowDisconnect}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Google Calendar</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to disconnect your Google Calendar? Calendar sync will stop and new bookings won't
              create calendar events.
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
