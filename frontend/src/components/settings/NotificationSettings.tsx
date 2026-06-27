import { useState, useEffect } from 'react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SettingsCardSection } from './SettingsCardSection'
import { useNotificationPreferences, useUpdateNotificationPreferences } from '@/hooks/api/useSettings'
import type { ChannelPreference, NotificationPreferences } from '@/hooks/api/useSettings'
import { toast } from 'sonner'

interface NotificationCategory {
  title: string
  description: string
  key: keyof Pick<
    NotificationPreferences,
    | 'dealCreated'
    | 'dealStageChanged'
    | 'dealWon'
    | 'dealLost'
    | 'taskAssigned'
    | 'taskDueSoon'
    | 'taskOverdue'
    | 'taskCompleted'
    | 'contactCreated'
    | 'contactUpdated'
    | 'teamMemberJoined'
    | 'teamMemberLeft'
    | 'sequenceCompleted'
    | 'sequenceError'
    | 'sequenceReply'
    | 'invoicePaid'
    | 'invoiceOverdue'
    | 'quoteViewed'
    | 'quoteAccepted'
    | 'quoteRejected'
    | 'quoteExpired'
    | 'meetingBooked'
    | 'meetingCancelled'
    | 'meetingRescheduled'
    | 'meetingReminder'
    | 'emailReceived'
    | 'conversationAssigned'
    | 'mention'
  >
}

const notificationCategories: { name: string; items: NotificationCategory[] }[] = [
  {
    name: 'Deals',
    items: [
      { title: 'Deal Created', description: 'When a new deal is created', key: 'dealCreated' },
      { title: 'Stage Changed', description: 'When a deal moves to a new stage', key: 'dealStageChanged' },
      { title: 'Deal Won', description: 'When a deal is marked as won', key: 'dealWon' },
      { title: 'Deal Lost', description: 'When a deal is marked as lost', key: 'dealLost' },
    ],
  },
  {
    name: 'Tasks',
    items: [
      { title: 'Task Assigned', description: 'When a task is assigned to you', key: 'taskAssigned' },
      { title: 'Task Due Soon', description: 'When a task is due within 24 hours', key: 'taskDueSoon' },
      { title: 'Task Overdue', description: 'When a task becomes overdue', key: 'taskOverdue' },
      { title: 'Task Completed', description: 'When a task is marked complete', key: 'taskCompleted' },
    ],
  },
  {
    name: 'Contacts',
    items: [
      { title: 'Contact Created', description: 'When a new contact is added', key: 'contactCreated' },
      { title: 'Contact Updated', description: 'When contact info changes', key: 'contactUpdated' },
    ],
  },
  {
    name: 'Team',
    items: [
      { title: 'Member Joined', description: 'When someone joins your team', key: 'teamMemberJoined' },
      { title: 'Member Left', description: 'When someone leaves your team', key: 'teamMemberLeft' },
    ],
  },
  {
    name: 'Sequences',
    items: [
      { title: 'Sequence Completed', description: 'When a sequence finishes', key: 'sequenceCompleted' },
      { title: 'Sequence Error', description: 'When a sequence encounters an error', key: 'sequenceError' },
      { title: 'Sequence Reply', description: 'When someone replies to a sequence', key: 'sequenceReply' },
    ],
  },
  {
    name: 'Invoices',
    items: [
      { title: 'Invoice Paid', description: 'When an invoice is paid', key: 'invoicePaid' },
      { title: 'Invoice Overdue', description: 'When an invoice becomes overdue', key: 'invoiceOverdue' },
    ],
  },
  {
    name: 'Quotes',
    items: [
      { title: 'Quote Viewed', description: 'When someone views your quote', key: 'quoteViewed' },
      { title: 'Quote Accepted', description: 'When a quote is accepted', key: 'quoteAccepted' },
      { title: 'Quote Rejected', description: 'When a quote is rejected', key: 'quoteRejected' },
      { title: 'Quote Expired', description: 'When a quote expires', key: 'quoteExpired' },
    ],
  },
  {
    name: 'Meetings',
    items: [
      { title: 'Meeting Booked', description: 'When someone books a meeting with you', key: 'meetingBooked' },
      { title: 'Meeting Cancelled', description: 'When a meeting is cancelled', key: 'meetingCancelled' },
      { title: 'Meeting Rescheduled', description: 'When a meeting is rescheduled', key: 'meetingRescheduled' },
      { title: 'Meeting Reminder', description: 'Reminder before an upcoming meeting', key: 'meetingReminder' },
    ],
  },
  {
    name: 'Inbox',
    items: [
      { title: 'Email Received', description: 'When a new email arrives', key: 'emailReceived' },
      {
        title: 'Conversation Assigned',
        description: 'When a conversation is assigned to you',
        key: 'conversationAssigned',
      },
      { title: 'Mentions', description: 'When someone mentions you', key: 'mention' },
    ],
  },
]

