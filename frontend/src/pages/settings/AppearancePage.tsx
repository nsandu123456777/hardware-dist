import { Sun, Moon, Monitor, Loader2 } from 'lucide-react'
import { SettingsPageWrapper, SettingsSection } from '@/components/settings'
import { Button } from '@/components/ui/button'
import { ColorPicker } from '@/components/ui/color-picker'
import { useTheme } from '@/hooks/useTheme'
import { useAccentColor } from '@/hooks/useAccentColor'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'

/**
 * Appearance settings page.
 *
 * Extracted from inline Settings.tsx appearance section.
 *
 * Functionality (from FUNCTIONALITY-AUDIT.md):
 * - Theme selection (Light/Dark/System)
 * - System theme follows OS preference
 * - Accent color presets (10 colors)
 * - Custom color picker
 * - Owner-only restriction for accent color
 * - System reset button (theme + accent)
 * - Real-time preview
 * - Optimistic UI updates
 */
export default function AppearancePage() {
  const { theme, setTheme, resetToSystemDefaults, isOwner, isResetting } = useTheme()
  const {
    accentColor,
    setAccentColor,
    isLoading: isAccentLoading,
    isSaving: isAccentSaving,
    presets: accentPresets,
  } = useAccentColor()

  const handleAccentColorChange = async (hexColor: string) => {
    if (!isOwner) {
      toast.error('Only workspace owners can change the accent color')
      return
    }
    try {
      await setAccentColor(hexColor)
      toast.success('Accent color updated')
    } catch {
      toast.error('Failed to update accent color')
    }
  }

  const handleSystemReset = async () => {
    try {
      await resetToSystemDefaults()
      toast.success('Reset to system defaults')
    } catch {
      toast.error('Failed to reset to system defaults')
    }
  }

  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ] as const

  return (
    <SettingsPageWrapper
      title="Appearance"
      description="Customize theme, colors, and display preferences"
      breadcrumbs={[{ label: 'Appearance' }]}
      maxWidth="2xl"
    >
      <div className="space-y-6">
        {/* Theme Selection */}
        <SettingsSection title="Theme" description="Choose how the interface looks to you">
          <div className="flex gap-3">
            {themeOptions.map((option) => {
              const Icon = option.icon
              const isSelected = theme === option.value
              return (
                <button
                  key={option.value}
                  onClick={() => setTheme(option.value)}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-lg border-2 p-4 transition-all min-w-[100px]',
                    isSelected ? 'border-primary bg-primary/5' : 'border-transparent bg-muted/50 hover:bg-muted'
                  )}
                >
                  <Icon className={cn('h-6 w-6', isSelected && 'text-primary')} />
                  <span className={cn('text-sm font-medium', isSelected && 'text-primary')}>{option.label}</span>
                </button>
              )
            })}
          </div>
        </SettingsSection>

        {/* Accent Color */}
        <SettingsSection
          title="Accent Color"
          description={`Customize the primary color used throughout the interface${!isOwner ? ' (Owner only)' : ''}`}
        >
          <div className="flex items-center justify-end -mt-8 mb-4">
            {isAccentSaving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>

          {isAccentLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Presets */}
              <div className="flex flex-wrap gap-2">
                {accentPresets.map((preset) => (
                  <button
                    key={preset.hex}
                    onClick={() => handleAccentColorChange(preset.hex)}
                    disabled={!isOwner || isAccentSaving}
                    className={cn(
                      'relative h-10 w-10 rounded-full transition-all',
                      'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      !isOwner && 'opacity-50 cursor-not-allowed',
                      accentColor === preset.hex && 'ring-2 ring-primary ring-offset-2'
                    )}
                    style={{ backgroundColor: preset.hex }}
                    title={preset.name}
                  >
                    {accentColor === preset.hex && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="h-2 w-2 rounded-full bg-white shadow-sm" />
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Custom Color Picker */}
              <div className="flex items-center gap-4">
                <ColorPicker
                  value={accentColor}
                  onChange={handleAccentColorChange}
                  disabled={!isOwner || isAccentSaving}
                />
                <span className="text-sm text-muted-foreground">Custom color</span>
              </div>
            </div>
          )}
        </SettingsSection>

        {/* Reset to Defaults */}
        {isOwner && (
          <SettingsSection
            title="Reset to Defaults"
            description="Reset theme to follow system preference and accent color to default"
            borderStyle="dashed"
          >
            <Button variant="outline" onClick={handleSystemReset} disabled={isResetting}>
              {isResetting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Reset to System Defaults
            </Button>
          </SettingsSection>
        )}
      </div>
    </SettingsPageWrapper>
  )
}
