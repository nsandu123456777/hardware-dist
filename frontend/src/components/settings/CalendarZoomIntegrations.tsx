/**
 * Calendar & Zoom Integrations Settings Component
 *
 * Manages Google Calendar and Zoom OAuth connections with:
 * - Connect/disconnect functionality
 * - Calendar selection
 * - Sync settings toggles
 */

import { useState, useEffect } from 'react'
import { Calendar, Video, Check, X, Settings2, Loader2, ExternalLink, AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  useIntegrationsStatus,
  useGoogleCalendars,
  useConnectGoogleCalendar,
  useConnectZoom,
  useDisconnectGoogleCalendar,
  useDisconnectZoom,
  useUpdateGoogleCalendarSettings,
} from '@/hooks/api/useIntegrations'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'

interface CalendarZoomIntegrationsProps {
  /** Additional CSS classes for the outer container */
  className?: string
  /** Return URL for OAuth callbacks (defaults to current path) */
  returnUrl?: string
}

export function CalendarZoomIntegrations({ className, returnUrl }: CalendarZoomIntegrationsProps = {}) {
  const { data: status, isLoading, refetch } = useIntegrationsStatus()
  const { data: calendars, refetch: refetchCalendars } = useGoogleCalendars()
  const connectGoogleCalendar = useConnectGoogleCalendar()
  const connectZoom = useConnectZoom()
  const disconnectGoogleCalendar = useDisconnectGoogleCalendar()
  const disconnectZoom = useDisconnectZoom()
  const updateGoogleSettings = useUpdateGoogleCalendarSettings()

  const [showGoogleSettings, setShowGoogleSettings] = useState(false)
  const [localSettings, setLocalSettings] = useState({
    calendarId: '',
    syncEnabled: true,
    checkConflicts: true,
    createEvents: true,
  })

  // Check URL for success/error messages from OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const connected = params.get('connected')
    const error = params.get('error')

    if (connected === 'google_calendar') {
      toast.success('Google Calendar connected successfully')
      refetch()
      // Clean URL
      window.history.replaceState({}, '', window.location.pathname)
    } else if (connected === 'zoom') {
      toast.success('Zoom connected successfully')
      refetch()
      window.history.replaceState({}, '', window.location.pathname)
    } else if (error) {
      const errorMessages: Record<string, string> = {
        google_calendar_denied: 'Google Calendar authorization was denied',
        google_calendar_invalid: 'Invalid Google Calendar authorization response',
        google_calendar_failed: 'Failed to connect Google Calendar',
        zoom_denied: 'Zoom authorization was denied',
        zoom_invalid: 'Invalid Zoom authorization response',
        zoom_failed: 'Failed to connect Zoom',
      }
      toast.error(errorMessages[error] || 'Connection failed')
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [refetch])

  // Update local settings when status loads
  useEffect(() => {
    if (status?.calendar.google) {
      setLocalSettings({
        calendarId: status.calendar.google.calendarId || '',
        syncEnabled: status.calendar.google.syncEnabled,
        checkConflicts: status.calendar.google.checkConflicts,
        createEvents: status.calendar.google.createEvents,
      })
    }
  }, [status?.calendar.google])

  // Load calendars when settings dialog opens
  useEffect(() => {
    if (showGoogleSettings && status?.calendar.google) {
      refetchCalendars()
    }
  }, [showGoogleSettings, status?.calendar.google, refetchCalendars])

  const handleConnectGoogleCalendar = async () => {
    try {
      // Call authenticated endpoint to get OAuth URL, then redirect
      await connectGoogleCalendar.mutateAsync(returnUrl || '/settings')
    } catch (_error) {
      toast.error('Failed to initiate Google Calendar connection')
    }
  }

  const handleDisconnectGoogleCalendar = async () => {
    try {
      await disconnectGoogleCalendar.mutateAsync()
      toast.success('Google Calendar disconnected')
    } catch (_error) {
      toast.error('Failed to disconnect Google Calendar')
    }
  }

  const handleConnectZoom = async () => {
    try {
      // Call authenticated endpoint to get OAuth URL, then redirect
      await connectZoom.mutateAsync(returnUrl || '/settings')
    } catch (_error) {
      toast.error('Failed to initiate Zoom connection')
    }
  }

  const handleDisconnectZoom = async () => {
    try {
      await disconnectZoom.mutateAsync()
      toast.success('Zoom disconnected')
    } catch (_error) {
      toast.error('Failed to disconnect Zoom')
    }
  }

  const handleSaveGoogleSettings = async () => {
    try {
      await updateGoogleSettings.mutateAsync(localSettings)
      toast.success('Calendar settings updated')
      setShowGoogleSettings(false)
    } catch (_error) {
      toast.error('Failed to update settings')
    }
  }

  const googleCalendar = status?.calendar.google
  const zoomConnection = status?.zoom

  if (isLoading) {
    return (
      <div className="rounded-lg border p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  return (
    <>
      <div className={cn('rounded-lg border p-6', className)}>
        <h2 className="text-lg font-semibold">Calendar & Video</h2>
        <p className="text-sm text-muted-foreground">Connect your calendar and video conferencing for scheduling</p>

        <div className="mt-6 space-y-4">
          {/* Google Calendar */}
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20">
                <Calendar className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="font-medium">Google Calendar</p>
                {googleCalendar ? (
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-muted-foreground">{googleCalendar.email}</p>
                    {googleCalendar.status === 'error' && (
                      <span className="flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                        <AlertCircle className="h-3 w-3" />
                        Error
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Check availability and create meeting events</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {googleCalendar ? (
                <>
                  <span className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400">
                    <Check className="h-4 w-4" />
                    Connected
                  </span>
                  <Button variant="outline" size="sm" onClick={() => setShowGoogleSettings(true)}>
                    <Settings2 className="h-4 w-4 mr-1" />
                    Settings
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDisconnectGoogleCalendar}
                    disabled={disconnectGoogleCalendar.isPending}
                  >
                    {disconnectGoogleCalendar.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={handleConnectGoogleCalendar} disabled={connectGoogleCalendar.isPending}>
                  {connectGoogleCalendar.isPending ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4 mr-1" />
                  )}
                  Connect
                </Button>
              )}
            </div>
          </div>

          {/* Zoom */}
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20">
                <Video className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="font-medium">Zoom</p>
                {zoomConnection ? (
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-muted-foreground">{zoomConnection.email}</p>
                    {zoomConnection.status === 'error' && (
                      <span className="flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                        <AlertCircle className="h-3 w-3" />
                        Error
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Auto-generate Zoom meeting links for bookings</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {zoomConnection ? (
                <>
                  <span className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400">
                    <Check className="h-4 w-4" />
                    Connected
                  </span>
                  <Button variant="ghost" size="sm" onClick={handleDisconnectZoom} disabled={disconnectZoom.isPending}>
                    {disconnectZoom.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={handleConnectZoom} disabled={connectZoom.isPending}>
                  {connectZoom.isPending ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4 mr-1" />
                  )}
                  Connect
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Info about Scheduler */}
        <div className="mt-6 rounded-lg bg-muted/50 p-4">
          <div className="flex items-start gap-3">
            <RefreshCw className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm font-medium">How it works</p>
              <p className="text-sm text-muted-foreground mt-1">
                When connected, your calendar will be checked for conflicts when clients book meetings. If Zoom is
                connected, video meeting links will be automatically generated for bookings that have video conferencing
                enabled.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Google Calendar Settings Dialog */}
      <Dialog open={showGoogleSettings} onOpenChange={setShowGoogleSettings}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Google Calendar Settings</DialogTitle>
            <DialogDescription>Configure how your calendar integrates with the scheduler</DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Calendar Selection */}
            <div className="space-y-2">
              <Label htmlFor="calendar-select">Calendar</Label>
              <Select
                value={localSettings.calendarId || 'primary'}
                onValueChange={(value) => setLocalSettings({ ...localSettings, calendarId: value })}
              >
                <SelectTrigger id="calendar-select">
                  <SelectValue placeholder="Select a calendar" />
                </SelectTrigger>
                <SelectContent>
                  {calendars?.map((cal) => (
                    <SelectItem key={cal.id} value={cal.id}>
                      {cal.summary}
                      {cal.primary && ' (Primary)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                This calendar will be used for availability and event creation
              </p>
            </div>

            {/* Check Conflicts Toggle */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="check-conflicts">Check for conflicts</Label>
                <p className="text-xs text-muted-foreground">Block time slots that have existing events</p>
              </div>
              <Switch
                id="check-conflicts"
                checked={localSettings.checkConflicts}
                onCheckedChange={(checked) => setLocalSettings({ ...localSettings, checkConflicts: checked })}
              />
            </div>

            {/* Create Events Toggle */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="create-events">Create calendar events</Label>
                <p className="text-xs text-muted-foreground">Add confirmed bookings to your calendar</p>
              </div>
              <Switch
                id="create-events"
                checked={localSettings.createEvents}
                onCheckedChange={(checked) => setLocalSettings({ ...localSettings, createEvents: checked })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowGoogleSettings(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveGoogleSettings} disabled={updateGoogleSettings.isPending}>
              {updateGoogleSettings.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Settings
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