export function NotificationSettings() {
  const { data: prefs, isLoading, error } = useNotificationPreferences()
  const updatePrefs = useUpdateNotificationPreferences()

  const [localPrefs, setLocalPrefs] = useState<NotificationPreferences | null>(null)

  useEffect(() => {
    if (prefs) {
      setLocalPrefs(prefs)
    }
  }, [prefs])

  const handleGlobalToggle = async (field: 'emailEnabled' | 'inAppEnabled', checked: boolean) => {
    if (!localPrefs) return

    const newPrefs = { ...localPrefs, [field]: checked }
    setLocalPrefs(newPrefs)

    try {
      await updatePrefs.mutateAsync({ [field]: checked })
    } catch {
      setLocalPrefs(prefs || null)
      toast.error('Failed to update preferences')
    }
  }

  const handleChannelToggle = async (
    key: NotificationCategory['key'],
    channel: 'email' | 'inApp',
    checked: boolean
  ) => {
    if (!localPrefs) return

    const currentPref = localPrefs[key] as ChannelPreference
    const newPref: ChannelPreference = { ...currentPref, [channel]: checked }
    const newPrefs = { ...localPrefs, [key]: newPref }
    setLocalPrefs(newPrefs)

    try {
      await updatePrefs.mutateAsync({ [key]: newPref })
    } catch {
      setLocalPrefs(prefs || null)
      toast.error('Failed to update preferences')
    }
  }

  const handleDigestToggle = async (field: 'dailyDigest' | 'weeklyDigest', checked: boolean) => {
    if (!localPrefs) return

    const newPrefs = { ...localPrefs, [field]: checked }
    setLocalPrefs(newPrefs)

    try {
      await updatePrefs.mutateAsync({ [field]: checked })
    } catch {
      setLocalPrefs(prefs || null)
      toast.error('Failed to update preferences')
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (error || !localPrefs) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">
            Failed to load notification preferences. Please try again.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Global Controls */}
      <SettingsCardSection
        title="Global Controls"
        description="Enable or disable all notifications by channel"
        contentClassName="space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="email-global">Email Notifications</Label>
            <p className="text-sm text-muted-foreground">Receive notifications via email</p>
          </div>
          <Switch
            id="email-global"
            checked={localPrefs.emailEnabled}
            onCheckedChange={(checked) => handleGlobalToggle('emailEnabled', checked)}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="inapp-global">In-App Notifications</Label>
            <p className="text-sm text-muted-foreground">Receive notifications in the app</p>
          </div>
          <Switch
            id="inapp-global"
            checked={localPrefs.inAppEnabled}
            onCheckedChange={(checked) => handleGlobalToggle('inAppEnabled', checked)}
          />
        </div>
      </SettingsCardSection>

      {/* Category-based Notifications */}
      {notificationCategories.map((category) => (
        <SettingsCardSection key={category.name} title={category.name} contentClassName="space-y-4">
          {category.items.map((item) => {
            const pref = localPrefs[item.key] as ChannelPreference
            return (
              <div key={item.key} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`${item.key}-email`}
                      checked={pref?.email ?? true}
                      onCheckedChange={(checked) => handleChannelToggle(item.key, 'email', checked)}
                      disabled={!localPrefs.emailEnabled}
                    />
                    <Label htmlFor={`${item.key}-email`} className="text-xs text-muted-foreground">
                      Email
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`${item.key}-inapp`}
                      checked={pref?.inApp ?? true}
                      onCheckedChange={(checked) => handleChannelToggle(item.key, 'inApp', checked)}
                      disabled={!localPrefs.inAppEnabled}
                    />
                    <Label htmlFor={`${item.key}-inapp`} className="text-xs text-muted-foreground">
                      In-App
                    </Label>
                  </div>
                </div>
              </div>
            )
          })}
        </SettingsCardSection>
      ))}

      {/* Digest Settings */}
      <SettingsCardSection
        title="Digest Settings"
        description="Get a summary of activity instead of individual notifications"
        contentClassName="space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="daily-digest">Daily Digest</Label>
            <p className="text-sm text-muted-foreground">Receive a daily summary email at {localPrefs.digestTime}</p>
          </div>
          <Switch
            id="daily-digest"
            checked={localPrefs.dailyDigest}
            onCheckedChange={(checked) => handleDigestToggle('dailyDigest', checked)}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="weekly-digest">Weekly Digest</Label>
            <p className="text-sm text-muted-foreground">Receive a weekly summary every Monday</p>
          </div>
          <Switch
            id="weekly-digest"
            checked={localPrefs.weeklyDigest}
            onCheckedChange={(checked) => handleDigestToggle('weeklyDigest', checked)}
          />
        </div>
      </SettingsCardSection>
    </div>
  )
}
