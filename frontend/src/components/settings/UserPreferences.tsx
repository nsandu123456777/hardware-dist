import { Label } from '@/components/ui/label'
import { SettingsCardSection } from './SettingsCardSection'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import {
  useUserPreferences,
  useUpdateUserPreferences,
  useResetUserPreferences,
  useTimezones,
  useDateFormats,
} from '@/hooks/api/useSettings'
import { useThemeStore } from '@/store/theme'
import { toast } from 'sonner'

/**
 * User Preferences component for Profile page.
 *
 * Manages:
 * - Regional settings (timezone, language, date/time format)
 * - Appearance (theme, font size, density)
 * - Accessibility (reduced motion, high contrast)
 */
export function UserPreferences() {
  const { data: preferences, isLoading } = useUserPreferences()
  const { data: timezones } = useTimezones()
  const { data: dateFormats } = useDateFormats()
  const updatePreferences = useUpdateUserPreferences()
  const resetPreferences = useResetUserPreferences()
  const { theme, setTheme } = useThemeStore()

  const handleUpdate = (updates: Partial<typeof preferences>) => {
    if (!updates) return
    updatePreferences.mutate(updates, {
      onSuccess: () => {
        toast.success('Preferences updated')
      },
      onError: () => {
        toast.error('Failed to update preferences')
      },
    })
  }

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme)
    handleUpdate({ theme: newTheme })
  }

  const handleReset = () => {
    resetPreferences.mutate(undefined, {
      onSuccess: () => {
        toast.success('Preferences reset to defaults')
      },
      onError: () => {
        toast.error('Failed to reset preferences')
      },
    })
  }

  if (isLoading || !preferences) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Regional Settings */}
      <SettingsCardSection
        title="Regional Settings"
        description="Regional preferences are coming soon. These settings will customize how dates, times, and numbers are displayed."
        contentClassName="space-y-4"
      >
        {/* Timezone */}
        <div className="space-y-2">
          <Label htmlFor="timezone">Timezone</Label>
          <Select value={preferences.timezone} disabled>
            <SelectTrigger id="timezone" className="opacity-50 cursor-not-allowed">
              <SelectValue placeholder="Select timezone" />
            </SelectTrigger>
            <SelectContent>
              {timezones?.map((tz) => (
                <SelectItem key={tz.value} value={tz.value}>
                  {tz.label} ({tz.offset})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Coming soon: Timezone preferences will affect how dates and times are displayed.
          </p>
        </div>

        {/* Language */}
        <div className="space-y-2">
          <Label htmlFor="language">Language</Label>
          <Select value={preferences.language} disabled>
            <SelectTrigger id="language" className="opacity-50 cursor-not-allowed">
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">English</SelectItem>
              <SelectItem value="af">Afrikaans</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Coming soon: Language preference will translate the interface.
          </p>
        </div>

        {/* Date Format */}
        <div className="space-y-2">
          <Label htmlFor="date-format">Date Format</Label>
          <Select value={preferences.dateFormat} disabled>
            <SelectTrigger id="date-format" className="opacity-50 cursor-not-allowed">
              <SelectValue placeholder="Select date format" />
            </SelectTrigger>
            <SelectContent>
              {dateFormats?.map((format) => (
                <SelectItem key={format.value} value={format.value}>
                  {format.label} - {format.example}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Coming soon: Date format will customize how dates are displayed throughout the application.
          </p>
        </div>

        {/* Time Format */}
        <div className="space-y-2">
          <Label htmlFor="time-format">Time Format</Label>
          <Select value={preferences.timeFormat} disabled>
            <SelectTrigger id="time-format" className="opacity-50 cursor-not-allowed">
              <SelectValue placeholder="Select time format" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="12h">12-hour (2:30 PM)</SelectItem>
              <SelectItem value="24h">24-hour (14:30)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Coming soon: Time format will customize how times are displayed throughout the application.
          </p>
        </div>
      </SettingsCardSection>

      {/* Appearance */}
      <SettingsCardSection
        title="Appearance"
        description="Customize the look and feel. Theme is active; font size and density are coming soon."
        contentClassName="space-y-4"
      >
        {/* Theme */}
        <div className="space-y-2">
          <Label htmlFor="theme">Theme</Label>
          <Select value={theme} onValueChange={handleThemeChange}>
            <SelectTrigger id="theme">
              <SelectValue placeholder="Select theme" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="light">Light</SelectItem>
              <SelectItem value="dark">Dark</SelectItem>
              <SelectItem value="system">System</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Font Size */}
        <div className="space-y-2">
          <Label htmlFor="font-size">Font Size</Label>
          <Select value={preferences.fontSize} disabled>
            <SelectTrigger id="font-size" className="opacity-50 cursor-not-allowed">
              <SelectValue placeholder="Select font size" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="small">Small</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="large">Large</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Coming soon: Adjust the base font size across the application.
          </p>
        </div>

        {/* Density */}
        <div className="space-y-2">
          <Label htmlFor="density">Density Mode</Label>
          <Select value={preferences.density} disabled>
            <SelectTrigger id="density" className="opacity-50 cursor-not-allowed">
              <SelectValue placeholder="Select density" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="comfortable">Comfortable</SelectItem>
              <SelectItem value="compact">Compact</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Coming soon: Control spacing and padding throughout the interface.
          </p>
        </div>
      </SettingsCardSection>

      {/* Accessibility */}
      <SettingsCardSection
        title="Accessibility"
        description="Accessibility features are coming soon. These settings will help customize the interface for your needs."
        contentClassName="space-y-4"
      >
        {/* Reduced Motion */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="reduced-motion">Reduced Motion</Label>
            <p className="text-xs text-muted-foreground">Minimize animations and transitions</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Coming soon</span>
            <Switch
              id="reduced-motion"
              checked={preferences.reducedMotion}
              disabled
              className="opacity-50 cursor-not-allowed"
            />
          </div>
        </div>

        {/* High Contrast */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="high-contrast">High Contrast</Label>
            <p className="text-xs text-muted-foreground">Increase contrast for better readability</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Coming soon</span>
            <Switch
              id="high-contrast"
              checked={preferences.highContrast}
              disabled
              className="opacity-50 cursor-not-allowed"
            />
          </div>
        </div>
      </SettingsCardSection>

      {/* Reset Button */}
      <div className="flex justify-end">
        <Button variant="outline" onClick={handleReset} disabled={resetPreferences.isPending}>
          {resetPreferences.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Reset to Defaults
        </Button>
      </div>
    </div>
  )
}
